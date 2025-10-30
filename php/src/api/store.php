<?php
require_once __DIR__ . '/../lib/Bootstrap.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Response.php';

use Lib\Database;
use Lib\Response;

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];

if ($action === 'getDashboardStats' && $method === 'GET') {
    try {
        session_start();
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
