<?php

declare(strict_types=1);

namespace ZirkelDesign\CapCaptcha;

use ZirkelDesign\CapCaptcha\Admin\DashboardWidget;
use ZirkelDesign\CapCaptcha\Asset\Enqueuer;
use ZirkelDesign\CapCaptcha\Asset\Renderer;
use ZirkelDesign\CapCaptcha\Integration\Comments;
use ZirkelDesign\CapCaptcha\Integration\ContactForm7;
use ZirkelDesign\CapCaptcha\Integration\ElementorAtomicForm;
use ZirkelDesign\CapCaptcha\Integration\ElementorPro;
use ZirkelDesign\CapCaptcha\Integration\FluentForms;
use ZirkelDesign\CapCaptcha\Integration\GravityForms;
use ZirkelDesign\CapCaptcha\Integration\Integration;
use ZirkelDesign\CapCaptcha\Integration\Login;
use ZirkelDesign\CapCaptcha\Integration\LostPassword;
use ZirkelDesign\CapCaptcha\Integration\Registration;
use ZirkelDesign\CapCaptcha\Integration\UltimateMember;
use ZirkelDesign\CapCaptcha\Integration\WooCommerce;
use ZirkelDesign\CapCaptcha\Integration\WpDiscuz;
use ZirkelDesign\CapCaptcha\Integration\WpForms;
use ZirkelDesign\CapCaptcha\Status\StatsClient;
use ZirkelDesign\CapCaptcha\Status\StoredKeyPolicy;
use ZirkelDesign\CapCaptcha\Verification\TokenVerifier;

/**
 * Boot the plugin. Wires the central Settings page and conditionally registers
 * each integration that the admin has opted into.
 */
final class Plugin
{
    public const REFRESH_KEY_POLICY_HOOK = 'cap_captcha_refresh_key_policy';

    public static function boot(): void
    {
        // load_plugin_textdomain() is intentionally NOT called — WordPress 4.6+
        // auto-loads any `{textdomain}-{locale}.mo` files found in the plugin's
        // `/languages/` directory, which matches our naming convention.

        $settings = Settings::get_instance();
        $settings->registerHooks();

        $renderer = new Renderer($settings);
        $enqueuer = new Enqueuer($settings);
        $verifier = new TokenVerifier($settings);

        // Each available integration registers its hooks unconditionally and
        // gates rendering + verification at request time through
        // Settings::isProtected(), so the per-surface toggles and the
        // cap_captcha_protect filters control every situation consistently.
        foreach (self::integrations($settings, $renderer, $enqueuer, $verifier) as $integration) {
            if (! $integration->isAvailable()) {
                continue;
            }

            $integration->register();
        }

        // The rules of the site key change on the Cap server, out of sight of
        // WordPress. Reading the key refreshes the copy the forms rely on.
        add_action(self::REFRESH_KEY_POLICY_HOOK, static function () use ($settings): void {
            (new StatsClient($settings))->fetch(true);
        });

        if (is_admin()) {
            (new DashboardWidget($settings))->register();

            // Seeds the option so it is autoloaded before any rule was read.
            add_option(StoredKeyPolicy::OPTION, []);

            if (! wp_next_scheduled(self::REFRESH_KEY_POLICY_HOOK)) {
                wp_schedule_event(time(), 'hourly', self::REFRESH_KEY_POLICY_HOOK);
            }
        }
    }

    public static function deactivate(): void
    {
        wp_clear_scheduled_hook(self::REFRESH_KEY_POLICY_HOOK);
    }

    /**
     * Remove the settings (incl. the secret key), the stored key policy, the
     * stats cache and the cron event, on every site of a network. The
     * fail-open markers on comments, users, orders and entries stay: they
     * belong to those records.
     */
    public static function uninstall(): void
    {
        $sites = is_multisite() ? get_sites(['fields' => 'ids', 'number' => 0]) : [0];

        foreach ($sites as $site) {
            if ($site !== 0) {
                switch_to_blog((int) $site);
            }

            delete_option(Settings::OPTION_KEY);
            delete_option(StoredKeyPolicy::OPTION);
            // shortcut: the per-submission pass transients carry a hashed key and expire on their own, an hour by default.
            delete_transient(StatsClient::CACHE_KEY);
            self::deactivate();

            if ($site !== 0) {
                restore_current_blog();
            }
        }
    }

    /**
     * @return iterable<Integration>
     */
    private static function integrations(
        Settings $settings,
        Renderer $renderer,
        Enqueuer $enqueuer,
        TokenVerifier $verifier,
    ): iterable {
        yield new GravityForms($settings, $renderer, $enqueuer, $verifier);
        yield new ContactForm7($settings, $renderer, $enqueuer, $verifier);
        yield new FluentForms($settings, $renderer, $enqueuer, $verifier);
        yield new WpDiscuz($settings, $renderer, $enqueuer, $verifier);
        yield new UltimateMember($settings, $renderer, $enqueuer, $verifier);
        yield new WpForms($settings, $renderer, $enqueuer, $verifier);
        yield new ElementorPro($settings, $renderer, $enqueuer, $verifier);
        yield new ElementorAtomicForm($settings, $enqueuer, $verifier);
        yield new Comments($settings, $renderer, $enqueuer, $verifier);
        yield new Login($settings, $renderer, $enqueuer, $verifier);
        yield new Registration($settings, $renderer, $enqueuer, $verifier);
        yield new LostPassword($settings, $renderer, $enqueuer, $verifier);
        yield new WooCommerce($settings, $renderer, $enqueuer, $verifier);
    }
}
