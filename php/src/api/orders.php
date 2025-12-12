<?php
require_once __DIR__ . '/../lib/Bootstrap.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Session.php';
require_once __DIR__ . '/../lib/NotificationHelper.php';

use Lib\Database;
use Lib\Response;
use Lib\NotificationHelper;

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];

$user_id = $_SESSION['user_id'] ?? 1;

$pdo = Database::pdo();

function autoCompleteOrders($pdo) {
    try {
        $pdo->beginTransaction();

        $stmt = $pdo->prepare("
            SELECT o.order_id, o.store_id, o.total_price
            FROM \"order\" o
            WHERE o.status = 'on_delivery'
            AND o.delivery_time IS NOT NULL
            AND o.delivery_time <= NOW()
        ");
        $stmt->execute();
        $expiredOrders = $stmt->fetchAll(PDO::FETCH_ASSOC);

        foreach ($expiredOrders as $order) {
            $updateStmt = $pdo->prepare("
                UPDATE \"order\"
                SET status = 'received', received_at = NOW()
                WHERE order_id = ?
            ");
            $updateStmt->execute([$order['order_id']]);

            $balanceStmt = $pdo->prepare("
                UPDATE store
                SET balance = balance + ?
                WHERE store_id = ?
            ");
            $balanceStmt->execute([$order['total_price'], $order['store_id']]);
        }

        $pdo->commit();

        if (count($expiredOrders) > 0) {
            error_log("Auto-completed " . count($expiredOrders) . " orders");

            if (isset($_SESSION['role']) && $_SESSION['role'] === 'SELLER' && isset($_SESSION['user_id'])) {
                $stmt = $pdo->prepare("SELECT balance FROM store WHERE user_id = ?");
                $stmt->execute([$_SESSION['user_id']]);
                $balance = $stmt->fetchColumn();
                if ($balance !== false) {
                    $_SESSION['balance'] = (int) $balance;
                }
            }
        }
    } catch (Exception $e) {
        $pdo->rollBack();
        error_log("Error auto-completing orders: " . $e->getMessage());
    }
}

autoCompleteOrders($pdo);

try {
    if ($action === 'list' && $method === 'GET') {
        $view = $_GET['view'] ?? 'buyer';
        $page = isset($_GET['page']) ? max(1, intval($_GET['page'])) : 1;
        $limit = isset($_GET['limit']) ? max(1, intval($_GET['limit'])) : 10;
        $offset = ($page - 1) * $limit;
        $search = $_GET['search'] ?? '';

        if ($view === 'seller') {
            $user_id = $_SESSION['user_id'] ?? 1;
            $status = $_GET['status'] ?? '';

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

            if ($status && $status !== 'all') {
                $baseQuery .= " AND o.status = ?";
            }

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

            if ($status && $status !== 'all') {
                $countQuery .= " AND o.status = ?";
            }

            if ($search) {
                $countQuery .= " AND (o.order_id::text ILIKE ? OR u.name ILIKE ?)";
            }

            $countParams = [$store['store_id']];
            if ($status && $status !== 'all') {
                $countParams[] = $status;
            }
            if ($search) {
                $searchPattern = "%$search%";
                $countParams[] = $searchPattern;
                $countParams[] = $searchPattern;
            }

            $stmt = $pdo->prepare($countQuery);
            $stmt->execute($countParams);
            $totalRecords = $stmt->fetch(PDO::FETCH_ASSOC)['total'];

            $baseQuery .= " ORDER BY o.created_at DESC LIMIT ? OFFSET ?";
            $stmt = $pdo->prepare($baseQuery);

            $dataParams = [$store['store_id']];
            if ($status && $status !== 'all') {
                $dataParams[] = $status;
            }
            if ($search) {
                $searchPattern = "%$search%";
                $dataParams[] = $searchPattern;
                $dataParams[] = $searchPattern;
            }
            $dataParams[] = $limit;
            $dataParams[] = $offset;

            $stmt->execute($dataParams);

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

            $cursor = $_GET['cursor'] ?? null;
            $cursorLimit = isset($_GET['cursor_limit']) ? max(1, intval($_GET['cursor_limit'])) : null;

            if ($cursorLimit !== null) {
                $params = [$user_id];
                $cursorCondition = '';

                if ($cursor) {
                    $cursorParts = explode('_', $cursor);
                    if (count($cursorParts) === 2) {
                        $cursorTimestamp = $cursorParts[0];
                        $cursorOrderId = (int)$cursorParts[1];
                        $cursorCondition = " AND (o.created_at < ? OR (o.created_at = ? AND o.order_id < ?))";
                        $params[] = $cursorTimestamp;
                        $params[] = $cursorTimestamp;
                        $params[] = $cursorOrderId;
                    }
                }

                $query = "
                    SELECT
                        o.order_id,
                        o.product_id,
                        o.total_price,
                        o.shipping_address,
                        o.status,
                        o.created_at,
                        o.reject_reason,
                        p.product_name,
                        p.price as unit_price,
                        p.main_image_path AS image,
                        s.store_id,
                        s.store_name,
                        CASE WHEN pr.review_id IS NOT NULL THEN true ELSE false END as has_review
                    FROM \"order\" o
                    JOIN product p ON o.product_id = p.product_id
                    JOIN store s ON o.store_id = s.store_id
                    LEFT JOIN product_review pr ON o.order_id = pr.order_id AND pr.is_deleted = FALSE
                    WHERE o.buyer_id = ?
                    $cursorCondition
                    ORDER BY o.created_at DESC, o.order_id DESC
                    LIMIT ?
                ";

                $params[] = $cursorLimit + 1;
                $stmt = $pdo->prepare($query);
                $stmt->execute($params);
                $result = $stmt->fetchAll(PDO::FETCH_ASSOC);

                $hasMore = count($result) > $cursorLimit;
                if ($hasMore) {
                    array_pop($result);
                }

                $nextCursor = null;
                if ($hasMore && count($result) > 0) {
                    $lastItem = $result[count($result) - 1];
                    $nextCursor = $lastItem['created_at'] . '_' . $lastItem['order_id'];
                }

                error_log("Found " . count($result) . " orders for buyer " . $user_id . " (cursor-based)");

                return Response::json([
                    'success' => true,
                    'data' => $result,
                    'pagination' => [
                        'next_cursor' => $nextCursor,
                        'has_more' => $hasMore
                    ]
                ]);
            } else {
                $query = "
                    SELECT
                        o.order_id,
                        o.product_id,
                        o.total_price,
                        o.shipping_address,
                        o.status,
                        o.created_at,
                        o.reject_reason,
                        p.product_name,
                        p.price as unit_price,
                        p.main_image_path AS image,
                        s.store_id,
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

        $sellerStmt = $pdo->prepare("SELECT user_id FROM store WHERE store_id = ?");
        $sellerStmt->execute([$store_id]);
        $sellerUserId = $sellerStmt->fetchColumn();

        if ($sellerUserId) {
            NotificationHelper::sendOrderNotification(
                $sellerUserId,
                $newOrder['order_id'],
                "Pesanan baru menunggu konfirmasi Anda"
            );
        }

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

        if (!$order_id || !$status) {
            return Response::json(['success' => false, 'error' => 'order_id dan status wajib diisi'], 400);
        }

        $allowedStatus = ['waiting_approval', 'approved', 'rejected', 'on_delivery', 'received'];
        if (!in_array($status, $allowedStatus)) {
            return Response::json(['success' => false, 'error' => 'Status tidak valid'], 400);
        }

        $pdo->beginTransaction();
        try {
            // Get order details for notifications
            $orderStmt = $pdo->prepare("
                SELECT o.buyer_id, o.store_id, s.user_id as seller_user_id
                FROM \"order\" o
                JOIN store s ON o.store_id = s.store_id
                WHERE o.order_id = ?
            ");
            $orderStmt->execute([$order_id]);
            $orderDetails = $orderStmt->fetch(PDO::FETCH_ASSOC);

            $updateFields = ['status' => $status];
            if ($status === 'approved') {
                $updateFields['confirmed_at'] = date('Y-m-d H:i:s');
            } elseif ($status === 'received') {
                $updateFields['received_at'] = date('Y-m-d H:i:s');

                $stmt = $pdo->prepare("
                    SELECT o.store_id, o.total_price
                    FROM \"order\" o
                    WHERE o.order_id = ?
                ");
                $stmt->execute([$order_id]);
                $order = $stmt->fetch(PDO::FETCH_ASSOC);

                if ($order) {
                    $stmt = $pdo->prepare("
                        UPDATE store
                        SET balance = balance + ?
                        WHERE store_id = ?
                    ");
                    $stmt->execute([$order['total_price'], $order['store_id']]);
                }

            }

            $setClause = implode(', ', array_map(fn($k) => "$k = :$k", array_keys($updateFields)));

            $stmt = $pdo->prepare("UPDATE \"order\" SET $setClause WHERE order_id = :order_id");
            $stmt->execute(array_merge($updateFields, ['order_id' => $order_id]));

            // Send notifications based on status change
            if ($orderDetails) {
                if ($status === 'approved') {
                    // Notify buyer that order is approved
                    NotificationHelper::sendOrderNotification(
                        $orderDetails['buyer_id'],
                        $order_id,
                        "Pesanan Anda telah disetujui penjual"
                    );
                } elseif ($status === 'on_delivery') {
                    // Notify buyer that order is on delivery
                    NotificationHelper::sendOrderNotification(
                        $orderDetails['buyer_id'],
                        $order_id,
                        "Pesanan Anda sedang dalam pengiriman"
                    );
                } elseif ($status === 'received') {
                    // Notify seller that order is received/completed
                    NotificationHelper::sendOrderNotification(
                        $orderDetails['seller_user_id'],
                        $order_id,
                        "Pesanan telah diterima pembeli"
                    );
                } elseif ($status === 'rejected') {
                    // Notify buyer that order is rejected
                    NotificationHelper::sendOrderNotification(
                        $orderDetails['buyer_id'],
                        $order_id,
                        "Pesanan Anda ditolak penjual"
                    );
                }
            }

            $pdo->commit();

            if (isset($_SESSION['role']) && $_SESSION['role'] === 'SELLER') {
                $stmt = $pdo->prepare("SELECT balance FROM store WHERE user_id = ?");
                $stmt->execute([$_SESSION['user_id']]);
                $_SESSION['balance'] = (int) $stmt->fetchColumn();
            } elseif (isset($_SESSION['role']) && $_SESSION['role'] === 'BUYER') {
                $stmt = $pdo->prepare("SELECT balance FROM users WHERE user_id = ?");
                $stmt->execute([$_SESSION['user_id']]);
                $_SESSION['balance'] = (int) $stmt->fetchColumn();
            }

            return Response::json(['success' => true, 'message' => 'Status pesanan diperbarui']);
        } catch (Exception $e) {
            $pdo->rollBack();
            return Response::json(['success' => false, 'error' => $e->getMessage()], 500);
        }
    }

    if ($action === 'reject' && $method === 'PUT') {
        $input = json_decode(file_get_contents('php://input'), true);
        $order_id = $input['order_id'] ?? null;
        $reject_reason = $input['reject_reason'] ?? null;

        if (!$order_id || !$reject_reason) {
            return Response::json(['success' => false, 'error' => 'order_id dan reject_reason wajib diisi'], 400);
        }

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare("
                SELECT buyer_id, total_price, status, product_id
                FROM \"order\"
                WHERE order_id = ?
            ");
            $stmt->execute([$order_id]);
            $order = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$order) {
                throw new Exception('Order not found');
            }

            if ($order['status'] !== 'waiting_approval') {
                throw new Exception('Hanya order dengan status waiting_approval yang bisa ditolak');
            }

            $stmt = $pdo->prepare("SELECT price FROM product WHERE product_id = ?");
            $stmt->execute([$order['product_id']]);
            $unit_price = $stmt->fetchColumn();

            if ($unit_price > 0) {
                $quantity = (int) round($order['total_price'] / $unit_price);

                $stmt = $pdo->prepare("
                    UPDATE product
                    SET stock = stock + ?
                    WHERE product_id = ?
                ");
                $stmt->execute([$quantity, $order['product_id']]);
            }

            $stmt = $pdo->prepare("
                UPDATE users
                SET balance = balance + ?
                WHERE user_id = ?
            ");
            $stmt->execute([$order['total_price'], $order['buyer_id']]);

            if (isset($_SESSION['user_id']) && $_SESSION['user_id'] == $order['buyer_id']) {
                $_SESSION['balance'] = ($_SESSION['balance'] ?? 0) + $order['total_price'];
            }

            $stmt = $pdo->prepare("
                UPDATE \"order\"
                SET status = 'rejected', reject_reason = ?
                WHERE order_id = ?
            ");
            $stmt->execute([$reject_reason, $order_id]);

            NotificationHelper::sendOrderNotification(
                $order['buyer_id'],
                $order_id,
                "Pesanan Anda ditolak: " . $reject_reason
            );

            $pdo->commit();

            return Response::json(['success' => true, 'message' => 'Pesanan ditolak, balance buyer dikembalikan, dan stock produk dikembalikan']);
        } catch (Exception $e) {
            $pdo->rollBack();
            return Response::json(['success' => false, 'error' => $e->getMessage()], 500);
        }
    }

    if ($action === 'set_delivery' && $method === 'PUT') {
        $input = json_decode(file_get_contents('php://input'), true);
        $order_id = $input['order_id'] ?? null;
        $delivery_time = $input['delivery_time'] ?? null;

        if (!$order_id || !$delivery_time) {
            return Response::json(['success' => false, 'error' => 'order_id dan delivery_time wajib diisi'], 400);
        }

        $ts = strtotime($delivery_time);
        if ($ts === false || $ts < time()) {
            return Response::json(['success' => false, 'error' => 'Waktu pengiriman harus setelah waktu saat ini'], 400);
        }

        $stmt = $pdo->prepare("SELECT o.status, o.buyer_id FROM \"order\" o WHERE o.order_id = ?");
        $stmt->execute([$order_id]);
        $order = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$order) {
            return Response::json(['success' => false, 'error' => 'Order not found'], 404);
        }

        if ($order['status'] !== 'approved') {
            return Response::json(['success' => false, 'error' => 'Hanya order yang sudah approved yang bisa dikirim'], 400);
        }

        $stmt = $pdo->prepare("
            UPDATE \"order\"
            SET status = 'on_delivery', delivery_time = ?
            WHERE order_id = ?
        ");
        $stmt->execute([$delivery_time, $order_id]);

        // Send notification to buyer
        NotificationHelper::sendOrderNotification(
            $order['buyer_id'],
            $order_id,
            "Pesanan Anda sedang dalam pengiriman"
        );

        return Response::json(['success' => true, 'message' => 'Barang berhasil dikirim']);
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
