<?php
session_start();
require_once __DIR__ . '/../lib/Bootstrap.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Session.php';

use Lib\Database;
use Lib\Response;

$action = $_GET['action'] ?? ($_POST['action'] ?? '');
$method = $_SERVER['REQUEST_METHOD'];

require_role('SELLER');

if ($action === 'getDashboardStats' && $method === 'GET') {
    try {
        $user_id = (int) ($_SESSION['user_id'] ?? 0);

        $pdo = Database::pdo();
        $stmt = $pdo->prepare("SELECT store_id FROM store WHERE user_id = ? AND is_deleted = FALSE");
        $stmt->execute([$user_id]);
        $store_id = $stmt->fetchColumn();

        if (!$store_id) {
            return Response::json(['error' => 'Store not found'], 404);
        }


        $totalProducts = $pdo->prepare("SELECT COUNT(*) FROM product WHERE store_id = ? AND is_deleted = FALSE");
        $totalProducts->execute([$store_id]);
        $total_products = (int) $totalProducts->fetchColumn();

        $pendingOrders = $pdo->prepare("SELECT COUNT(*) FROM \"order\" WHERE store_id = ? AND status = 'waiting_approval' AND is_deleted = FALSE");
        $pendingOrders->execute([$store_id]);
        $pending_orders = (int) $pendingOrders->fetchColumn();

        $lowStock = $pdo->prepare("SELECT COUNT(*) FROM product WHERE store_id = ? AND stock < 10 AND is_deleted = FALSE");
        $lowStock->execute([$store_id]);
        $low_stock = (int) $lowStock->fetchColumn();

        $totalRevenue = $pdo->prepare("SELECT COALESCE(SUM(total_price),0) FROM \"order\" WHERE store_id = ? AND status IN ('approved', 'on_delivery', 'received') AND is_deleted = FALSE");
        $totalRevenue->execute([$store_id]);
        $total_revenue = (int) $totalRevenue->fetchColumn();

        $balance = $pdo->prepare("SELECT balance FROM store WHERE user_id = ?");
        $balance->execute([$user_id]);
        $_SESSION['balance'] = $balance->fetchColumn();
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
        $user_id = (int) ($_SESSION['user_id'] ?? 0);
        $pdo = Database::pdo();

        $stmt = $pdo->prepare("SELECT store_id FROM store WHERE user_id = ? AND is_deleted = FALSE");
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
            $upload_dir = __DIR__ . "/../public/uploads/logos/";
            if (!file_exists($upload_dir)) {
                mkdir($upload_dir, 0777, true);
            }

            $target_path = $upload_dir . $store_id . "_" . basename($_FILES['store_logo']['name']);

            if (!move_uploaded_file($_FILES['store_logo']['tmp_name'], $target_path)) {
                return Response::json(['error' => 'Gagal mengunggah file logo'], 500);
            }

            $logo_path = "/uploads/logos/" . $store_id . "_" . basename($_FILES['store_logo']['name']);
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

        $chat_enabled = isset($_POST['chat_enabled']) && $_POST['chat_enabled'] === '1' ? 1 : 0;
        $auction_enabled = isset($_POST['auction_enabled']) && $_POST['auction_enabled'] === '1' ? 1 : 0;
        $order_enabled = isset($_POST['order_enabled']) && $_POST['order_enabled'] === '1' ? 1 : 0;

        $checkPrefStmt = $pdo->prepare('SELECT user_id FROM push_preferences WHERE user_id = ?');
        $checkPrefStmt->execute([$user_id]);
        $prefExists = $checkPrefStmt->fetch();

        if ($prefExists) {
            $updatePrefStmt = $pdo->prepare('UPDATE push_preferences SET chat_enabled = ?, auction_enabled = ?, order_enabled = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?');
            $updatePrefStmt->execute([$chat_enabled, $auction_enabled, $order_enabled, $user_id]);
        } else {
            $insertPrefStmt = $pdo->prepare('INSERT INTO push_preferences (user_id, chat_enabled, auction_enabled, order_enabled) VALUES (?, ?, ?, ?)');
            $insertPrefStmt->execute([$user_id, $chat_enabled, $auction_enabled, $order_enabled]);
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

if ($action === 'getSellerProducts' && $method === 'GET') {
    try {
        $user_id = (int) ($_SESSION['user_id'] ?? 0);
        
        $pdo = Database::pdo();
        $storeStmt = $pdo->prepare("SELECT store_id FROM store WHERE user_id = ? AND is_deleted = FALSE");
        $storeStmt->execute([$user_id]);
        $store_id = $storeStmt->fetchColumn();
        
        if (!$store_id) {
            return Response::json(['error' => 'Store not found'], 404);
        }
        
        $page = max(1, (int) ($_GET['page'] ?? 1));
        $limit = max(1, min(100, (int) ($_GET['limit'] ?? 10)));
        $search = trim($_GET['search'] ?? '');
        $category_id = trim($_GET['category_id'] ?? '');
        $stock_status = trim($_GET['stock_status'] ?? '');
        $sort = $_GET['sort'] ?? 'newest';
        
        $where = ["p.store_id = ?"];
        $params = [$store_id];
        
        if (!empty($search)) {
            $where[] = "p.product_name ILIKE ?";
            $params[] = "%$search%";
        }
        
        if (!empty($category_id)) {
            $where[] = "ca.category_id = ?";
            $params[] = $category_id;
        }
        
        if (!empty($stock_status)) {
            switch ($stock_status) {
                case 'tersedia':
                    $where[] = "p.stock > 10";
                    break;
                case 'menipis':
                    $where[] = "p.stock > 0 AND p.stock < 10";
                    break;
                case 'habis':
                    $where[] = "p.stock = 0";
                    break;
            }
        }
        
        $whereClause = implode(' AND ', $where);
        
        $countStmt = $pdo->prepare("
            SELECT COUNT(DISTINCT p.product_id)
            FROM product p
            LEFT JOIN category_item ca ON p.product_id = ca.product_id
            WHERE $whereClause AND p.is_deleted = FALSE
        ");
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();
        
        $orderBy = match($sort) {
            'oldest' => 'p.created_at ASC',
            'name_asc' => 'p.product_name ASC',
            'name_desc' => 'p.product_name DESC',
            'price_asc' => 'p.price ASC',
            'price_desc' => 'p.price DESC',
            'stock_asc' => 'p.stock ASC',
            'stock_desc' => 'p.stock DESC',
            default => 'p.created_at DESC',
        };
        
        $offset = ($page - 1) * $limit;
        $params[] = $limit;
        $params[] = $offset;
        
        $productsStmt = $pdo->prepare("
            SELECT 
                p.product_id,
                p.product_name,
                p.price,
                p.stock,
                p.main_image_path,
                c.name as category_name,
                CASE 
                    WHEN a.auction_id IS NOT NULL AND a.end_time > NOW() THEN TRUE
                    ELSE FALSE
                END as is_in_auction,
                a.auction_id
            FROM product p
            LEFT JOIN category_item ca ON p.product_id = ca.product_id
            LEFT JOIN category c ON ca.category_id = c.category_id
            LEFT JOIN auctions a ON p.product_id = a.product_id AND a.end_time > NOW()
            WHERE $whereClause AND p.is_deleted = FALSE
            ORDER BY $orderBy
            LIMIT ? OFFSET ?
        ");
        $productsStmt->execute($params);
        $rows = $productsStmt->fetchAll(PDO::FETCH_ASSOC);

        $products = array_map(function ($p) {
            $p['product_name'] = htmlspecialchars((string)($p['product_name'] ?? ''), ENT_QUOTES, 'UTF-8');
            $p['category_name'] = htmlspecialchars((string)($p['category_name'] ?? ''), ENT_QUOTES, 'UTF-8');
            $p['main_image_path'] = htmlspecialchars((string)($p['main_image_path'] ?? ''), ENT_QUOTES, 'UTF-8');
            return $p;
        }, $rows ?: []);
        
        $total_pages = max(1, (int) ceil($total / $limit));
        
        return Response::json([
            'success' => true,
            'products' => $products,
            'page' => $page,
            'limit' => $limit,
            'total' => $total,
            'total_pages' => $total_pages
        ]);
        
    } catch (Throwable $e) {
        return Response::json(['error' => $e->getMessage()], 500);
    }
}

if ($action === 'deleteProduct' && $method === 'DELETE') {
    try {
        $user_id = (int) ($_SESSION['user_id'] ?? 0);
        $product_id = $_GET['product_id'] ?? null;
        
        if (!$product_id) {
            return Response::json(['error' => 'Product ID required'], 400);
        }
        
        $pdo = Database::pdo();
        
        // Check if product is in active auction
        $auctionCheckStmt = $pdo->prepare("
            SELECT auction_id FROM auctions 
            WHERE product_id = ? AND end_time > NOW()
        ");
        $auctionCheckStmt->execute([$product_id]);
        
        if ($auctionCheckStmt->fetchColumn()) {
            return Response::json(['error' => 'Tidak dapat menghapus produk yang sedang dalam lelang'], 403);
        }
        
        $checkStmt = $pdo->prepare("
            SELECT p.product_id 
            FROM product p
            JOIN store s ON p.store_id = s.store_id
            WHERE p.product_id = ? AND s.user_id = ?
            AND p.is_deleted = FALSE AND s.is_deleted = FALSE
        ");
        $checkStmt->execute([$product_id, $user_id]);
        
        if (!$checkStmt->fetchColumn()) {
            return Response::json(['error' => 'Product not found or unauthorized'], 403);
        }
        
        $pdo->prepare("UPDATE cart_item SET is_deleted = TRUE WHERE product_id = ?")->execute([$product_id]);
        $pdo->prepare("UPDATE category_item SET is_deleted = TRUE WHERE product_id = ?")->execute([$product_id]);
        $deleteStmt = $pdo->prepare("UPDATE product SET is_deleted = TRUE WHERE product_id = ?");
        $deleteStmt->execute([$product_id]);
        
        return Response::json([
            'success' => true,
            'message' => 'Product deleted successfully'
        ]);
        
    } catch (Throwable $e) {
        return Response::json(['error' => $e->getMessage()], 500);
    }
}

return Response::json(['error' => 'Invalid request'], 400);

