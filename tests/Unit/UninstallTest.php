<?php

declare(strict_types=1);

use ZirkelDesign\CapCaptcha\Plugin;
use ZirkelDesign\CapCaptcha\Settings;
use ZirkelDesign\CapCaptcha\Status\StatsClient;
use ZirkelDesign\CapCaptcha\Status\StoredKeyPolicy;

beforeEach(function (): void {
    cap_reset_options();
    cap_reset_transients();
    $GLOBALS['__cap_multisite'] = false;
    $GLOBALS['__cap_cleared_hooks'] = [];
    unset($GLOBALS['__cap_sites'], $GLOBALS['__cap_site_store'], $GLOBALS['__cap_current_site'], $GLOBALS['__cap_previous_site']);
});

afterEach(function (): void {
    $GLOBALS['__cap_multisite'] = false;
});

function cap_seed_site(): void
{
    update_option(Settings::OPTION_KEY, ['secret_key' => 'deadbeef']);
    update_option(StoredKeyPolicy::OPTION, ['interaction' => true]);
    update_option('blogname', 'kept');
    set_transient(StatsClient::CACHE_KEY, ['challenges' => 1], 60);
}

it('removes the settings, key policy, stats cache and cron event', function (): void {
    cap_seed_site();

    Plugin::uninstall();

    expect(get_option(Settings::OPTION_KEY))->toBeFalse()
        ->and(get_option(StoredKeyPolicy::OPTION))->toBeFalse()
        ->and(get_option('blogname'))->toBe('kept')
        ->and(get_transient(StatsClient::CACHE_KEY))->toBeFalse()
        ->and($GLOBALS['__cap_cleared_hooks'])->toBe(['0:'.Plugin::REFRESH_KEY_POLICY_HOOK]);
});

it('cleans every site of a network and returns to the current one', function (): void {
    $GLOBALS['__cap_multisite'] = true;
    $GLOBALS['__cap_sites'] = [1, 2];
    foreach ([1, 2] as $site) {
        switch_to_blog($site);
        cap_seed_site();
        restore_current_blog();
    }

    Plugin::uninstall();

    foreach ([1, 2] as $site) {
        switch_to_blog($site);
        expect(get_option(Settings::OPTION_KEY))->toBeFalse()
            ->and(get_option(StoredKeyPolicy::OPTION))->toBeFalse()
            ->and(get_option('blogname'))->toBe('kept')
            ->and(get_transient(StatsClient::CACHE_KEY))->toBeFalse();
        restore_current_blog();
    }

    expect($GLOBALS['__cap_current_site'])->toBe(0)
        ->and($GLOBALS['__cap_cleared_hooks'])->toBe([
            '1:'.Plugin::REFRESH_KEY_POLICY_HOOK,
            '2:'.Plugin::REFRESH_KEY_POLICY_HOOK,
        ]);
});
