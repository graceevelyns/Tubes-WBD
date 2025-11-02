<?php
require_once __DIR__ . '/../lib/Bootstrap.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Session.php';

use Lib\Database;
use Lib\Response;

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($action === 'topup' && $method === 'POST') {
    try {
        require_role('BUYER');

        $input = json_decode(file_get_contents('php://input'), true) ?? [];
        $amount = (int) ($input['amount'] ?? 0);
        if ($amount <= 0) {
            return Response::json(['success' => false, 'message' => 'Jumlah harus lebih dari 0'], 422);
        }

        $uid = (int) ($_SESSION['user_id'] ?? 0);
        if ($uid <= 0) {
            return Response::json(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('UPDATE users SET balance = balance + :amount, updated_at = CURRENT_TIMESTAMP WHERE user_id = :uid RETURNING balance');
        $stmt->execute(['amount' => $amount, 'uid' => $uid]);
        $newBalance = (int) $stmt->fetchColumn();

        $_SESSION['balance'] = $newBalance;

        return Response::json(['success' => true, 'balance' => $newBalance]);
    } catch (Throwable $e) {
        return Response::json(['success' => false, 'message' => $e->getMessage()], 500);
    }
}

Response::json(['error' => 'Not Found'], 404);