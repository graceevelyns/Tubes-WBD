<?php
require_once __DIR__ . '/../lib/Bootstrap.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Session.php';

use Lib\Database;
use Lib\Response;

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];

$user_id = $_SESSION['user_id'] ?? 1; 

$pdo = Database::pdo();

try {
    if ($action === 'list' && $method === 'GET') {
        $view = $_GET['view'] ?? 'buyer';
        $page = isset($_GET['page']) ? max(1, intval($_GET['page'])) : 1;
        $limit = isset($_GET['limit']) ? max(1, intval($_GET['limit'])) : 10;
        $offset = ($page - 1) * $limit;
        $search = $_GET['search'] ?? '';

        if ($view === 'seller') {
            $user_id = $_SESSION['user_id'] ?? 1; 

            $storeStmt = $pdo->prepare("SELECT store_id FROM store WHERE user_id = ?");
            $storeStmt->execute([$user_id]);
            $store = $storeStmt->fetch(PDO::FETCH_ASSOC);

            if (!$store) {
                return Response::json(['success' => false, 'error' => 'Store not found for this user'], 404);
            }

            $baseQuery = "
                SELECT 
                    o.order_id,
                    o.total_price,
                    o.shipping_address,
                    o.status,
                    o.created_at,
                    o.confirmed_at,
                    o.delivery_time,
                    o.received_at,
                    o.reject_reason,
                    p.product_name,
                    p.price as unit_price,
                    p.main_image_path AS image,
                    u.name as buyer_name
                FROM \"order\" o
                JOIN product p ON o.product_id = p.product_id
                JOIN store s ON o.store_id = s.store_id
                JOIN users u ON o.buyer_id = u.user_id
                WHERE o.store_id = ?
            ";

            if ($search) {
                $baseQuery .= " AND (o.order_id::text ILIKE ? OR u.name ILIKE ?)";
            }

            $countQuery = "
                SELECT COUNT(*) as total
                FROM \"order\" o
                JOIN product p ON o.product_id = p.product_id
                JOIN store s ON o.store_id = s.store_id
                JOIN users u ON o.buyer_id = u.user_id
                WHERE o.store_id = ?
            ";
            if ($search) {
                $countQuery .= " AND (o.order_id::text ILIKE ? OR u.name ILIKE ?)";
            }

            $stmt = $pdo->prepare($countQuery);
            if ($search) {
                $searchPattern = "%$search%";
                $stmt->execute([$store['store_id'], $searchPattern, $searchPattern]);
            } else {
                $stmt->execute([$store['store_id']]);
            }
            $totalRecords = $stmt->fetch(PDO::FETCH_ASSOC)['total'];
            error_log("Total records found: " . $totalRecords);

            $baseQuery .= " ORDER BY o.created_at DESC LIMIT ? OFFSET ?";
            $stmt = $pdo->prepare($baseQuery);
            
            if ($search) {
                $searchPattern = "%$search%";
                $stmt->execute([$store['store_id'], $searchPattern, $searchPattern, $limit, $offset]);
            } else {
                $stmt->execute([$store['store_id'], $limit, $offset]);
            }

            $orders = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            error_log("Seller orders query executed for store_id: " . $store['store_id']);
            error_log("Found " . count($orders) . " orders");

            return Response::json([
                'success' => true,
                'data' => $orders,
                'pagination' => [
                    'page' => $page,
                    'limit' => $limit,
                    'total' => $totalRecords,
                    'total_pages' => ceil($totalRecords / $limit)
                ]
            ]);

        } else {
            error_log("Fetching orders for buyer_id: " . $user_id);

            $query = "
                SELECT 
                    o.order_id,
                    o.product_id,
                    o.total_price,
                    o.shipping_address,
                    o.status,
                    o.created_at,
                    p.product_name,
                    p.main_image_path AS image,
                    s.store_name
                FROM \"order\" o
                JOIN product p ON o.product_id = p.product_id
                JOIN store s ON o.store_id = s.store_id
                WHERE o.buyer_id = ?
                ORDER BY o.created_at DESC
            ";
            
            $stmt = $pdo->prepare($query);
            $stmt->execute([$user_id]);

            $result = $stmt->fetchAll(PDO::FETCH_ASSOC);
            error_log("Found " . count($result) . " orders for buyer " . $user_id);
            
            return Response::json(['success' => true, 'data' => $result]);
        }
    }
    if ($action === 'detail' && $method === 'GET') {
        $id = $_GET['id'] ?? null;
        if (!$id) {
            return Response::json(['success' => false, 'error' => 'order_id tidak disertakan'], 400);
        }

        $stmt = $pdo->prepare("
            SELECT 
                o.order_id,
                o.product_id,
                o.total_price,
                o.shipping_address,
                o.status,
                o.created_at,
                o.confirmed_at,
                o.delivery_time,
                o.received_at,
                o.reject_reason,
                p.product_name,
                p.price as unit_price,
                p.main_image_path AS image,
                s.store_name
            FROM \"order\" o
            JOIN product p ON o.product_id = p.product_id
            JOIN store s ON o.store_id = s.store_id
            WHERE o.order_id = ? AND o.buyer_id = ?
        ");
        $stmt->execute([$id, $user_id]);
        $order = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$order) {
            return Response::json(['success' => false, 'error' => 'Pesanan tidak ditemukan'], 404);
        }

        return Response::json(['success' => true, 'data' => $order]);
    }

    if ($action === 'create' && $method === 'POST') {
        $input = json_decode(file_get_contents('php://input'), true);

        $buyer_id = $input['buyer_id'] ?? null;
        $store_id = $input['store_id'] ?? null;
        $product_id = $input['product_id'] ?? null;
        $total_price = $input['total_price'] ?? null;
        $shipping_address = $input['shipping_address'] ?? null;

        if (!$buyer_id || !$store_id || !$product_id || !$total_price || !$shipping_address) {
            return Response::json(['success' => false, 'error' => 'Semua field wajib diisi'], 400);
        }

        $stmt = $pdo->prepare("
            INSERT INTO \"order\" (buyer_id, store_id, product_id, total_price, shipping_address, status)
            VALUES (:buyer_id, :store_id, :product_id, :total_price, :shipping_address, 'waiting_approval')
            RETURNING order_id
        ");
        $stmt->execute([
            'buyer_id' => $buyer_id,
            'store_id' => $store_id,
            'product_id' => $product_id,
            'total_price' => $total_price,
            'shipping_address' => $shipping_address
        ]);

        $newOrder = $stmt->fetch(PDO::FETCH_ASSOC);
        return Response::json([
            'success' => true,
            'message' => 'Pesanan berhasil dibuat',
            'order_id' => $newOrder['order_id']
        ]);
    }

    if ($action === 'update_status' && $method === 'PUT') {
        $input = json_decode(file_get_contents('php://input'), true);
        $order_id = $input['order_id'] ?? null;
        $status = $input['status'] ?? null;
        $reject_reason = $input['reject_reason'] ?? null;

        if (!$order_id || !$status) {
            return Response::json(['success' => false, 'error' => 'order_id dan status wajib diisi'], 400);
        }

        $allowedStatus = ['waiting_approval', 'approved', 'rejected', 'on_delivery', 'received'];
        if (!in_array($status, $allowedStatus)) {
            return Response::json(['success' => false, 'error' => 'Status tidak valid'], 400);
        }

        $stmt = $pdo->prepare("
            UPDATE \"order\"
            SET status = :status,
                reject_reason = :reject_reason
            WHERE order_id = :order_id
        ");
        $stmt->execute([
            'status' => $status,
            'reject_reason' => $reject_reason,
            'order_id' => $order_id
        ]);

        return Response::json(['success' => true, 'message' => 'Status pesanan diperbarui']);
    }

    if ($action === 'cancel' && $method === 'POST') {
        $input = json_decode(file_get_contents('php://input'), true);
        $order_id = $input['order_id'] ?? null;

        if (!$order_id) {
            return Response::json(['success' => false, 'error' => 'order_id wajib diisi'], 400);
        }

        $stmt = $pdo->prepare("
            SELECT status 
            FROM \"order\" 
            WHERE order_id = ? AND buyer_id = ?
        ");
        $stmt->execute([$order_id, $user_id]);
        $order = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$order) {
            return Response::json(['success' => false, 'error' => 'Pesanan tidak ditemukan'], 404);
        }

        if ($order['status'] !== 'waiting_approval') {
            return Response::json([
                'success' => false, 
                'error' => 'Pesanan tidak dapat dibatalkan karena status sudah ' . $order['status']
            ], 400);
        }

        $stmt = $pdo->prepare("DELETE FROM \"order\" WHERE order_id = ? AND buyer_id = ?");
        $stmt->execute([$order_id, $user_id]);

        if ($stmt->rowCount() > 0) {
            return Response::json([
                'success' => true, 
                'message' => 'Pesanan berhasil dibatalkan'
            ]);
        } else {
            return Response::json([
                'success' => false, 
                'error' => 'Gagal membatalkan pesanan'
            ], 500);
        }
    }
    return Response::json(['success' => false, 'error' => 'Invalid action or method'], 400);

} catch (Throwable $e) {
    return Response::json(['success' => false, 'error' => $e->getMessage()], 500);
}
