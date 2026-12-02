const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../assets/js/programmatic.js'), 'utf8');

const ERROR_MESSAGE = 'solve failed';

// The script's timers, run by hand: a test decides whether a timer has fired
// before the next press, which real timers leave to the event loop.
let timers = [];

function runTimers() {
    while (timers.length) timers.shift()();
}

// The shared programmatic helper solves once and writes that token into every
// cap-token field on the page. Fluent Forms, wpDiscuz and WPForms fields are
// owned by fluent-forms.js, wpdiscuz.js and wpforms.js, which need one
// single-use token per form.
//
// `solves` lists what each successive Cap solve answers with: a token, or
// null for a rejection. Once the list is used up, solves return 'shared-token'.
function fixture(solves = [], { jQuery = true, ordinaryField = true, gravityFilter = true } = {}) {
    const handlers = {};
    const outcomes = [...solves];
    const counts = { solves: 0, filters: 0 };
    timers = [];

    class Message {
        constructor() {
            this.hidden = false;
            this.textContent = '';
            this.className = '';
            this.classList = { contains: (name) => this.className === name };
        }

        setAttribute() {}
    }

    class Form {
        constructor(owner) {
            this.field = {
                value: '',
                nextElementSibling: null,
                closest: (selector) => (owner && selector.split(', ').includes(owner) ? {} : null),
                insertAdjacentElement(position, element) { this.nextElementSibling = element; },
            };
            this.submissions = 0;
            this.handlers = handlers;
        }

        get message() { return this.field.nextElementSibling; }
        querySelector() { return this.field; }

        // As in a browser, requestSubmit() fires the submit event again. The
        // cap turns a handler that resubmits an empty field into a failure
        // rather than an endless run.
        requestSubmit(submitter) {
            if (++this.submissions > 5) return;
            this.submitter = submitter;
            press(this, submitter);
        }
    }

    const plain = new Form(null);
    const fluent = new Form('.cap-captcha--fluent');
    const wpdiscuz = new Form('.cap-captcha--wpdiscuz');
    const wpforms = new Form('.cap-captcha--wpforms');
    const elementor = new Form('.cap-captcha--elementor');
    const document = {
        readyState: 'complete',
        querySelectorAll: () => [...(ordinaryField ? [plain.field] : []), fluent.field, wpdiscuz.field, wpforms.field, elementor.field],
        createElement: () => new Message(),
        addEventListener: (name, handler) => { handlers[name] = handler; },
    };
    const window = {
        addEventListener: (name, handler) => { handlers[name] = handler; },
        CAP_CAPTCHA_PROGRAMMATIC: { apiEndpoint: 'https://example.test/', tokenField: 'cap-token', errorMessage: ERROR_MESSAGE },
        // Gravity Forms announces a rendered form with a jQuery event on the document.
        ...(jQuery ? { jQuery: () => ({ on: (name, handler) => { handlers[name] = handler; } }) } : {}),
        // From 2.9 on Gravity Forms awaits this filter before it sends a form.
        ...(gravityFilter ? { gform: { utils: { addAsyncFilter: (name, handler) => { counts.filters++; handlers[name] = handler; } } } } : {}),
        Cap: class {
            solve() {
                counts.solves++;
                const token = outcomes.length ? outcomes.shift() : 'shared-token';

                return token === null ? Promise.reject(new Error('refused')) : Promise.resolve({ token });
            }
        },
    };
    vm.runInNewContext(source, { window, document, HTMLFormElement: Form, setTimeout: (callback) => { timers.push(callback); } });

    return { plain, fluent, wpdiscuz, wpforms, elementor, handlers, counts, window };
}

function submitOf(form, submitter = null) {
    return {
        target: form,
        submitter,
        defaultPrevented: false,
        preventDefault() { this.prevented = this.defaultPrevented = true; },
        stopImmediatePropagation() { this.stopped = true; },
    };
}

// What a browser does with a submit: the script under test hears it first
// (capture on the document), then, unless it stopped the event, the form's own
// script, which sends the fields by fetch and keeps the page (Contact Form 7).
function press(form, submitter = null) {
    const event = submitOf(form, submitter);
    form.handlers.submit(event);
    if (!event.stopped && form.sent) {
        form.sent.push(form.field.value);
        event.preventDefault();
    }

    return event;
}

// Lets everything finish: pending timers, the solves they start, and what follows those.
async function settle() {
    for (let round = 0; round < 2; round++) {
        runTimers();
        await new Promise((resolve) => setImmediate(resolve));
    }
}

test('the shared token is written to ordinary forms but not to Fluent Forms, wpDiscuz or WPForms fields', async () => {
    const context = fixture();
    await settle();
    assert.equal(context.plain.field.value, 'shared-token');
    assert.equal(context.fluent.field.value, '');
    assert.equal(context.wpdiscuz.field.value, '');
    assert.equal(context.wpforms.field.value, '');
    assert.equal(context.elementor.field.value, '');
});

test('an early submit is held for ordinary forms and left alone for Fluent Forms and WPForms', async () => {
    const context = fixture();
    const held = submitOf(context.plain);
    const untouched = submitOf(context.fluent);
    const wpforms = submitOf(context.wpforms);
    context.handlers.submit(held);
    context.handlers.submit(untouched);
    context.handlers.submit(wpforms);
    await settle();

    assert.equal(held.prevented, true);
    assert.equal(context.plain.submissions, 1);
    assert.equal(untouched.prevented, undefined);
    assert.equal(context.fluent.submissions, 0);
    assert.equal(wpforms.prevented, undefined);
    assert.equal(context.wpforms.submissions, 0);
});

test('two clicks while one token is being solved send the form once', async () => {
    const context = fixture();
    context.handlers.submit(submitOf(context.plain));
    context.handlers.submit(submitOf(context.plain));
    await settle();

    assert.equal(context.plain.submissions, 1);
});

test('a held submit is sent with the button that was pressed', async () => {
    const context = fixture();
    const button = { name: 'wp-submit' };
    context.handlers.submit(submitOf(context.plain, button));
    await settle();

    assert.equal(context.plain.submitter, button);
});

test('a failed solve shows the message under ordinary fields only', async () => {
    const context = fixture([null]);
    await settle();

    assert.equal(context.plain.message.textContent, ERROR_MESSAGE);
    assert.equal(context.plain.message.hidden, false);
    assert.equal(context.fluent.message, null);
    assert.equal(context.wpdiscuz.message, null);
    assert.equal(context.wpforms.message, null);
});

test('a submit is held and not sent while the solve keeps failing', async () => {
    const context = fixture([null, null]);
    await settle();
    const held = submitOf(context.plain);
    context.handlers.submit(held);
    await settle();

    assert.equal(held.prevented, true);
    assert.equal(context.plain.submissions, 0);
    assert.equal(context.plain.field.value, '');
    assert.equal(context.plain.message.hidden, false);
});

test('a submit after a failed solve solves again and sends the form', async () => {
    const context = fixture([null, 'second-token']);
    await settle();
    context.handlers.submit(submitOf(context.plain));
    await settle();

    assert.equal(context.plain.field.value, 'second-token');
    assert.equal(context.plain.submissions, 1);
    assert.equal(context.plain.message.hidden, true);
});

test('a solve that answers without a token counts as failed', async () => {
    const context = fixture(['']);
    await settle();
    context.handlers.submit(submitOf(context.plain));
    await settle();

    assert.equal(context.plain.field.value, 'shared-token');
    assert.equal(context.plain.submissions, 1);
});

test('a form that stays on the page sends a new token with every attempt', async () => {
    const context = fixture(['first-token', 'second-token', 'third-token']);
    context.plain.sent = [];
    await settle();

    press(context.plain);
    await settle();
    press(context.plain);
    await settle();
    press(context.plain);
    await settle();

    assert.deepEqual(context.plain.sent, ['first-token', 'second-token', 'third-token']);
});

test('a form that stays on the page gets its next token without a second press', async () => {
    const context = fixture(['first-token', 'second-token']);
    context.plain.sent = [];
    await settle();

    press(context.plain);
    await settle();

    assert.equal(context.plain.field.value, 'second-token');
});

test('a form that leaves the page solves no second token', async () => {
    const context = fixture(['first-token', 'second-token']);
    await settle();

    context.handlers.submit(submitOf(context.plain));
    await settle();

    assert.equal(context.plain.field.value, 'first-token');
});

test('an attempt made before the next token is there waits for it', async () => {
    const context = fixture(['first-token', 'second-token']);
    context.plain.sent = [];
    await settle();

    press(context.plain);
    // The form's script has kept the page and the next solve has started, not answered.
    runTimers();
    const early = press(context.plain);
    await settle();

    assert.equal(early.stopped, true);
    assert.deepEqual(context.plain.sent, ['first-token', 'second-token']);
});

test('a second click on a form that leaves the page is not held and solves nothing', async () => {
    const context = fixture(['first-token', 'second-token']);
    await settle();

    context.handlers.submit(submitOf(context.plain));
    await settle();
    const again = submitOf(context.plain);
    context.handlers.submit(again);
    await settle();

    assert.equal(again.prevented, undefined);
    assert.equal(context.plain.submissions, 0);
    assert.equal(context.plain.field.value, 'first-token');
});

test('a page that came back from the back/forward cache does not send its spent token again', async () => {
    const context = fixture(['first-token', 'second-token']);
    await settle();

    context.handlers.submit(submitOf(context.plain));
    await settle();
    context.handlers.pageshow({ persisted: true });
    const again = submitOf(context.plain);
    context.handlers.submit(again);
    await settle();

    assert.equal(again.prevented, true);
    assert.equal(context.plain.field.value, 'second-token');
    assert.equal(context.plain.submissions, 1);
});

test('a form whose markup was replaced after it left gets a new token for the empty field', async () => {
    const context = fixture(['first-token', 'second-token']);
    await settle();

    context.handlers.submit(submitOf(context.plain));
    await settle();
    // A form posting into an iframe: the answer brings a new, empty field.
    context.plain.field.value = '';
    context.handlers.submit(submitOf(context.plain));
    await settle();

    assert.equal(context.plain.field.value, 'second-token');
    assert.equal(context.plain.submissions, 1);
});

test('a solver that answers with the spent token again counts as failed', async () => {
    const context = fixture(['first-token', 'first-token', 'first-token']);
    context.plain.sent = [];
    await settle();

    press(context.plain);
    await settle();
    press(context.plain);
    await settle();

    assert.deepEqual(context.plain.sent, ['first-token']);
    assert.equal(context.plain.message.hidden, false);
});

// Gravity Forms sends with form.submit(): the script hears no submit event,
// only the render of the form that comes back.
test('a Gravity Forms form sent without a submit event gets a new token when it is rendered again', async () => {
    const context = fixture(['first-token', 'second-token', 'third-token']);
    await settle();
    assert.equal(context.plain.field.value, 'first-token');

    for (const next of ['second-token', 'third-token']) {
        context.plain.field.value = '';
        context.handlers.gform_post_render();
        await settle();

        assert.equal(context.plain.field.value, next);
    }
    assert.equal(context.plain.submissions, 0);
});

test('the render of a Gravity Forms form whose field holds a token solves nothing', async () => {
    const context = fixture(['first-token', 'second-token']);
    await settle();

    context.handlers.gform_post_render();
    await settle();

    assert.equal(context.plain.field.value, 'first-token');
});

test('a Gravity Forms form rendered while the token is being solved gets that token', async () => {
    const context = fixture(['first-token', 'second-token']);

    context.handlers.gform_post_render();
    await settle();

    assert.equal(context.plain.field.value, 'first-token');
});

test('a Gravity Forms form rendered again after a failed solve solves again', async () => {
    const context = fixture([null, 'second-token']);
    await settle();
    assert.equal(context.plain.message.hidden, false);

    context.handlers.gform_post_render();
    await settle();

    assert.equal(context.plain.field.value, 'second-token');
    assert.equal(context.plain.message.hidden, true);
});

test('a token Gravity Forms may have sent is not accepted from the solver a second time', async () => {
    const context = fixture(['first-token', 'first-token']);
    await settle();

    context.plain.field.value = '';
    context.handlers.gform_post_render();
    await settle();

    assert.equal(context.plain.field.value, '');
    assert.equal(context.plain.message.hidden, false);
});

test('a page without jQuery loads the script and solves as before', async () => {
    const context = fixture(['first-token'], { jQuery: false });
    await settle();

    assert.equal(context.plain.field.value, 'first-token');
    assert.equal(context.handlers.gform_post_render, undefined);
});

test('a second form on the page gets a new token once Gravity Forms has accepted the first', async () => {
    const context = fixture(['first-token', 'second-token']);
    await settle();

    // The first form went out with the shared token and was answered with its confirmation.
    context.handlers.gform_confirmation_loaded();
    await settle();

    assert.equal(context.plain.field.value, 'second-token');
});

test('a confirmation on a page with no other protected form solves nothing', async () => {
    const context = fixture(['first-token', 'second-token'], { ordinaryField: false });
    await settle();

    context.handlers.gform_confirmation_loaded();
    await settle();

    assert.equal(context.counts.solves, 1);
});

const PRE_SUBMISSION = 'gform/submission/pre_submission';

test('a Gravity Forms submission pressed before the token is there waits for it', async () => {
    const context = fixture(['first-token']);

    const data = await context.handlers[PRE_SUBMISSION]({ form: context.plain, abort: false });

    assert.equal(context.plain.field.value, 'first-token');
    assert.equal(data.abort, false);
    assert.equal(context.counts.solves, 1);
});

test('a Gravity Forms submission pressed right after a refused one waits for the next token', async () => {
    const context = fixture(['first-token', 'second-token']);
    await settle();

    // The answer came back with an empty field and the press follows at once.
    context.plain.field.value = '';
    context.handlers.gform_post_render();
    const data = await context.handlers[PRE_SUBMISSION]({ form: context.plain, abort: false });

    assert.equal(context.plain.field.value, 'second-token');
    assert.equal(data.abort, false);
    assert.equal(context.counts.solves, 2);
});

test('a Gravity Forms submission with a token in its field is not held and solves nothing', async () => {
    const context = fixture(['first-token', 'second-token']);
    await settle();

    const data = context.handlers[PRE_SUBMISSION]({ form: context.plain, abort: false });

    assert.equal(typeof data.then, 'undefined');
    assert.equal(context.counts.solves, 1);
});

test('a Gravity Forms submission is aborted while the solve keeps failing', async () => {
    const context = fixture([null, null]);
    await settle();

    const data = await context.handlers[PRE_SUBMISSION]({ form: context.plain, abort: false });

    assert.equal(data.abort, true);
    assert.equal(context.plain.field.value, '');
    assert.equal(context.plain.message.hidden, false);
});

test('a Gravity Forms submission of a form with a field of another script is left alone', async () => {
    const context = fixture(['first-token']);
    await settle();

    const data = context.handlers[PRE_SUBMISSION]({ form: context.wpforms, abort: false });

    assert.equal(typeof data.then, 'undefined');
    assert.equal(context.wpforms.field.value, '');
});

test('the Gravity Forms filter is added on the first render when its scripts load late', async () => {
    const context = fixture(['first-token'], { gravityFilter: false });
    await settle();
    assert.equal(context.handlers[PRE_SUBMISSION], undefined);

    context.window.gform = { utils: { addAsyncFilter: (name, handler) => { context.handlers[name] = handler; } } };
    context.handlers.gform_post_render();

    assert.equal(typeof context.handlers[PRE_SUBMISSION], 'function');
});

test('a form with a submit event pressed while Gravity Forms renews the token is held for the new one', async () => {
    const context = fixture(['first-token', 'second-token']);
    context.plain.sent = [];
    await settle();

    // The token left through a native submit: the listener takes the page for gone.
    context.handlers.submit(submitOf(context.plain));
    await settle();
    context.handlers.gform_confirmation_loaded();
    // The spent token is still in the field when the press comes.
    press(context.plain);
    await settle();

    assert.deepEqual(context.plain.sent, ['second-token']);
});

test('a second form pressed while its token counts as spent waits for the next one', async () => {
    const context = fixture(['first-token', 'second-token']);
    await settle();

    // The first form was accepted; this one still holds the token it took.
    context.handlers.gform_confirmation_loaded();
    const data = await context.handlers[PRE_SUBMISSION]({ form: context.plain, abort: false });

    assert.equal(context.plain.field.value, 'second-token');
    assert.equal(data.abort, false);
});

test('the Gravity Forms filter is added once, however often a form is rendered', async () => {
    const context = fixture(['first-token']);
    await settle();

    context.handlers.gform_post_render();
    context.handlers.gform_post_render();

    assert.equal(context.counts.filters, 1);
});

test('a Gravity Forms submission another filter already aborted is passed on as it is', async () => {
    const context = fixture(['first-token']);

    const data = context.handlers[PRE_SUBMISSION]({ form: context.plain, abort: true });

    assert.equal(typeof data.then, 'undefined');
    assert.equal(data.abort, true);
});
