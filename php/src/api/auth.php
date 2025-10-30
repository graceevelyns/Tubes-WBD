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
            $userData = [
                'id' => $user['user_id'],
                'role' => $user['role'],
                'name' => $user['name'],
            ];
            $userJson = json_encode($userData);
            $_SESSION['user_name'] = $userData['name'];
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

Response::json(['error' => 'Not Found'], 404);
