<?php
require_once __DIR__ . '/../lib/Bootstrap.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Response.php';

use Lib\Database;
use Lib\Response;

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];

if ($action === 'login' && $method === 'POST') {
    try {
        $input = json_decode(file_get_contents('php://input'), true) ?? [];
        $email = trim($input['email'] ?? '');
        $password = $input['password'] ?? '';

        if (!$email || !$password) {
            return Response::json(['error' => 'Email & password wajib diisi'], 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare("SELECT user_id, email, password, role, name FROM users WHERE email=? LIMIT 1");
        $stmt->execute([$email]);
        $user = $stmt->fetch();

        if ($user && $password === $user['password']) {
            $_SESSION['user_id'] = (int) $user['user_id'];
            $_SESSION['role'] = $user['role'];
            $_SESSION['user_name'] = $user['name'];
            $_SESSION['email'] = $user['email'];

            if ($user['role'] === 'BUYER') {
                $balanceStmt = $pdo->prepare("SELECT balance FROM users WHERE user_id = ?");
                $balanceStmt->execute([$user['user_id']]);
                $_SESSION['balance'] = (int) $balanceStmt->fetchColumn();
                $cartStmt = $pdo->prepare("SELECT COALESCE(SUM(quantity), 0) FROM cart_item WHERE buyer_id = ?");
                $cartStmt->execute([$user['user_id']]);
                $_SESSION['cart_count'] = (int) $cartStmt->fetchColumn();
            } else if ($user['role'] === 'SELLER') {
                $storeStmt = $pdo->prepare("SELECT store_name, balance FROM store WHERE user_id = ?");
                $storeStmt->execute([$user['user_id']]);
                $storeInfo = $storeStmt->fetch();
                if ($storeInfo) {
                    $_SESSION['store_name'] = $storeInfo['store_name'];
                    $_SESSION['balance'] = (int) $storeInfo['balance'];
                }
            }

            $userData = [
                'id' => $user['user_id'],
                'role' => $user['role'],
                'name' => $user['name'],
            ];
            $userJson = json_encode($userData);
            setcookie('user_info', $userJson, [
                'expires' => time() + (7 * 24 * 60 * 60),
                'path' => '/',
                'secure' => false,
                'httponly' => false,
                'samesite' => 'Lax'
            ]);
            return Response::json(['success' => true]);
        }

        return Response::json(['error' => 'Email atau password salah'], 401);
    } catch (Throwable $e) {
        if ($e->getCode() === 23505) {
            return Response::json(['error' => 'Email sudah terdaftar'], 409);
        }
        return Response::json(['error' => $e->getMessage()], 500);
    }
}

$role = $_GET['role'];

if ($action === 'register' && $method === 'POST' && ($role === 'buyer' || $role === 'seller')) {
    try {
        $role = $_GET['role'];
        if ($role === 'buyer') {
            $input = json_decode(file_get_contents('php://input'), true) ?? [];
            $email = trim($input['email'] ?? '');
            $password = $input['password'] ?? '';
            $role = $input['role'] ?? 'buyer';
            $full_name = $input['fullname'] ?? '';
            $address = $input['address'] ?? '';

            $pdo = Database::pdo();
            $stmt = $pdo->prepare("INSERT INTO users (email, password, role, name, address) VALUES (?, ?, ?, ?, ?)");
            $stmt->execute([$email, $password, $role, $full_name, $address]);


            return Response::json(['success' => true], 201);
        } else if ($role === 'seller') {
            $input = json_decode(file_get_contents('php://input'), true) ?? [];
            $email = trim($input['email'] ?? '');
            $password = $input['password'] ?? '';
            $role = $input['role'] ?? 'buyer';
            $full_name = $input['fullname'] ?? '';
            $address = $input['address'] ?? '';
            $store_name = $input['store_name'] ?? '';
            $store_description = $input['store_description'] ?? '';

            $pdo = Database::pdo();
            $stmt = $pdo->prepare("INSERT INTO users (email, password, role, name, address) VALUES (?, ?, ?, ?, ?)");
            $stmt->execute([$email, $password, $role, $full_name, $address]);
            $newUserId = $pdo->prepare("SELECT user_id from users WHERE email = ? LIMIT 1");
            $newUserId->execute([$email]);
            $newUserId = $newUserId->fetchColumn();

            $stmtstore = $pdo->prepare("INSERT INTO store (user_id, store_name, store_description) VALUES (?, ?, ?)");
            $stmtstore->execute([$newUserId, $store_name, $store_description]);
            return Response::json(['success' => true], 201);
        }


    } catch (Throwable $e) {
        Response::json(['error' => $e->getMessage()], 500);
    }
}

if ($action === 'logout' && $method === 'POST') {
    try {
        session_unset();
        session_destroy();

        setcookie('user_info', '', [
            'expires' => time() - 3600,
            'path' => '/',
            'secure' => false,
            'httponly' => false,
            'samesite' => 'Lax'
        ]);

        return Response::json(['success' => true]);
    } catch (Throwable $e) {
        return Response::json(['error' => $e->getMessage()], 500);
    }
}

Response::json(['error' => 'Not Found'], 404);
