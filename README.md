![Privacy CAPTCHA for Cap](.wordpress-org/assets/banner-1544x500.png)

# Privacy CAPTCHA for Cap

WordPress plugin that integrates the self-hosted [Cap](https://trycap.dev/) proof-of-work CAPTCHA into WordPress comments, login, registration, WooCommerce, Gravity Forms, Contact Form 7, Fluent Forms, wpDiscuz, Ultimate Member, WPForms, and Elementor Pro (Form widget and atomic form) — with server-side verification.

![The Cap widget on the WordPress login form](.wordpress-org/assets/screenshot-1.png)

On WordPress.org: [wordpress.org/plugins/privacy-captcha-for-cap](https://wordpress.org/plugins/privacy-captcha-for-cap/), with all screenshots.

## Requirements

- WordPress 6.5+ (uses `wp_enqueue_script_module`)
- PHP 8.3+
- A reachable Cap server

Each integration needs its own plugin and loads only when that plugin is active. Gravity Forms needs version 2.5 or later.

## Installation (development)

```sh
composer install
bun install
bun run build   # copies cap-widget + WASM into assets/
```

The `assets/js/vendor/cap-widget.*`, `assets/wasm/cap_wasm_bg.wasm` and `assets/wasm/hashwx.wasm` files are committed so the plugin works straight from a checkout (and from a WordPress.org zip). Rerun `bun run build` after bumping the upstream deps. `bun run build:check` fails CI if the vendored files drift.

## Configuration

1. Activate the plugin.
2. Go to **Settings → Privacy CAPTCHA for Cap**.
3. Enter your Cap *endpoint base URL* (e.g. `https://cap.example.com/`), *site key*, and *secret key*. Optionally define `CAP_CAPTCHA_SECRET_KEY` in `wp-config.php` to keep the secret out of `wp_options`.
4. Pick a default *display mode*: inline, floating, or programmatic.
5. Pick a *WASM source*: bundled (default, DSGVO-clean) or your own Cap server. Either way the file is served from your own infrastructure — no third-party CDN.
6. Tick the integrations you want enabled.

## Display modes

| Mode | In the settings | Behaviour |
| --- | --- | --- |
| **Inline** | Visible in the form | The widget is rendered visibly inside the form. |
| **Floating** | Opens on submit | The widget is hidden and opens as a popover when the submit button is pressed. Once the check has passed, the form is sent. |
| **Programmatic** | Invisible, solved in the background | A hidden `cap-token` input is rendered. A background script solves the proof-of-work on page load and writes the token before submit. No user interaction needed. |

The Gravity Forms field has a *Display mode* setting that overrides the global default per field.

## Protected surfaces

Each surface is an independent on/off toggle in **Settings → Privacy CAPTCHA for Cap → Integrations**, and the id below is the `$context` passed to the protection filters:

| Context | Surface |
| --- | --- |
| `gravity_forms` | Gravity Forms field |
| `contact_form_7` | Contact Form 7 forms |
| `fluent_forms` | Fluent Forms field |
| `wpdiscuz` | wpDiscuz comment and reply forms |
| `ultimate_member` | Ultimate Member login, registration and password reset forms |
| `wpforms` | WPForms forms |
| `elementor_pro` | Elementor Pro form widget field |
| `elementor_atomic` | Elementor 4 atomic forms (Elementor Pro), checked without a widget |
| `comments` | WordPress comment form |
| `login` | wp-login.php / `login_form` |
| `registration` | WordPress registration |
| `lost_password` | wp-login.php lost password |
| `woocommerce_checkout` | WooCommerce checkout |
| `woocommerce_login` | WooCommerce My Account login |
| `woocommerce_registration` | WooCommerce My Account registration |
| `woocommerce_lost_password` | WooCommerce My Account lost password |

## Form placement

Beyond the on/off surface toggle, form placement controls let you keep a CAPTCHA off legally required or accessibility-sensitive forms:

- **Contact Form 7** — *Automatic* protects every form (add the `[cap_captcha]` form-tag for custom placement, or `cap_captcha: off` in a form's Additional Settings to skip it); *Manual* protects only forms containing the `[cap_captcha]` tag. Verification is scoped to the same set, so an unprotected form is never blocked.
- **Gravity Forms** — add the "Privacy CAPTCHA for Cap" field for precise placement, and/or enable "protect all Gravity Forms" globally. Each form has a **Default / Always / Never** override in its settings; an auto-protected form without the field gets a synthetic `cap_captcha` field injected at runtime. A submission that reaches a protected form through `POST /wp-json/gf/v2/forms/<id>/submissions` or the Web API v1 submissions route from nobody signed in needs a token as the input value `cap-token`; `GFAPI::submit_form()` called from PHP, signed-in API calls and the validation-only route are left alone. Save and Continue is not covered: Gravity Forms saves a draft without validating the form, and its form for sending the resume link sends that mail to any address, as often as it is posted, without a CAPTCHA. Keep Save and Continue off on forms that need the protection.
- **Fluent Forms** — enable the integration, then add one "Privacy CAPTCHA for Cap" field from Advanced Fields to each regular form you want to protect. Forms without the field are not protected. On multi-step forms place the field on the final step, and do not hide it with conditional logic. Conversational forms are not supported. Failed AJAX submissions reset the widget or start a new programmatic challenge.
- **wpDiscuz**: enable the integration; the main comment form and every reply form are protected. wpDiscuz posts comments by AJAX, so the widget is reset (or a new programmatic token solved) after each post. Direct posts to `wp-comments-post.php` on posts that use a wpDiscuz form are checked as well. wpDiscuz' inline feedback forms are not covered.
- **Ultimate Member**: enable the integration; every Ultimate Member login, registration and password reset form is protected, with one switch for all three. In floating mode the form's own submit button opens the check, except on the password reset form, whose button is printed by the template and keeps a separate one. Profile and account forms are not covered. The core Login and Registration switches do not apply to Ultimate Member forms.
- **WPForms**: enable the integration, then either turn on "Automatically protect every WPForms form" in its options or set a form to *Always*. Each form has a **Default / Always / Never** select in the form builder under Settings → Spam Protection and Security; *Default* follows the global option. The widget renders above the submit button, and in floating mode that button opens the check. After a failed AJAX submit the widget is reset (or a new programmatic token solved), except when WPForms refused the form before the token was checked. AMP pages are not covered, and WPForms Pro and its add-ons are untested.
- **Elementor Pro**: enable the integration, then add the "Privacy CAPTCHA for Cap" field to each form widget you want to protect. Forms without the field are not protected, and that holds for every published copy of a form: a saved template that still holds the form without the field has to get the field too. Submissions addressed to a revision, a draft or a trashed copy of the page are refused for visitors; that goes for every Form widget once the integration is on, so a form in an unpublished template embedded with the `[elementor-template]` shortcode stops working for them. The atomic form element of Elementor 4 has a switch of its own, see below. The token is checked after Elementor's own field validation, so a form with a field error keeps it, and it is renewed after every attempt that was sent. In floating mode the form's own submit button opens the check. Tested by hand against Elementor Pro 3.18, 3.35 and 4.2; there is no real-plugin suite, because Elementor Pro cannot be installed in public CI.
- **Elementor atomic form**: needs Elementor 4.4 or later with Elementor Pro. The atomic form has no field to add, so there is one switch and it covers every atomic form on the site. No widget is shown: the visitor's browser solves in the background when the form is sent, a fresh token for every attempt, and the check runs before Elementor stores an uploaded file. A refused submission shows the error message set on the form in the editor. With a site key that requires a press on the widget nothing can be solved in the background, and every atomic form is refused while the switch is on. Tested by hand against Elementor 4.4.2 with Elementor Pro 4.2.3; there is no real-plugin suite, because Elementor Pro cannot be installed in public CI.

For maintenance, hook contracts, test setup, and version updates, see the [Fluent Forms integration guide](docs/fluent-forms-integration.md) and the [WPForms integration guide](docs/wpforms-integration.md).

### Gravity Forms from a front end of your own

Gravity Forms takes submissions from anyone on `POST /wp-json/gf/v2/forms/<id>/submissions` once its REST API is on, and on the older Web API route `gravityformsapi/forms/<id>/submissions`. A submission to a protected form that arrives there from nobody signed in needs a Cap token, sent as the input value `cap-token` next to the form's own values. Each token buys one submission.

In a browser, load the widget from the `cap-widget` package yourself, because Gravity Forms renders nothing there, and point it at your Cap server and site key:

```html
<cap-widget data-cap-api-endpoint="https://cap.example.com/<site-key>/"></cap-widget>
```

```js
document.querySelector('cap-widget').addEventListener('solve', async (event) => {
    await fetch('/wp-json/gf/v2/forms/3/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input_1: 'Hello', 'cap-token': event.detail.token }),
    });
});
```

Without a visible widget, `new Cap({ apiEndpoint }).solve()` resolves to an object with the same `token`. After a submission that failed, solve again: the token is spent.

A server that submits for itself has no browser to solve with and should sign in instead. The REST API v2 accepts a Gravity Forms API key (Basic authentication over HTTPS, OAuth 1.0a otherwise), and a signed-in call needs no token. The Web API v1 submissions route checks no authentication at all, so there the choice is a token, the v2 route, or setting the form to "Never" in its settings. `GFAPI::submit_form()` called from PHP is never checked.

## Styling

In Gravity Forms forms using the Orbital theme, the widget takes on the look of the fields around it: font, text and background colour, border, corner radius, height, checkbox, focus ring and spinner. `assets/css/cap-captcha.css` maps the form's `--gf-*` tokens onto the widget's `--cap-*` custom properties, so form styles picked in the block editor carry over too. Forms on the legacy Gravity Forms theme and all other surfaces keep the widget's own defaults.

To change a value, set the `--cap-*` property on `cap-widget`, on `.cap-captcha` or on the form wrapper with any class selector:

```css
.gform_wrapper cap-widget {
    --cap-focus-ring: var(--brand);
}
```

Setting it on `:root` does not reach Gravity Forms forms, because the presets sit on the form wrapper, which is closer. The full list of properties is in cap-widget's `src/cap.css`. Return `''` from `cap_captcha_style_src` to drop the presets together with the rest of the bundled styles.

## Filter hooks

- `cap_captcha_protect` — master gate for **every** surface. `($enabled, $context)` → bool. Runs before the widget renders and before a submission is verified, so it controls all situations. Example: `add_filter('cap_captcha_protect', fn($on, $ctx) => is_user_logged_in() ? false : $on, 10, 2);`
- `cap_captcha_protect_{context}` — per-surface gate, e.g. `cap_captcha_protect_woocommerce_login`. `($enabled)` → bool. Runs after the master filter. (For `gravity_forms` this is evaluated at load time, so add the filter before the plugin boots.)
- `cap_captcha_fail_open` — `($open, $context)` → bool. The resolved fail-open decision for a surface (after the per-surface override and global default). Fail-open only applies when Cap is unreachable or there is no token; an actively rejected token always blocks.
- `cap_captcha_fail_open_pass` (action) — `($context, $data)` fires when a submission is accepted via fail-open. `$data` carries the relevant id (`entry_id`, `order_id`, `comment_id`, or `user_id`); WPForms passes `form_id` and `entry_id`. The same records are tagged with `cap_captcha_fail_open = 1` meta. WPForms Lite stores no entries, so its `entry_id` is `0` and only the action fires; WPForms Pro entries get a `cap_captcha_fail_open` entry meta row.
- `cap_captcha_widget_src` — override the URL the `cap-widget` ES module is loaded from. Default: `assets/js/vendor/cap-widget.js`.
- `cap_captcha_floating_src` — override the URL of `cap-widget.floating.js`.
- `cap_captcha_programmatic_src` — override the URL of `assets/js/programmatic.js`.
- `cap_captcha_style_src` — override the front-end stylesheet URL. Return `''` to disable the bundled styles entirely.
- `cap_captcha_wasm_url` — override the URL the widget loads its WASM bundle from (sets `window.CAP_CUSTOM_WASM_URL`). Default is whatever the *WASM source* setting resolves to.
- `cap_captcha_hashwx_url` - override the URL of the solver for the `hashwx` protocol (sets `window.CAP_CUSTOM_HASHWX_URL`). Follows the *WASM source* setting like `cap_captcha_wasm_url`. The widget has no JS fallback for hashwx, so this must point at a reachable `hashwx.wasm` whenever the Cap server issues hashwx challenges.
- `cap_captcha_pako_url` — override the URL the widget loads the `pako` decompression library from (sets `window.CAP_PAKO_URL`). Only fetched by older browsers lacking the native `DecompressionStream` API. Default: `assets/js/vendor/pako_inflate.min.js`.
- `cap_captcha_i18n` — override the `data-cap-i18n-*` strings used on `<cap-widget>`. Accepts an `array<string,string>`.
- `cap_captcha_floating_button_classes` — override the CSS classes on the floating-mode trigger button.
- `cap_captcha_floating_position` — `top` (default) or `bottom`. Position of the floating popover relative to the trigger button.
- `cap_captcha_floating_autosubmit_src` — override the URL of the auto-submit helper (`assets/js/floating-autosubmit.js`). Return `''` to disable auto-submit after solve.
- `cap_captcha_display_mode` — override the resolved mode for a specific Gravity Forms field. Receives `($mode, $field)`.

## Scripts

| Command | What it does |
| --- | --- |
| `composer test` | Run Pest unit tests (no WordPress needed) |
| `bun run test:js` | Node tests for the programmatic, Fluent Forms, wpDiscuz, WPForms, Elementor Pro and Elementor atomic form scripts |
| `composer test:integration:setup` | Provision a disposable WordPress fixture for integration tests |
| `composer test:integration` | Run the integration suite against installed form plugins |
| `composer phpstan` | Static analysis (level 6) |
| `composer format` | Apply Pint formatting |
| `composer format:test` | Check Pint formatting |
| `composer pcp` | Build the zip and run WordPress.org Plugin Check against it on a throwaway WP install (`WP_VERSION=7.1-RC3 composer pcp` to target a specific core) |
| `bun run build` | Copy vendored cap-widget + WASM into `assets/` |
| `bun run build:check` | Fail if vendored assets are out of date |
| `bun run translate` | Regenerate POT + update PO files + compile MO |

## Integration tests

`tests/Unit` runs against hand-rolled WordPress stubs and needs nothing installed. The real-plugin tests in `tests/Integration` need a WordPress fixture and the relevant form plugin.

The Gravity Forms suite drives `GFFormDisplay::process_form()` so the multi-page paging logic under test is GF's own rather than our reading of it. That distinction matters: the unit suite hand-sets `pageNumber` on a field, while real Gravity Forms derives it from the field's position relative to the page breaks.

Provision the fixture once — it needs `wp-cli`, PHP with `pdo_sqlite`, and a Gravity Forms copy you hold a licence for (no MySQL, no Gravity Perks):

```sh
CAP_GF_SOURCE=/path/to/gravityforms composer test:integration:setup
composer test:integration
```

The install is cached in `.wp-integration/` (gitignored); pass `--fresh` to the setup script to rebuild it. Cap itself is never contacted — `/siteverify` responses are faked through `pre_http_request`, and a backstop filter fails any other outbound request so the suite stays offline.

The preview-step form is a plain two-page Gravity Form (page break plus an HTML field holding `{all_fields}`), which is exactly the shape the Gravity Wiz *GP Preview Submission* perk produces — so the reported bug reproduces without the commercial perk.

CI does not run the Gravity Forms suite: Gravity Forms is commercial and would need its licence credentials as repository secrets. To wire it up, add a job that installs GF from the `gravity.io` Composer repo using a `COMPOSER_AUTH` secret and `if: github.event.pull_request.head.repo.full_name == github.repository` so it skips on forks.

The Fluent Forms flow runs separately without Gravity Forms. CI provisions WordPress and installs a pinned, built Fluent Forms release from WordPress.org; it also runs the JavaScript retry tests. For the exact local setup, version pins, and coverage limitations, see the [Fluent Forms integration guide](docs/fluent-forms-integration.md#tests).

The wpDiscuz flow runs the same way: install wpDiscuz into the fixture (`wp plugin install wpdiscuz --activate --path="$CAP_WP_ROOT"`), then `CAP_WPDISCUZ_ONLY=1 composer test:integration -- tests/Integration/WpDiscuzFlowTest.php`. wpDiscuz reads the posted id with `filter_input()`, which only sees a real HTTP request, so the suite starts PHP's built-in server on port 8899 against the fixture and posts to `admin-ajax.php`; a must-use plugin it writes for the run fakes Cap's `/siteverify`.

The Ultimate Member flow needs no server: install Ultimate Member into the fixture (`wp plugin install ultimate-member --activate --path="$CAP_WP_ROOT"`), switch the integration on (`wp option patch insert cap_captcha_settings integrations ultimate_member true --format=json --path="$CAP_WP_ROOT"`), then `CAP_UM_ONLY=1 composer test:integration -- tests/Integration/UltimateMemberFlowTest.php`. It runs UM's own form handlers in the test process and creates UM's default forms on first run.

The WPForms flow runs against WPForms Lite from WordPress.org with `CAP_WPFORMS_ONLY=1` and `tests/Integration/WpFormsFlowTest.php`. Non-AJAX submissions run through WPForms' own `process()` in the test process; AJAX submissions go through PHP's built-in server on port 8897, as for wpDiscuz. Keep `CAP_WP_ROOT` outside this checkout for it. For the exact setup and what it covers, see the [WPForms integration guide](docs/wpforms-integration.md#tests).

## Architecture

```
src/
├── Plugin.php                          # boot, register integrations
├── Settings.php                        # WP Settings → Privacy CAPTCHA for Cap
├── Asset/
│   ├── Renderer.php                    # builds <cap-widget> markup
│   └── Enqueuer.php                    # wp_enqueue_script_module, CSS, globals
├── Verification/
│   ├── CapVerifier.php                 # raw HTTP call to /siteverify
│   └── TokenVerifier.php               # request-level wrapper, fail-open
└── Integration/
    ├── Integration.php                 # interface
    ├── Comments.php
    ├── Login.php
    ├── Registration.php
    ├── LostPassword.php
    ├── WooCommerce.php
    ├── GravityForms.php                # registers field + validator
    └── GravityForms/
        ├── Field.php                   # GF_Field subclass
        └── Validator.php               # gform_validation handler
```

## License

GPL-2.0-or-later
