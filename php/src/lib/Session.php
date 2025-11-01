<?php
declare(strict_types=1);

if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => isset($_SERVER['HTTPS']),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    ini_set('session.use_only_cookies', '1');
    ini_set('session.use_strict_mode', '1');
    session_start();
}

function is_logged_in(): bool
{
    return isset($_SESSION['user_id'], $_SESSION['role']);
}
function current_role(): ?string
{
    return $_SESSION['role'] ?? null;
}
function require_login(): void
{
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    header('Pragma: no-cache');
    header('Expires: 0');
    if (!is_logged_in()) {
        http_response_code(401);
        exit('Unauthorized');
    }
}
function require_role(string $role): void
{
    require_login();
    if (strtoupper($_SESSION['role']) !== strtoupper($role)) {
        http_response_code(403);
        exit('Forbidden');
    }
}