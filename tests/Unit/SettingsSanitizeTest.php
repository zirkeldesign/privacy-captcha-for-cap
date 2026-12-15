<?php

declare(strict_types=1);

use ZirkelDesign\CapCaptcha\Settings;

beforeEach(function (): void {
    cap_reset_options();
    cap_reset_filters();
    capResetSettingsSingleton();
    unset($GLOBALS['__cap_multisite'], $GLOBALS['__cap_logged_in'], $GLOBALS['__cap_caps']);
});

afterEach(function (): void {
    unset($GLOBALS['__cap_multisite'], $GLOBALS['__cap_logged_in'], $GLOBALS['__cap_caps']);
});

it('defaults every integration to off', function (): void {
    // Gravity Forms used to default to on, a leftover from when the plugin was
    // Gravity Forms-only. On a site without it the card showed ticked.
    $settings = new Settings;

    foreach (Settings::SURFACES as $surface) {
        expect($settings->isIntegrationEnabled($surface))->toBeFalse();
    }
});

it('keeps an enabled integration whose plugin is inactive when settings are saved', function (): void {
    // Gravity Forms is not loaded in this environment, so its card renders
    // disabled — and disabled checkboxes are never submitted. Reading the POST
    // alone would switch the integration off behind the admin's back.
    update_option(Settings::OPTION_KEY, [
        'integrations' => ['gravity_forms' => true, 'comments' => true],
    ]);
    capResetSettingsSingleton();

    $saved = Settings::get_instance()->sanitize([
        'integrations' => ['comments' => '1'],
    ]);

    expect($saved['integrations']['gravity_forms'])->toBeTrue();
    expect($saved['integrations']['comments'])->toBeTrue();
});

it('still lets an available integration be switched off', function (): void {
    // Comments needs no host plugin, so its card is always enabled and an
    // absent checkbox genuinely means "the admin unticked it".
    update_option(Settings::OPTION_KEY, [
        'integrations' => ['comments' => true, 'login' => true],
    ]);
    capResetSettingsSingleton();

    $saved = Settings::get_instance()->sanitize([
        'integrations' => ['login' => '1'],
    ]);

    expect($saved['integrations']['comments'])->toBeFalse();
    expect($saved['integrations']['login'])->toBeTrue();
});

it('does not resurrect an unavailable integration that was already off', function (): void {
    update_option(Settings::OPTION_KEY, ['integrations' => ['gravity_forms' => false]]);
    capResetSettingsSingleton();

    $saved = Settings::get_instance()->sanitize(['integrations' => []]);

    expect($saved['integrations']['gravity_forms'])->toBeFalse();
});

it('preserves the Fluent Forms setting when that plugin is unavailable', function (): void {
    update_option(Settings::OPTION_KEY, ['integrations' => ['fluent_forms' => true]]);

    $saved = Settings::get_instance()->sanitize(['integrations' => []]);

    expect($saved['integrations']['fluent_forms'])->toBeTrue();
});

it('preserves the WooCommerce master toggle too', function (): void {
    update_option(Settings::OPTION_KEY, [
        'integrations' => ['woocommerce' => true, 'woocommerce_checkout' => true],
    ]);
    capResetSettingsSingleton();

    $saved = Settings::get_instance()->sanitize(['integrations' => []]);

    expect($saved['integrations']['woocommerce'])->toBeTrue();
    expect($saved['integrations']['woocommerce_checkout'])->toBeTrue();
});

it('isolates the Cap check until the box is unticked and saved', function (): void {
    $settings = Settings::get_instance();

    // Nothing stored yet, as on a site that updates from a version without
    // the setting: the frame stays as closed off as cap-widget 0.1.58 kept it.
    expect($settings->isFrameIsolated())->toBeTrue()
        ->and($settings->sanitize(['isolate_frame' => '1'])['isolate_frame'])->toBeTrue()
        ->and($settings->sanitize([])['isolate_frame'])->toBeFalse();
});

it('previews a submitted form without touching what is saved', function (): void {
    update_option(Settings::OPTION_KEY, ['site_key' => 'saved', 'secret_key' => 'kept']);
    capResetSettingsSingleton();
    $settings = Settings::get_instance();

    $preview = $settings->withSubmitted(['site_key' => 'typed', 'secret_key' => 'kept', 'admin_api_key' => " id_token\n"]);

    expect($preview->getSiteKey())->toBe('typed')
        ->and($preview->getAdminApiKey())->toBe('id_token')
        ->and($settings->getSiteKey())->toBe('saved')
        ->and(get_option(Settings::OPTION_KEY)['site_key'])->toBe('saved');
});

it('keeps a wp-config secret away from an endpoint that is only typed into the form', function (): void {
    // A constant cannot be undefined again, so this case runs in its own process.
    $script = <<<'PHP'
    define('CAP_CAPTCHA_SECRET_KEY', 'locked');
    require 'tests/bootstrap.php';
    update_option(ZirkelDesign\CapCaptcha\Settings::OPTION_KEY, ['endpoint_base' => 'https://cap.example.test/', 'site_key' => 'saved']);
    $preview = ZirkelDesign\CapCaptcha\Settings::get_instance()->withSubmitted(['endpoint_base' => 'https://elsewhere.example.test/', 'site_key' => 'typed']);
    echo $preview->getEndpointBase(), '|', $preview->getSiteKey(), '|', $preview->getSecretKey(), '|', var_export($preview->typedEndpointSkipped, true);
    PHP;

    exec(escapeshellarg(PHP_BINARY).' -r '.escapeshellarg($script).' 2>&1', $output, $exit);

    expect($exit)->toBe(0)
        ->and(implode('', $output))->toBe('https://cap.example.test/|typed|locked|true');
});

it('previews a typed endpoint when no secret is a wp-config constant', function (): void {
    update_option(Settings::OPTION_KEY, ['endpoint_base' => 'https://cap.example.test/']);
    capResetSettingsSingleton();

    $preview = Settings::get_instance()->withSubmitted(['endpoint_base' => 'https://elsewhere.example.test/']);

    expect($preview->getEndpointBase())->toBe('https://elsewhere.example.test/')
        ->and($preview->typedEndpointSkipped)->toBeFalse();
});

it('keeps the saved endpoint when a site administrator of a network types another one', function (): void {
    // The server requests the endpoint and reports the answer: a site admin could aim it at internal addresses.
    $GLOBALS['__cap_multisite'] = true;
    $GLOBALS['__cap_logged_in'] = true;
    $GLOBALS['__cap_caps'] = ['manage_options'];
    update_option(Settings::OPTION_KEY, ['endpoint_base' => 'https://cap.example.test/']);
    capResetSettingsSingleton();

    $settings = Settings::get_instance();

    expect($settings->sanitize(['endpoint_base' => 'http://169.254.169.254/'])['endpoint_base'])->toBe('https://cap.example.test/')
        ->and($settings->withSubmitted(['endpoint_base' => 'http://169.254.169.254/'])->getEndpointBase())->toStartWith('https://cap.example.test');
});

it('lets a network administrator, WP-CLI and a single site change the endpoint', function (bool $multisite, bool $loggedIn, array $caps): void {
    $GLOBALS['__cap_multisite'] = $multisite;
    $GLOBALS['__cap_logged_in'] = $loggedIn;
    $GLOBALS['__cap_caps'] = $caps;
    update_option(Settings::OPTION_KEY, ['endpoint_base' => 'https://cap.example.test/']);
    capResetSettingsSingleton();

    expect(Settings::get_instance()->sanitize(['endpoint_base' => 'https://new.example.test/'])['endpoint_base'])->toBe('https://new.example.test/');
})->with([
    'network admin' => [true, true, ['manage_options', 'manage_network_options']],
    'WP-CLI on a network' => [true, false, []],
    'single site admin' => [false, true, ['manage_options']],
]);

it('keeps a saved key when its placeholder comes back, replaces it when typed over and clears it when emptied', function (string $field, Closure $getter): void {
    update_option(Settings::OPTION_KEY, [$field => 'saved-key']);
    capResetSettingsSingleton();
    $settings = Settings::get_instance();

    expect($settings->sanitize([$field => Settings::KEY_PLACEHOLDER])[$field])->toBe('saved-key')
        ->and($settings->sanitize([$field => 'new-key'])[$field])->toBe('new-key')
        ->and($settings->sanitize([$field => ''])[$field])->toBe('')
        ->and($getter($settings->withSubmitted([$field => Settings::KEY_PLACEHOLDER])))->toBe('saved-key');
})->with([
    'secret key' => ['secret_key', fn (Settings $s): string => $s->getSecretKey()],
    'API key' => ['admin_api_key', fn (Settings $s): string => $s->getAdminApiKey()],
]);
