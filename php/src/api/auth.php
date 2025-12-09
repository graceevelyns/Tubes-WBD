<?php
require_once __DIR__ . '/../lib/Bootstrap.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Session.php';

use Lib\Database;
use Lib\Response;

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];

if ($action === 'login' && $method === 'POST') {
    try {
        $email = trim($_POST['email'] ?? '');
        $passwordField = (string) ($_POST['password'] ?? '');

        if ($email === '' || $passwordField === '') {
            header('Location: /pages/auth/login.php?error=' . urlencode('Email & password wajib diisi'));
            exit;
        }
        $hashed = hash('sha256', $passwordField);

        $pdo = Database::pdo();
        $stmt = $pdo->prepare("SELECT user_id, email, password, role, name FROM users WHERE email=? and is_deleted = FALSE LIMIT 1");
        $stmt->execute([$email]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        if ($user) {
            $stored = (string) $user['password'];
            $isValid = false;

            if (strlen($stored) === 64 && ctype_xdigit($stored)) {
                $isValid = hash_equals(strtolower($stored), $hashed);
            }

            if ($isValid) {
                session_regenerate_id(true);
                $_SESSION['user_id'] = (int) $user['user_id'];
                $_SESSION['role'] = strtoupper((string) $user['role']);
                $_SESSION['user_name'] = (string) $user['name'];
                $_SESSION['email'] = (string) $user['email'];
                $_SESSION['pw_hash'] = (string) $user['password'];

                if ($_SESSION['role'] === 'BUYER') {
                    $balanceStmt = $pdo->prepare("SELECT balance FROM users WHERE user_id = ? and is_deleted = FALSE");
                    $balanceStmt->execute([$user['user_id']]);
                    $_SESSION['balance'] = (int) $balanceStmt->fetchColumn();
                    $cartStmt = $pdo->prepare("SELECT COUNT(*) FROM cart_item WHERE buyer_id = ? and is_deleted = FALSE");
                    $cartStmt->execute([$user['user_id']]);
                    $_SESSION['cart_count'] = (int) $cartStmt->fetchColumn();
                    header('Location: /pages/buyer/dashboard.php');
                    exit;
                } else if ($user['role'] === 'SELLER') {
                    $storeStmt = $pdo->prepare("SELECT store_id, store_name, balance FROM store WHERE user_id = ? and is_deleted = FALSE");
                    $storeStmt->execute([$user['user_id']]);
                    if ($storeInfo = $storeStmt->fetch(PDO::FETCH_ASSOC)) {
                        $_SESSION['store_id'] = (int) $storeInfo['store_id'];
                        $_SESSION['store_name'] = (string) $storeInfo['store_name'];
                        $_SESSION['balance'] = (int) $storeInfo['balance'];
                    }
                    header('Location: /pages/seller/dashboard.php');
                    exit;
                }
            }
        }

        header('Location: /pages/auth/login.php?error=' . urlencode('Email atau password salah'));
        exit;
    } catch (Throwable $e) {
        error_log('Auth login error: ' . $e->getMessage());
        header('Location: /pages/auth/login.php?error=' . urlencode('Terjadi kesalahan pada server'));
        exit;
    }
}

$roleParam = strtolower($_GET['role'] ?? '');
if ($action === 'register' && $method === 'POST' && in_array($roleParam, ['buyer', 'seller'], true)) {
    try {
        $input = $_POST;
        $email = trim($input['email'] ?? '');
        $passwordIn = (string) ($input['password'] ?? '');
        $full_name = (string) ($input['fullname'] ?? '');
        $address = (string) ($input['address'] ?? '');

        if ($email === '' || $passwordIn === '' || $full_name === '') {
            header('Location: /pages/auth/register.php?error=' . urlencode('Email, password, dan nama wajib diisi'));
            exit;
        }

        $pdo = Database::pdo();
        $pdo->beginTransaction();
        $dbRole = strtoupper($roleParam === 'seller' ? 'SELLER' : 'BUYER');

        $storedPass = hash('sha256', $passwordIn);

        $stmt = $pdo->prepare("INSERT INTO users (email, password, role, name, address) VALUES (?, ?, ?, ?, ?)");
        $stmt->execute([$email, $storedPass, $dbRole, $full_name, $address]);

        $userIdStmt = $pdo->prepare("SELECT user_id FROM users WHERE email = ? and is_deleted = FALSE LIMIT 1");
        $userIdStmt->execute([$email]);
        $newUserId = (int) $userIdStmt->fetchColumn();

        if ($dbRole === 'SELLER') {
            $store_name = trim((string) ($input['store_name'] ?? ''));
            $store_description = (string) ($input['store_description'] ?? '');

            $stmtstore = $pdo->prepare("INSERT INTO store (user_id, store_name, store_description) VALUES (?, ?, ?)");
            $stmtstore->execute([$newUserId, $store_name, $store_description]);

            $storeIdStmt = $pdo->prepare("SELECT store_id FROM store WHERE user_id = ? and is_deleted = FALSE LIMIT 1");
            $storeIdStmt->execute([$newUserId]);
            $storeId = (int) $storeIdStmt->fetchColumn();

            if (isset($_FILES['store_logo']) && $_FILES['store_logo']['error'] === UPLOAD_ERR_OK) {
                $file = $_FILES['store_logo'];
                $allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];

                if (!in_array($file['type'], $allowedTypes)) {
                    throw new Exception('Format file tidak didukung. Gunakan JPEG, PNG, GIF, atau WebP.');
                }

                if ($file['size'] > 2 * 1024 * 1024) {
                    throw new Exception('Ukuran file maksimal 2MB.');
                }

                $uploadDir = dirname(__DIR__) . '/public/uploads/logos/' . $storeId;
                if (!is_dir($uploadDir)) {
                    mkdir($uploadDir, 0755, true);
                }

                $extension = pathinfo($file['name'], PATHINFO_EXTENSION);
                $filename = 'logo_' . time() . '.' . $extension;
                $targetPath = $uploadDir . '/' . $filename;

                if (move_uploaded_file($file['tmp_name'], $targetPath)) {
                    $logoPath = '/uploads/logos/' . $storeId . '/' . $filename;
                    $updateLogoStmt = $pdo->prepare("UPDATE store SET store_logo_path = ? WHERE store_id = ?");
                    $updateLogoStmt->execute([$logoPath, $storeId]);
                }
            }
        }

        $stmt = $pdo->prepare("SELECT * FROM users WHERE user_id = ? and is_deleted = FALSE LIMIT 1");
        $stmt->execute([$newUserId]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        session_regenerate_id(true);
        $_SESSION['user_id'] = (int) $user['user_id'];
        $_SESSION['role'] = strtoupper((string) $user['role']);
        $_SESSION['user_name'] = (string) $user['name'];
        $_SESSION['email'] = (string) $user['email'];
        $_SESSION['pw_hash'] = (string) $user['password'];

        if ($_SESSION['role'] === 'BUYER') {
            $balanceStmt = $pdo->prepare("SELECT balance FROM users WHERE user_id = ? and is_deleted = FALSE");
            $balanceStmt->execute([$user['user_id']]);
            $_SESSION['balance'] = (int) $balanceStmt->fetchColumn();
            $cartStmt = $pdo->prepare("SELECT COUNT(*) FROM cart_item WHERE buyer_id = ? and is_deleted = FALSE");
            $cartStmt->execute([$user['user_id']]);
            $_SESSION['cart_count'] = (int) $cartStmt->fetchColumn();
        } else if ($user['role'] === 'SELLER') {
            $storeStmt = $pdo->prepare("SELECT store_id, store_name, balance FROM store WHERE user_id = ? and is_deleted = FALSE");
            $storeStmt->execute([$user['user_id']]);
            if ($storeInfo = $storeStmt->fetch(PDO::FETCH_ASSOC)) {
                $_SESSION['store_id'] = (int) $storeInfo['store_id'];
                $_SESSION['store_name'] = (string) $storeInfo['store_name'];
                $_SESSION['balance'] = (int) $storeInfo['balance'];
            }
        }

        $pdo->commit();

        if ($_SESSION['role'] === 'BUYER') {
            header('Location: /pages/buyer/dashboard.php');
        } else {
            header('Location: /pages/seller/dashboard.php');
        }
        exit;
    } catch (Throwable $e) {
        if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
            $pdo->rollBack();
        }

        $errorMsg = 'Terjadi kesalahan pada server';
        if ((string) $e->getCode() === '23505') {
            $errorMsg = 'Email sudah terdaftar';
        }

        error_log('Auth register error: ' . $e->getMessage());
        header('Location: /pages/auth/register.php?error=' . urlencode($errorMsg));
        exit;
    }
}

if ($action === 'logout' && $method === 'POST') {
    try {
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $p = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'], $p['secure'], $p['httponly']);
        }
        session_destroy();
        return Response::json(['success' => true]);
    } catch (Throwable $e) {
        error_log('Auth logout error: ' . $e->getMessage());
        return Response::json(['error' => 'Terjadi kesalahan pada server. Silakan coba lagi.'], 500);
    }
}

if ($action === 'session' && $method === 'GET') {
    header('Access-Control-Allow-Origin: http://localhost:5173');
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Methods: GET, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');

    if ($method === 'OPTIONS') {
        http_response_code(200);
        exit;
    }

    try {
        if (!is_logged_in()) {
            return Response::json(['authenticated' => false], 200);
        }

        $userData = [
            'authenticated' => true,
            'user' => [
                'id' => $_SESSION['user_id'],
                'email' => $_SESSION['email'],
                'name' => $_SESSION['user_name'],
                'role' => strtolower($_SESSION['role']),
                'balance' => $_SESSION['balance'] ?? 0
            ]
        ];

        if (isset($_SESSION['store_name'])) {
            $userData['user']['storeName'] = $_SESSION['store_name'];
        }

        if (isset($_SESSION['store_id'])) {
            $userData['user']['storeId'] = $_SESSION['store_id'];
        }

        return Response::json($userData);
    } catch (Throwable $e) {
        error_log('Auth session error: ' . $e->getMessage());
        return Response::json(['error' => 'Terjadi kesalahan pada server'], 500);
    }
}

Response::json(['error' => 'Not Found'], 404);
