=== Privacy CAPTCHA for Cap ===
Contributors: zirkeldesign, d.sturm
Tags: captcha, spam, proof-of-work, comments, woocommerce
Requires at least: 6.5
Tested up to: 7.2
Requires PHP: 8.3
Stable tag: 1.10.2
License: GPL-2.0-or-later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Privacy-friendly spam protection for login, comments, WooCommerce, form and membership plugins, powered by your own Cap server.

== Description ==

**Privacy CAPTCHA for Cap** integrates [Cap](https://trycap.dev/) — a self-hosted, privacy-friendly, proof-of-work CAPTCHA — into the parts of WordPress that attract the most spam: comments, login, user registration, WooCommerce checkout, and Gravity Forms.

Unlike third-party CAPTCHAs (reCAPTCHA, hCaptcha, Turnstile), Cap runs the proof-of-work entirely in the visitor's browser and verifies the token against your own Cap server. No data leaves your infrastructure.

> **Unofficial integration.** Cap is an independent open-source project by tiagozip (https://trycap.dev/, Apache-2.0). This plugin is a third-party integration and is **not affiliated with, endorsed by, or sponsored by** the Cap project. "Cap" refers to that project solely to describe what this plugin works with.

= Features =

* **First-class Gravity Forms field** — drag a "Privacy CAPTCHA for Cap" into any form from the Advanced Fields group. Per-field display-mode override. Entries sent to a protected form through the Gravity Forms REST API or Web API without signing in need a token too, as the input value `cap-token`. Save and Continue is not covered: a draft is saved, and the resume link is mailed to any address, without a CAPTCHA, so keep it off on forms that need the protection.
* **Contact Form 7** integration — protects every CF7 form automatically.
* **Fluent Forms** integration — add a "Privacy CAPTCHA for Cap" field to each regular form you want to protect.
* **wpDiscuz** integration: protects the wpDiscuz comment form and every reply form. Comments sent through wpDiscuz's inline feedback forms (the feedback shortcode) are not checked.
* **Ultimate Member** integration: protects the Ultimate Member login, registration and password reset forms.
* **WPForms** integration: protects every WPForms form, or only those set to "Always" in the form builder. Each form has its own Default / Always / Never setting.
* **Elementor Pro** integration: add a "Privacy CAPTCHA for Cap" field to each Form widget you want to protect. The atomic forms of Elementor 4 (Elementor 4.4 or later) have a switch of their own: they are checked in the background, without a widget.
* **WordPress comments, wp-login, registration, lost password** integrations, togglable from one settings page. On a multisite network the Registration switch protects the signup page (`wp-signup.php`).
* **WooCommerce** integration — checkout plus the My Account login, registration, and lost-password forms, each its own toggle. Only loads when WooCommerce is active. Checkout protection covers the classic checkout, the Checkout block, the payment of an order that already exists (the order-pay page) and orders through express buttons such as Apple Pay and Google Pay. In the Checkout block the floating mode solves in the background. Express buttons are covered by a check in the background that stores a WooCommerce session cookie; with a site key that requires a press on the widget they cannot pass it and their orders are refused.
* **Dashboard widget** — at-a-glance Cap server stats (challenges, verified, failed, hourly chart) right on the WordPress dashboard.
* **Granular per-surface toggles** and **developer filters** (`cap_captcha_protect`) to enable/disable protection on any form, even conditionally.
* **Three display modes**: inline widget, floating popover, or fully programmatic (auto-solves silently).
* **Fully self-hosted assets** — the proof-of-work WebAssembly module, the cap-widget script, and the pako decompression library all ship inside the plugin and are served locally, so no jsdelivr or other third-party CDN is contacted at runtime. DSGVO/GDPR-clean by default.
* **WP 6.5+ native script-module API** for proper ES-module loading.
* **i18n-ready** with German translations bundled.
* **Matches your Gravity Forms design:** in Orbital forms the CAPTCHA takes on the look of the fields around it, including form styles set in the block editor. Everything stays overridable with CSS custom properties.
* **Filter hooks** for protection gating, asset URLs, button classes, i18n strings, and the display mode.

= Requirements =

* WordPress 6.5 or later
* PHP 8.3 or later
* A reachable Cap server (see https://trycap.dev/)

Each integration needs its own plugin and loads only when that plugin is active. Gravity Forms needs version 2.5 or later.

= More from zirkel.design =

* [Course Embed for Viona](https://wordpress.org/plugins/course-embed-for-viona/): embed the Viona course list of your IBB partner account with a block or a shortcode.
* [Regex Validation for Gravity Forms](https://wordpress.org/plugins/regex-validation-for-gravity-forms/): regular expression validation for Gravity Forms fields, with Unicode support and ready-made presets.
* [Zirkel AI Image Disclosure](https://wordpress.org/plugins/zirkel-ai-image-disclosure/): a small, accessible label for AI-generated images, set automatically from their IPTC or C2PA metadata on upload.
* [Zirkel Virtual IBAN for WooCommerce](https://wordpress.org/plugins/zirkel-iban-for-woocommerce/): unique virtual bank details per order for bank transfers in WooCommerce, reconciled automatically via Stripe.

== Installation ==

1. Upload the `privacy-captcha-for-cap` folder to `/wp-content/plugins/`.
2. Activate the plugin via the *Plugins* menu in WordPress.
3. Go to **Settings → Privacy CAPTCHA for Cap** and enter your Cap endpoint URL, site key, and secret key.
4. Tick the integrations you want to enable.

== Frequently Asked Questions ==

= Is this an official Cap plugin? =

No. Cap is an independent open-source project by tiagozip (https://trycap.dev/), licensed under Apache-2.0. This plugin is an unofficial third-party integration and is not affiliated with or endorsed by the Cap project. We reference the "Cap" name only to indicate which software this plugin works with.

= Where do I get a Cap endpoint, site key and secret? =

You provision those in your self-hosted Cap server. See the Cap documentation at https://trycap.dev/.

= Where is the WASM loaded from? =

By default: from the copies bundled inside this plugin under `wp-content/plugins/privacy-captcha-for-cap/assets/wasm/`. There are two: `cap_wasm_bg.wasm` for the classic SHA-256 challenge and `hashwx.wasm` for the `hashwx` challenge that newer Cap servers issue by default. You can optionally switch to your own Cap server's `/assets/` endpoint under **Settings → Privacy CAPTCHA for Cap → Privacy**. Either way the files are served from your own infrastructure, and no third-party CDN is contacted.

= Why is a `.wasm` file bundled, and where does it come from? =

The bundled `assets/wasm/cap_wasm_bg.wasm` and `assets/wasm/hashwx.wasm` are the WebAssembly modules the Cap widget uses to run the proof-of-work challenge in the visitor's browser. Bundling it locally is the privacy-friendly default: it means no third-party CDN (jsdelivr) is contacted at page load, so visitor IPs are never shared (DSGVO/GDPR-clean).

Both are the unmodified upstream files from the `@cap.js/wasm` npm package (Apache-2.0), part of the open-source Cap project. The plugin does not alter them. Its source and build live in the Cap repository at https://github.com/tiagozip/cap, and the vendoring step is reproducible via `scripts/build-assets.mjs` (`bun run build`), which copies the files verbatim and `bun run build:check` verifies they match upstream.

= Can I store the secret outside the database? =

Yes. Define `CAP_CAPTCHA_SECRET_KEY` in `wp-config.php` and the plugin will use it instead of the value saved in `wp_options`.

= What is "fail-open" mode? =

When enabled, the plugin lets submissions through if the Cap server is unreachable. Off by default — only turn it on if temporary outages must not block legitimate users (logins, checkouts). It applies only when Cap genuinely can't be reached; a CAPTCHA the server actively rejects is always blocked. You can set fail-open **per form** (e.g. open for logins, closed for contact forms) under the global toggle, and any submission accepted this way is flagged for review (Gravity Forms entries, WPForms Pro entries, WooCommerce orders, comments, and new users get a `cap_captcha_fail_open` marker; orders also get a note).

= Does it work with multi-page Gravity Forms and preview steps? =

Yes. On a multi-page form the CAPTCHA is only required on the page that shows it, or on the final submit. When a form is protected automatically, the field is placed on the **last** page — which on a form built with a preview step (a page break plus `{all_fields}`) is the preview page, right next to the submit button. If that last page can be hidden by conditional logic, place the CAPTCHA field manually on a page that always renders, or move it with the `cap_captcha_gf_field_page` filter — the plugin will not enforce a CAPTCHA the visitor was never shown.

= Does the bundled `cap-widget` script make any external requests? =

No third-party CDN requests. All widget assets are bundled and served from this plugin, including the `pako` decompression library (`assets/js/vendor/pako_inflate.min.js`), which older browsers without the native `DecompressionStream` API load locally instead of from jsdelivr. The only network requests the widget makes are to your own Cap endpoint to fetch and verify challenges.

= Can I turn protection on or off per form in code? =

Yes. Every surface passes through the `cap_captcha_protect` filter — `($enabled, $context)` returning a boolean — before the widget renders and before a submission is verified. For example, to skip the CAPTCHA for logged-in users everywhere: `add_filter('cap_captcha_protect', fn($on, $ctx) => is_user_logged_in() ? false : $on, 10, 2);`. There is also a per-surface filter, e.g. `cap_captcha_protect_woocommerce_login`. Context ids: gravity_forms, contact_form_7, fluent_forms, wpdiscuz, ultimate_member, wpforms, comments, login, registration, lost_password, woocommerce_checkout, woocommerce_login, woocommerce_registration, woocommerce_lost_password.

= Can I keep the CAPTCHA off a specific Contact Form 7 or Gravity Forms form? =

Yes — useful for legally required or accessibility-sensitive forms. For **Contact Form 7**, set the mode to *Manual* (Settings → Form placement) and add the `[cap_captcha]` tag only to the forms you want protected; or, in *Automatic* mode, add `cap_captcha: off` to a form's Additional Settings to skip just that one. For **Gravity Forms**, each form has a *Privacy CAPTCHA* setting (Default / Always / Never) so you can exclude individual forms even when "protect all" is on. For **Fluent Forms**, only forms containing the CAPTCHA field are protected; add one field on the last step of a regular form. Conversational forms are not supported. For **WPForms**, each form has a *Protect this form* setting (Default / Always / Never) in the form builder under Settings → Spam Protection and Security; Default follows "Automatically protect every WPForms form".

= Can I change how the CAPTCHA looks? =

In Gravity Forms forms using the Orbital theme it already follows the look of your fields. Anywhere else, or to change a detail, set the widget's CSS custom properties (`--cap-background`, `--cap-border-color`, `--cap-border-radius`, `--cap-focus-ring` and others) on `cap-widget` or on the form. In Gravity Forms, set them on the form or the widget rather than on `:root`.

= Are there developer hooks / filters? =

Yes. The main ones:

* `cap_captcha_protect` — master gate for every surface: `($enabled, $context)` returning a boolean. Runs before the widget renders and before a submission is verified.
* `cap_captcha_protect_{context}` — per-surface gate, e.g. `cap_captcha_protect_woocommerce_login`.
* `cap_captcha_fail_open` — `($open, $context)` the resolved fail-open decision for a surface; plus a `cap_captcha_fail_open_pass` action when a submission is accepted via fail-open.
* `cap_captcha_require_token` — `($required, $context)` return `false` to let a surface through when no token was submitted at all. Fail-open does **not** cover this case: it applies only to an unreachable Cap server.
* `cap_captcha_gf_field_page` — `($page, $form)` which page the auto-injected Gravity Forms field is placed on (defaults to the last page).
* `cap_captcha_gf_verified_ttl` — `($seconds)` how long a solved challenge stays valid across the pages of one multi-page Gravity Forms submission (default one hour); plus a `cap_captcha_gf_skipped_hidden($formId, $fieldId)` action when conditional logic hid the field and enforcement was skipped.
* `cap_captcha_widget_src`, `cap_captcha_floating_src`, `cap_captcha_programmatic_src`, `cap_captcha_style_src` — override the script/style URLs (return `''` for the style to disable bundled CSS).
* `cap_captcha_wasm_url`, `cap_captcha_hashwx_url`, `cap_captcha_pako_url`: override the WASM / pako URLs (default to the bundled copies).
* `cap_captcha_isolate_frame`: `($isolated)` return `false` to let the Cap server's check share the page instead of running in a frame that cannot read it, e.g. on chosen requests.
* `cap_captcha_force_inline`: `($forced)` whether forms show the inline widget whatever their display mode, which is the case when the site key requires a press on the widget.
* `cap_captcha_i18n` — override the widget's `data-cap-i18n-*` strings.
* `cap_captcha_floating_button_classes`, `cap_captcha_floating_position`, `cap_captcha_floating_autosubmit_src` — floating-mode tweaks.
* `cap_captcha_display_mode` — override the resolved display mode for a specific Gravity Forms field.

The full, annotated list with examples is in README.md.

= What is removed when I delete the plugin? =

Deleting the plugin under Plugins removes its settings, including the secret key and the API key, the stored rules of the site key, the cached statistics and the hourly refresh, on every site of a network. Deactivating it keeps the settings. The fail-open markers on comments, users, orders and form entries stay, and so do the CAPTCHA fields and per-form settings inside your forms, because they belong to those records.

= Where do I report a security issue? =

Please do not post it in an issue or the support forum. Report it privately through [GitHub security advisories](https://github.com/zirkeldesign/privacy-captcha-for-cap/security/advisories/new). We confirm receipt, fix it, and credit you in the changelog unless you prefer not to be named.

= Found a bug or have an idea? =

Please open an issue on [GitHub](https://github.com/zirkeldesign/privacy-captcha-for-cap/issues) or ask in the [support forum](https://wordpress.org/support/plugin/privacy-captcha-for-cap/).

== Screenshots ==

1. The widget on the WordPress login form, in the "Visible in the form" mode.
2. The status panel on the settings page: challenges, verified and failed checks, solve time, difficulty and today's checks per hour, read from your own Cap server.
3. The same statistics as a dashboard widget.
4. Each form you can protect has its own switch. Integrations for plugins that are not active are shown but cannot be switched on.

== Changelog ==

= 1.10.2 =
* Security: on a WPForms form with Stripe payments, one solved CAPTCHA could be used for a second submission when two were sent at the same moment. A CAPTCHA still had to be solved. Sites without such a form were not affected.
* Security: on a multisite network, only a network administrator can change the Cap server address now. Before, a site administrator could make the server send requests to any address. Single sites were not affected.
* Security: the settings page no longer shows the saved secret key and API key in its page source. A saved key appears as dots; leave them to keep the key. All three were found in a review of 1.10.0.
* Changed: the readme now says that Gravity Forms' "Save and Continue" is not protected by the CAPTCHA.

= 1.10.1 =
* Security: on a Gravity Forms form protected by the plugin, one solved CAPTCHA could be used for more than one entry when the same submission was sent several times at once. A CAPTCHA still had to be solved. Sites that do not protect a Gravity Forms form were not affected. Found in a review of 1.10.0.

= 1.10.0 =
* Added: protection for WPForms. Protect every WPForms form, or choose per form in the form builder under Settings → Spam Protection and Security. Off until you switch it on. Thanks to @D3strukt0r.
* Added: protection for Elementor Pro forms. Add the "Privacy CAPTCHA for Cap" field to each Form widget you want to protect. Off until you switch it on.
* Added: protection for the atomic form of Elementor 4 (Elementor 4.4 or later with Elementor Pro). One switch protects every atomic form; no widget is shown, the check runs in the background when the form is sent. Off until you switch it on.
* Fixed: with Ultimate Member 2.14.3 the Ultimate Member password reset form was refused on every attempt. Affected were sites on 1.9.0 or 1.9.1 with the Ultimate Member switch on. No reset passed without a solved CAPTCHA.
* Fixed: in the "Invisible, solved in the background" display mode a form that stays on the page, such as a Contact Form 7 form or a Gravity Forms form with AJAX, was refused from the second attempt on.
* Fixed: on block themes, a form that is only shown in the footer of the page, such as a form in a popup, showed the CAPTCHA without it ever starting.
* Improved: tested and confirmed compatible with WordPress 7.2.

= 1.9.1 =
* Security: several ways to send a protected form or order without solving the CAPTCHA are closed. Affected were shops with checkout protection on (orders through the Checkout block, through express buttons such as Apple Pay and Google Pay, and payments for an order that already exists), multisite networks with the Registration switch on, and sites that protect a Gravity Forms form while the Gravity Forms REST API or Web API is switched on. Sites that use none of these were not affected. Found in a review of 1.9.0.
* Added: the CAPTCHA now shows in the WooCommerce Checkout block and on the page where a customer pays for an existing order.
* Added: the CAPTCHA now shows on the signup page of a multisite network.
* Changed: orders through express payment buttons are checked in the background. Visitors get a WooCommerce session cookie for it. With a site key that requires a press on the widget, express orders are refused.
* Changed: entries sent to a protected Gravity Forms form through its API without signing in need a CAPTCHA token. If your own app or website sends entries this way, see "Gravity Forms from a front end of your own" in the README on GitHub, or set the form to "Never protect this form".

= 1.9.0 =
* Security: the WooCommerce My Account registration and lost-password forms could be sent without solving the CAPTCHA. Shops that protect these two forms should update. The checkout, login and all other forms were not affected.
* Added: protection for the Ultimate Member login, registration and password reset forms.
* Added: protection for the WordPress "Lost password" form, so bots can no longer make your site send password reset emails. Off until you switch it on.
* Added: support for Cap 4 servers.
* Added: "Isolate the Cap check from the page" under Privacy, on by default. It keeps the Cap server's bot check from reading the page, as up to 1.7.0. Site keys that block on behavior or on automated interactions need it switched off.
* Improved: "Test connection" now checks the secret key, explains why the Cap server refuses a key, tests the settings before they are saved and works without an API key.
* Improved: the status panel says when the Cap server no longer accepts the secret.
* Improved: forms switch to the visible widget on their own when the site key requires a click on it, which the floating and invisible modes cannot give. The settings page says when that happens.
* Fixed: with "let submissions through when the Cap server is unreachable" switched on, an outage of the Cap server still blocked every form.
* Fixed: after a validation error at the classic WooCommerce checkout, such as a missing phone number, the next "Place order" failed the CAPTCHA check.
* Fixed: in the invisible mode, a challenge that could not be solved left the submit button dead. The form now shows a message and tries again on the next click.
* Fixed: the status panel showed the previous site key for up to five minutes after saving.

= 1.8.2 =
* Security: the CAPTCHA on the WordPress login and registration forms could be skipped, and orders placed through the WooCommerce Store API were never checked. Every login and registration that wp-login.php handles is now checked, and so are Store API orders on shops with the classic checkout, except orders paid through a gateway's express buttons. Sites with these forms protected should update. Thanks to D3strukt0r for reporting.
* Changed: login forms of themes or other plugins that post to their own page are no longer checked; they never showed the CAPTCHA.

= 1.8.1 =
* Added: FAQ entries on how to report a security issue privately and where to send bugs and ideas.

= 1.8.0 =
* Added: wpDiscuz support. Switch on the wpDiscuz integration to protect the comment form and all reply forms.
* Improved: in floating mode, Fluent Forms now uses the form's own submit button for the check instead of showing a second button.
* Changed: the display modes are named by what they do, for example "Opens on submit (floating)". Your saved setting stays as it is.

= 1.7.0 =
* Added: Fluent Forms support. Add the "Privacy CAPTCHA for Cap" field to each form you want to protect. Thanks to @bernhardkaindl.
* Security: with the fail-open option switched on, a manipulated request could get past the CAPTCHA by making the check itself fail. Such requests are now rejected. Sites that left the option off were not affected.

= 1.6.2 =
* Changed: the plugin page lists the right authors, zirkel.design and Daniel Sturm.

= 1.6.1 =
* Fixed: the CAPTCHA added to Gravity Forms automatically no longer gets squeezed into one column by themes that lay out form fields in a grid.

= 1.6.0 =
* Improved: the status panel shows the real difficulty of keys created with Cap 3.1 or newer, and "Test connection" checks that your Cap server serves the files the CAPTCHA needs. Thanks to @loxK.

= 1.5.1 =
* Fixed: a "wasm load failed" warning on the login page when only registration (or only login) is protected.

= 1.5.0 =
* Improved: in Gravity Forms forms using the Orbital theme, the CAPTCHA now matches the fields around it (font, colours, border, corners, height), including form styles set in the block editor.
* Added: French translation.

= 1.4.0 =
* Fixed: the CAPTCHA failed with "unsupported format-2 protocol 'hashwx'" on site keys created with Cap 3.1 or newer, which use the new hashwx challenge by default. Those keys work now, and older keys keep working as before.
* Improved: the solver for the new challenge ships inside the plugin like the existing one, so still no third-party CDN is contacted.

= 1.3.2 =
* Improved: tested and confirmed compatible with WordPress 7.1.

= 1.3.1 =
* Fixed: a fatal error that took the site down when the plugin ran alongside Gravity Forms 3.0 or newer. If you use Gravity Forms 3.x, please update.

= 1.3.0 =
* Fixed: multi-page Gravity Forms — including forms with a preview step — now work correctly. Previously the CAPTCHA could not be completed on the final page: depending on your fail-open setting the form was either impossible to send, or could be sent without solving the CAPTCHA at all.
* Fixed: fail-open mode no longer lets a submission through when no CAPTCHA was solved at all. It now only applies when the Cap server is genuinely unreachable, as described in the settings. **If you had fail-open enabled, your forms were effectively unprotected — please re-test your forms after updating.**
* Improved: when a Gravity Forms submission fails the CAPTCHA, visitors are taken back to the page that actually shows it.
* Improved: logins and comments made through the REST API, XML-RPC or WP-CLI are no longer blocked by the CAPTCHA — they never show one.
* Fixed: missing spacing between the CAPTCHA and the button below it on the WordPress login form.

= 1.2.5 =
* Fixed: temporarily deactivating Gravity Forms, Contact Form 7 or WooCommerce and then saving the settings page silently switched that integration off, so protection stayed disabled after reactivating the plugin. Those settings are now preserved.
* Fixed: on sites without Gravity Forms, the Gravity Forms integration appeared ticked on a fresh install.

= 1.2.4 =
* Fixed: the plugin only worked when Gravity Forms was active. Without it, the "Settings → Privacy CAPTCHA for Cap" page never appeared and the comments, login, registration and WooCommerce protection never ran. Gravity Forms and Contact Form 7 are optional again, as documented — each integration is skipped only if its own plugin is missing.
* Improved: the plugin now runs from any copy of its source, so downloading it from GitHub works as well as installing from WordPress.org. Installable builds are attached to each GitHub release from now on.
* Improved: smaller download — the plugin no longer ships a Composer autoloader it never needed.

= 1.2.2 =
* Fixed: with an integration enabled but the plugin not yet configured (missing endpoint, site key, or secret), logins and other forms could be blocked with a "CAPTCHA verification failed" error. An unconfigured plugin now never blocks submissions — protection simply stays off (and admins still see the "not configured" notice) until the Cap settings are filled in.

= 1.2.1 =
* Fixed: creating an account during WooCommerce checkout no longer shows a "CAPTCHA verification failed" error when the CAPTCHA is only enabled for the My Account forms (the widget isn't rendered on checkout). The My Account registration form is still protected as before.

= 1.2.0 =
* Added: per-form fail-open — let logins through during a Cap outage while still requiring a valid proof on contact forms (or any mix). Set it per surface, or keep the global default.
* Added: submissions accepted during a Cap outage are now flagged for review (Gravity Forms entries, WooCommerce orders, comments, and new users get a "fail-open" marker; orders also get a note).
* Improved: a CAPTCHA that the Cap server actively rejects is always blocked — fail-open only applies when Cap genuinely can't be reached.

= 1.1.0 =
* Added: Contact Form 7 integration with placement control — automatic on all forms, or manual via the [cap_captcha] tag (so you can keep the CAPTCHA off legally required or accessibility-sensitive forms).
* Added: Gravity Forms automatic protection — global "protect all" plus a per-form Default / Always / Never override, alongside the existing field.
* Added: WooCommerce My Account login, registration, and lost-password forms (each its own toggle, alongside checkout).
* Added: dashboard widget showing your Cap server stats at a glance.
* Added: granular per-surface toggles and a `cap_captcha_protect` developer filter to control protection on any form, even conditionally.
* Fixed: the Login integration no longer interferes with WooCommerce My Account logins.

= 1.0.0 =
* Initial release.
* Gravity Forms field (inline / floating / programmatic display).
* Comments, login, registration, WooCommerce integrations.
* Fully self-hosted assets — WASM module, cap-widget script, and pako library all bundled and served locally; no third-party CDN is contacted at runtime. DSGVO-clean by default.
* WP 6.5 native script-module loading.
* Top-level Settings → Privacy CAPTCHA for Cap page with integration toggles, WASM source choice (this plugin or your own Cap server), fail-open switch.
* German translations.
