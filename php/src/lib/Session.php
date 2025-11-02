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
        echo '<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
            . '<title>Unauthorized</title></head><body style="margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center;background:#fff">'
            . '<img src="/assets/unauthorized.svg" alt="Unauthorized" style="max-width:90vw;max-height:90vh;object-fit:contain"></body></html>';
        exit;
    }

    try {
        require_once __DIR__ . '/Database.php';
        $uid = (int) ($_SESSION['user_id'] ?? 0);
        $sessHash = (string) ($_SESSION['pw_hash'] ?? '');
        if ($uid > 0 && $sessHash !== '') {
            $pdo = \Lib\Database::pdo();
            $stmt = $pdo->prepare('SELECT password FROM users WHERE user_id = ?');
            $stmt->execute([$uid]);
            $dbHash = (string) ($stmt->fetchColumn() ?: '');
            if ($dbHash !== '' && !hash_equals(strtolower($dbHash), strtolower($sessHash))) {
                $_SESSION = [];
                if (ini_get('session.use_cookies')) {
                    $p = session_get_cookie_params();
                    setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'], $p['secure'], $p['httponly']);
                }
                session_destroy();
                http_response_code(401);
                echo '<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
                    . '<title>Unauthorized</title></head><body style="margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center;background:#fff">'
                    . '<img src="/assets/unauthorized.svg" alt="Unauthorized" style="max-width:90vw;max-height:90vh;object-fit:contain"></body></html>';
                exit;
            }
        }
    } catch (\Throwable $e) {
    }
}
function require_role(string $role): void
{
    require_login();
    if (strtoupper($_SESSION['role']) !== strtoupper($role)) {
        http_response_code(403);
        echo '<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
            . '<title>Unauthorized</title></head><body style="margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center;background:#fff">'
            . '<img src="/assets/unauthorized.svg" alt="Unauthorized" style="max-width:90vw;max-height:90vh;object-fit:contain"></body></html>';
        exit;
    }
}