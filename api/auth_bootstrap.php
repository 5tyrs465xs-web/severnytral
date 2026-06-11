<?php

declare(strict_types=1);

/**
 * Базовый URL-путь приложения: родитель каталога /api (напр. /severny-tral/).
 */
function app_base_path(): string
{
    $script = (string) ($_SERVER['SCRIPT_NAME'] ?? '');
    if ($script === '') {
        return '/';
    }
    $base = dirname(dirname($script));
    $base = str_replace('\\', '/', $base);
    if ($base === '/' || $base === '.' || $base === '') {
        return '/';
    }
    return rtrim($base, '/') . '/';
}

if (session_status() !== PHP_SESSION_ACTIVE) {
    ini_set('session.use_strict_mode', '1');
    session_name('STSESSID');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => app_base_path(),
        'secure' => (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off'),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}
