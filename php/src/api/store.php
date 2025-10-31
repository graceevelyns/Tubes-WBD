<?php
require_once __DIR__ . '/../lib/Bootstrap.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Response.php';

use Lib\Database;
use Lib\Response;

$action = $_GET['action'] ?? ($_POST['action'] ?? '');
$method = $_SERVER['REQUEST_METHOD'];

if ($action === 'getDashboardStats' && $method === 'GET') {
    try {
        $user_id = $_SESSION['user_id'] ?? 1;

        $pdo = Database::pdo();
        $stmt = $pdo->prepare("SELECT store_id FROM store WHERE user_id = ?");
        $stmt->execute([$user_id]);
        $store_id = $stmt->fetchColumn();

        if (!$store_id) {
            return Response::json(['error' => 'Store not found'], 404);
        }

        $totalProducts = $pdo->prepare("SELECT COUNT(*) FROM product WHERE store_id = ?");
        $totalProducts->execute([$store_id]);
        $total_products = (int) $totalProducts->fetchColumn();

        $pendingOrders = $pdo->prepare("SELECT COUNT(*) FROM \"order\" WHERE store_id = ? AND status = 'waiting_approval'");
        $pendingOrders->execute([$store_id]);
        $pending_orders = (int) $pendingOrders->fetchColumn();

        $lowStock = $pdo->prepare("SELECT COUNT(*) FROM product WHERE store_id = ? AND stock <= 10");
        $lowStock->execute([$store_id]);
        $low_stock = (int) $lowStock->fetchColumn();

        $totalRevenue = $pdo->prepare("SELECT COALESCE(SUM(total_price),0) FROM \"order\" WHERE store_id = ? AND status IN ('approved', 'on_delivery', 'received')");
        $totalRevenue->execute([$store_id]);
        $total_revenue = (int) $totalRevenue->fetchColumn();

        return Response::json([
            'success' => true,
            'stats' => [
                'total_products' => $total_products,
                'pending_orders' => $pending_orders,
                'low_stock' => $low_stock,
                'total_revenue' => $total_revenue
            ]
        ]);
    } catch (Throwable $e) {
        return Response::json(['error' => $e->getMessage()], 500);
    }
}

if ($action === 'updateStore' && $method === 'POST') {
    try {
        $user_id = $_SESSION['user_id'] ?? 1;
        $pdo = Database::pdo();

        $stmt = $pdo->prepare("SELECT store_id FROM store WHERE user_id = ?");
        $stmt->execute([$user_id]);
        $store_id = $stmt->fetchColumn();

        if (!$store_id) {
            return Response::json(['error' => 'Store not found'], 404);
        }

        $store_name = trim($_POST['store_name'] ?? '');
        $store_description = trim($_POST['store_description'] ?? '');
        $email = trim($_POST['email'] ?? '');
        $address = trim($_POST['address'] ?? '');

        $logo_path = null;
        if (!empty($_FILES['store_logo']['name'])) {
            $upload_dir = __DIR__ . "/../public/assets/profile/";
            if (!file_exists($upload_dir)) {
                mkdir($upload_dir, 0777, true);
            }

            $target_path = $upload_dir . $store_id . "_" . basename($_FILES['store_logo']['name']);

            if (!move_uploaded_file($_FILES['store_logo']['tmp_name'], $target_path)) {
                return Response::json(['error' => 'Gagal mengunggah file logo'], 500);
            }

            $logo_path = "/assets/profile/" . $store_id . "_" . basename($_FILES['store_logo']['name']) ;
        }

        $updateUser = $pdo->prepare("UPDATE users SET email = ?, address = ? WHERE user_id = ?");
        $updateUser->execute([$email, $address, $user_id]);

        if ($logo_path) {
            $updateStore = $pdo->prepare("UPDATE store SET store_name = ?, store_description = ?, store_logo_path = ? WHERE user_id = ?");
            $updateStore->execute([$store_name, $store_description, $logo_path, $user_id]);
        } else {
            $updateStore = $pdo->prepare("UPDATE store SET store_name = ?, store_description = ? WHERE user_id = ?");
            $updateStore->execute([$store_name, $store_description, $user_id]);
        }

        return Response::json([
            'success' => true,
            'message' => 'Informasi toko berhasil diperbarui',
            'logo_path' => $logo_path
        ]);
    } catch (Throwable $e) {
        return Response::json(['error' => $e->getMessage()], 500);
    }
}

return Response::json(['error' => 'Invalid request'], 400);
