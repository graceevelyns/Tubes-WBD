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
        $redirect = $_POST['redirect'] ?? '/pages/buyer/dashboard.php';

        if ($amount <= 0) {
            header("Location: $redirect?error=Jumlah harus lebih dari 0");
            exit;
        }

        $uid = (int) ($_SESSION['user_id'] ?? 0);
        if ($uid <= 0) {
            header("Location: $redirect?error=Unauthorized");
            exit;
        }

        $pdo = Database::pdo();

        $INT_MAX_DB = 2147483647;

        $curStmt = $pdo->prepare('SELECT balance FROM users WHERE user_id = :uid AND is_deleted = FALSE');
        $curStmt->execute(['uid' => $uid]);
        $currentBalance = (int) $curStmt->fetchColumn();

        $maxTopUp = $INT_MAX_DB - $currentBalance;
        if ($amount > $maxTopUp) {
            $msg = 'Jumlah melebihi batas maksimum. Maksimum top up: Rp ' . number_format($maxTopUp, 0, ',', '.');
            header("Location: $redirect?error=" . urlencode($msg));
            exit;
        }

        $stmt = $pdo->prepare('UPDATE users SET balance = balance + :amount, updated_at = CURRENT_TIMESTAMP WHERE user_id = :uid RETURNING balance');
        $stmt->execute(['amount' => $amount, 'uid' => $uid]);
        $newBalance = (int) $stmt->fetchColumn();

        $_SESSION['balance'] = $newBalance;

        header("Location: $redirect?success=1");
        exit;
    } catch (Throwable $e) {
        $redirect = $_POST['redirect'] ?? '/pages/buyer/dashboard.php';
        header("Location: $redirect?error=" . urlencode($e->getMessage()));
        exit;
    }
}

header("Location: /pages/buyer/dashboard.php?error=Not+Found");
exit;
