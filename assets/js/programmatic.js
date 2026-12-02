/*
 * Cap CAPTCHA — programmatic auto-solve helper.
 *
 * Loaded only when an integration is set to "programmatic" display mode.
 * Starts solving the Cap challenge on page load and writes the resulting
 * token into all `<input name="cap-token">` fields in the document. When a
 * form is submitted before the token is ready, we intercept the submit,
 * wait for the token, then re-submit.
 *
 * A solve that fails shows `errorMessage` under every field and leaves the
 * form on the page. The next submit solves again.
 *
 * A Cap token is single-use. Once a submit event carried it out with a form,
 * the token counts as spent, so a form that stays on the page (Contact Form 7,
 * a Gravity Forms AJAX form) sends a new one with its next attempt. A form a
 * script sends without a submit event never passes the listener; Gravity
 * Forms does that, so its forms get their next token when they are rendered
 * again.
 *
 * Reads its config from `window.CAP_CAPTCHA_PROGRAMMATIC`. Depends on the
 * widget script exposing `window.Cap` (the cap-widget package does so).
 */

(function () {
    var cfg = window.CAP_CAPTCHA_PROGRAMMATIC;
    if (!cfg || !cfg.apiEndpoint) return;

    var ERROR_CLASS = 'cap-captcha-error';

    var waited = 0;

    function start() {
        if (typeof window.Cap === 'undefined') {
            // Widget script not loaded yet; retry on the next tick. A blocked
            // script (CSP, a content blocker) ends the wait: the form then goes
            // out without a token and the server answers with its own error.
            waited += 50;
            if (waited > 10000) return;
            setTimeout(start, 50);
            return;
        }

        var fieldName = cfg.tokenField || 'cap-token';
        // The solve in flight or the one that succeeded, null after a failure.
        var attempt = null;
        // Forms whose submit is being held, so a second click sends nothing twice.
        var held = new WeakSet();
        // The token the last form went out with.
        var spent = null;
        // Whether that form left the page: the browser sent it, no script did.
        var left = false;

        // Fluent Forms, wpDiscuz and WPForms fields belong to their own scripts,
        // which need one single-use token per form and show their own error.
        function isOwned(field) {
            return !field.closest('.cap-captcha--fluent, .cap-captcha--wpdiscuz, .cap-captcha--wpforms, .cap-captcha--elementor');
        }

        function ownedFields() {
            return Array.prototype.filter.call(
                document.querySelectorAll('input[name="' + fieldName + '"]'),
                isOwned
            );
        }

        function messageOf(field) {
            var next = field.nextElementSibling;
            return next && next.classList.contains(ERROR_CLASS) ? next : null;
        }

        function showError() {
            if (!cfg.errorMessage) return;
            ownedFields().forEach(function (field) {
                var message = messageOf(field);
                if (!message) {
                    message = document.createElement('div');
                    message.className = ERROR_CLASS;
                    message.setAttribute('role', 'alert');
                    field.insertAdjacentElement('afterend', message);
                }
                message.textContent = cfg.errorMessage;
                message.hidden = false;
            });
        }

        function hideError() {
            ownedFields().forEach(function (field) {
                var message = messageOf(field);
                if (message) message.hidden = true;
            });
        }

        function solve() {
            hideError();

            var promise = new window.Cap({ apiEndpoint: cfg.apiEndpoint }).solve().then(function (result) {
                // An empty token would leave the fields empty and every submit
                // waiting on a solve that already answered.
                // A solver that hands back the spent token would be sent in a loop.
                if (!result || !result.token || result.token === spent) throw new Error('Cap returned no token');
                return result;
            });

            attempt = promise;
            promise.then(function (result) {
                promise.token = result.token;
                ownedFields().forEach(function (field) {
                    field.value = result.token;
                });
            }, function () {
                if (attempt === promise) attempt = null;
                showError();
            });

            return promise;
        }

        solve();

        // Gravity Forms sends a form with form.submit(), which fires no submit
        // event. Whether the token on hand went out with a form is not known
        // here, so it counts as spent and the next one is solved.
        function renew() {
            // A solve in flight fills the fields when it answers.
            if (attempt && !attempt.token) return;
            if (attempt) spent = attempt.token;
            // The page is still here, whatever the submit listener assumed.
            left = false;
            solve();
        }

        // Where Gravity Forms has this filter (its changelog names it from
        // 2.9.5) a submission waits for it, so a press that comes before the
        // token goes out with it. Older versions send such a press without
        // one and recover with the next render.
        // shortcut: a solve that never answers keeps the form waiting, as in the submit listener below; add a timeout to solve() if that is ever reported.
        var filtered = false;
        function holdGravityForms() {
            var utils = window.gform && window.gform.utils;
            if (filtered || !utils || typeof utils.addAsyncFilter !== 'function') return;
            filtered = true;
            utils.addAsyncFilter('gform/submission/pre_submission', function (data) {
                var field = data && !data.abort && data.form ? data.form.querySelector('input[name="' + fieldName + '"]') : null;
                if (!field || !isOwned(field) || (field.value && field.value !== spent)) return data;

                return (attempt || solve()).then(function (result) {
                    field.value = result.token;
                    return data;
                }, function () {
                    // The message is up; the form must not go out without a token.
                    data.abort = true;
                    return data;
                });
            });
        }

        if (typeof window.jQuery === 'function') {
            // An AJAX answer puts a new, empty field on the page.
            window.jQuery(document).on('gform_post_render', function () {
                // Gravity Forms' own scripts may load after this one.
                holdGravityForms();
                if (ownedFields().some(function (field) { return !field.value; })) renew();
            });
            // A form that was accepted took the token with it; a second form
            // on the page still holds that token.
            window.jQuery(document).on('gform_confirmation_loaded', function () {
                if (ownedFields().length) renew();
            });
        }
        holdGravityForms();

        // A page that comes back from the back/forward cache is on the page
        // again, with the spent token still in its fields.
        window.addEventListener('pageshow', function (event) {
            if (event.persisted) left = false;
        });

        document.addEventListener('submit', function (event) {
            var form = event.target;
            if (!(form instanceof HTMLFormElement)) return;
            var field = form.querySelector('input[name="' + fieldName + '"]');
            if (!field || !isOwned(field)) return;

            if (field.value && field.value !== spent) {
                // This token leaves with the form. It stays in the fields, for
                // a script that reads them late, and counts as no token from
                // here on.
                spent = field.value;
                left = true;
                if (attempt && attempt.token === spent) attempt = null;
                // Only after the event has run is it known whether the form
                // stays on the page (its script sent it and prevented the
                // default). Then the next token is solved right away; a page
                // that is being left does not pay for a solve nobody uses.
                setTimeout(function () {
                    left = !event.defaultPrevented;
                    if (!left && !attempt) solve();
                }, 0);
                return;
            }

            // A second click while the page is being left. Holding it and
            // solving again would send the form a second time, once the solve
            // beats the navigation. It goes out with the spent token and is
            // refused, as a second click on a visible widget's form is.
            if (field.value && left) return;

            event.preventDefault();
            // A script that sends the form itself must not send this attempt without a token.
            event.stopImmediatePropagation();
            if (held.has(form)) return;
            held.add(form);
            // Without it the form goes out without the name and value of the
            // button, which wp-login.php (`wp-submit`) and others read.
            var submitter = event.submitter;
            (attempt || solve()).then(function (result) {
                held.delete(form);
                field.value = result.token;
                if (typeof form.requestSubmit === 'function') {
                    form.requestSubmit(submitter || undefined);
                } else {
                    form.submit();
                }
            }, function () {
                held.delete(form);
                // Submitting again would fire this listener on a field that
                // is still empty. The message is up, the form stays put.
            });
        }, true);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start);
    } else {
        start();
    }
})();
