<?php
require_once __DIR__ . '/../lib/Bootstrap.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Session.php';

use Lib\Database;

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($action === 'topup' && $method === 'POST') {
    try {
        require_role('BUYER');

        $amount = (int) ($_POST['amount'] ?? 0);
        if ($amount <= 0) {
            header("Location: /pages/buyer/dashboard.php?error=Jumlah harus lebih dari 0");
            exit;
        }

        $uid = (int) ($_SESSION['user_id'] ?? 0);
        if ($uid <= 0) {
            header("Location: /pages/buyer/dashboard.php?error=Unauthorized");
            exit;
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('UPDATE users SET balance = balance + :amount, updated_at = CURRENT_TIMESTAMP WHERE user_id = :uid RETURNING balance');
        $stmt->execute(['amount' => $amount, 'uid' => $uid]);
        $newBalance = (int) $stmt->fetchColumn();

        $_SESSION['balance'] = $newBalance;

        header("Location: /pages/buyer/dashboard.php?success=1");
        exit;
    } catch (Throwable $e) {
        header("Location: /pages/buyer/dashboard.php?error=" . urlencode($e->getMessage()));
        exit;
    }
}

header("Location: /pages/buyer/dashboard.php?error=Not+Found");
exit;
