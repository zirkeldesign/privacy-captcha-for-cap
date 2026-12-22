<?php

declare(strict_types=1);

use ZirkelDesign\CapCaptcha\Plugin;

if (! defined('WP_UNINSTALL_PLUGIN')) {
    exit;
}

require_once file_exists(__DIR__.'/vendor/autoload.php') ? __DIR__.'/vendor/autoload.php' : __DIR__.'/autoload.php';

Plugin::uninstall();
