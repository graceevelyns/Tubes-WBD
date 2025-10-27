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
        $stmt = $pdo->prepare("SELECT user_id, email, password, role FROM users WHERE email=? LIMIT 1");
        $stmt->execute([$email]);
        $user = $stmt->fetch();

        if ($user && $password === $user['password']) {
            $userData = [
                'id' => $user['user_id'],
                'role' => $user['role']
            ];
            $userJson = json_encode($userData);
            $_SESSION['user'] = $userData;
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
        Response::json(['error' => $e->getMessage()], 500);
    }
}

if ($action === 'register' && $method === 'POST') {
    try {
        $input = json_decode(file_get_contents('php://input'), true) ?? [];
        $email = trim($input['email'] ?? '');
        $password = $input['password'] ?? '';
        $role = $input['role'] ?? 'buyer';
        $full_name = $input['fullname'] ?? '';
        $address = $input['address'] ?? '';

        $pdo = Database::pdo();
        $stmt = $pdo->prepare("INSERT INTO users (email, password, role, name, address) VALUES (?, ?, ?, ?, ?)");
        $stmt->execute([$email, $password, $role, $full_name, $address]);

        return Response::json(['success' => 'User registration successful'], 201);

    } catch (Throwable $e) {
        Response::json(['error' => $e->getMessage()], 500);
    }
}

Response::json(['error' => 'Not Found'], 404);
