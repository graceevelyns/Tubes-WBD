<?php
require_once __DIR__ . '/../lib/Bootstrap.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Session.php';
require_once __DIR__ . '/../lib/FeatureFlagHelper.php';

use Lib\Database;
use Lib\Response;
use Lib\FeatureFlagHelper;

require_role('BUYER');

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];

$user_id = $_SESSION['user_id'];
$pdo = Database::pdo();

try {
    if ($action === 'getCart' && $method === 'GET') {
        $query = "
            SELECT 
                c.cart_item_id,
                s.store_id,
                s.store_name,
                p.product_id,
                p.product_name,
                p.description,
                p.price,
                p.main_image_path AS image,
                c.quantity
            FROM cart_item c
            JOIN product p ON c.product_id = p.product_id
            JOIN store s ON p.store_id = s.store_id
            WHERE c.buyer_id = ? and c.is_deleted = FALSE
            ORDER BY s.store_id, p.product_id
        ";
        $stmt = $pdo->prepare($query);
        $stmt->execute([$user_id]);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $vendors = [];
        foreach ($rows as $row) {
            $storeId = $row['store_id'];
            if (!isset($vendors[$storeId])) {
                $vendors[$storeId] = [
                    'id' => $storeId,
                    'name' => $row['store_name'],
                    'items' => []
                ];
            }
            $vendors[$storeId]['items'][] = [
                'cart_item_id' => $row['cart_item_id'],
                'id' => $row['product_id'],
                'image' => $row['image'],
                'name' => $row['product_name'],
                'details' => $row['description'],
                'price' => (int) $row['price'],
                'quantity' => (int) $row['quantity'],
                'selected' => true
            ];
        }

        return Response::json([
            'success' => true,
            'cart' => array_values($vendors)
        ]);
    }

    if ($action === 'addToCart' && $method === 'POST') {
        // Check if checkout is enabled
        $featureAccess = FeatureFlagHelper::getFeatureAccess();
        $checkoutEnabled = $featureAccess['checkoutEnabled'] ?? true;
        
        if (!$checkoutEnabled) {
            $reason = $featureAccess['checkoutReason'] ?? 'Fitur checkout dinonaktifkan';
            return Response::json([
                'error' => $reason,
                'checkout_disabled' => true
            ], 403);
        }

        $input = json_decode(file_get_contents('php://input'), true);
        $product_id = $input['product_id'] ?? null;
        $quantity = (int)($input['quantity'] ?? 1);

        if (!$product_id) {
            return Response::json(['error' => 'product_id is required'], 400);
        }

        if ($quantity <= 0) {
            return Response::json(['error' => 'Quantity must be greater than 0'], 400);
        }

        $stmt = $pdo->prepare("SELECT stock FROM product WHERE product_id = ? and is_deleted = FALSE");
        $stmt->execute([$product_id]);
        $stock = $stmt->fetchColumn();

        if ($stock === false) {
            return Response::json(['error' => 'Product not found'], 404);
        }

        $stmt = $pdo->prepare("SELECT quantity, is_deleted FROM cart_item WHERE buyer_id = ? AND product_id = ?");
        $stmt->execute([$user_id, $product_id]);
        $existing = $stmt->fetch();

        if ($existing) {
            $newQuantity = $existing['is_deleted'] ? $quantity : ($existing['quantity'] + $quantity);

            if ($newQuantity > $stock) {
                return Response::json(['error' => 'Quantity exceeds available stock'], 400);
            }

            $stmt = $pdo->prepare("
                UPDATE cart_item
                SET quantity = ?, is_deleted = FALSE, updated_at = CURRENT_TIMESTAMP
                WHERE buyer_id = ? AND product_id = ?
            ");
            $stmt->execute([$newQuantity, $user_id, $product_id]);
        } else {
            if ($quantity > $stock) {
                return Response::json(['error' => 'Quantity exceeds available stock'], 400);
            }

            $stmt = $pdo->prepare("
                INSERT INTO cart_item (buyer_id, product_id, quantity)
                VALUES (?, ?, ?)
            ");
            $stmt->execute([$user_id, $product_id, $quantity]);
        }

        $countStmt = $pdo->prepare("SELECT COUNT(*) FROM cart_item WHERE buyer_id = ? AND is_deleted = FALSE");
        $countStmt->execute([$user_id]);
        $cart_count = (int) $countStmt->fetchColumn();

        return Response::json(['success' => true, 'message' => 'Item added to cart', 'cart_count' => $cart_count]);
    }

    if ($action === 'updateQuantity' && $method === 'PUT') {
        $input = json_decode(file_get_contents('php://input'), true);
        $product_id = $input['product_id'] ?? null;
        $quantity = (int)($input['quantity'] ?? 0);

        if (!$product_id || $quantity <= 0) {
            return Response::json(['error' => 'product_id and valid quantity required'], 400);
        }

        $stmt = $pdo->prepare("SELECT stock FROM product WHERE product_id = ? AND is_deleted = FALSE");
        $stmt->execute([$product_id]);
        $stock = $stmt->fetchColumn();

        if ($stock === false) {
            return Response::json(['error' => 'Product not found'], 404);
        }

        if ($quantity > $stock) {
            return Response::json(['error' => 'Quantity exceeds available stock'], 400);
        }

        $stmt = $pdo->prepare("
            UPDATE cart_item
            SET quantity = ?, updated_at = CURRENT_TIMESTAMP
            WHERE buyer_id = ? AND product_id = ? AND is_deleted = FALSE
        ");
        $stmt->execute([$quantity, $user_id, $product_id]);

        if ($stmt->rowCount() === 0) {
            return Response::json(['error' => 'Cart item not found'], 404);
        }

        return Response::json(['success' => true, 'message' => 'Quantity updated']);
    }

    if ($action === 'removeItem' && $method === 'DELETE') {
        $input = json_decode(file_get_contents('php://input'), true);
        $product_id = $input['product_id'] ?? null;

        if (!$product_id) {
            return Response::json(['error' => 'product_id required'], 400);
        }

        $stmt = $pdo->prepare("
            UPDATE cart_item
            SET is_deleted = TRUE, updated_at = CURRENT_TIMESTAMP
            WHERE buyer_id = ? AND product_id = ? AND is_deleted = FALSE
        ");
        $stmt->execute([$user_id, $product_id]);

        if ($stmt->rowCount() === 0) {
            return Response::json(['error' => 'Cart item not found'], 404);
        }

        return Response::json(['success' => true, 'message' => 'Item removed']);
    }

    if ($action === 'checkout' && $method === 'POST') {
        $input = json_decode(file_get_contents('php://input'), true);
        $shipping_address = $input['shipping_address'] ?? null;
        $selectedItems = $input['items'] ?? [];

        if (!$shipping_address || empty($shipping_address)) {
            return Response::json(['success' => false, 'error' => 'shipping_address is required'], 400);
        }

        if (empty($selectedItems)) {
            return Response::json(['success' => false, 'error' => 'No items selected for checkout'], 400);
        }

        $cartItemIds = array_column($selectedItems, 'cart_item_id');
        $placeholders = implode(',', array_fill(0, count($cartItemIds), '?'));

        $stmt = $pdo->prepare("
            SELECT 
                c.cart_item_id,
                c.product_id,
                c.quantity,
                p.store_id,
                p.price,
                p.stock,
                p.product_name
            FROM cart_item c
            JOIN product p ON c.product_id = p.product_id
            WHERE c.buyer_id = ? AND c.cart_item_id IN ($placeholders) and c.is_deleted = FALSE
        ");
        $stmt->execute(array_merge([$user_id], $cartItemIds));
        $cartItems = $stmt->fetchAll(PDO::FETCH_ASSOC);

        if (empty($cartItems)) {
            return Response::json(['success' => false, 'error' => 'No valid items found in cart'], 400);
        }

        $totalCost = 0;
        foreach ($cartItems as $item) {
            if ($item['stock'] < $item['quantity']) {
                return Response::json([
                    'success' => false,
                    'error' => "Stok tidak cukup untuk produk: {$item['product_name']}. Tersedia: {$item['stock']}, Diminta: {$item['quantity']}"
                ], 400);
            }
            $totalCost += $item['price'] * $item['quantity'];
        }

        $stmtBalance = $pdo->prepare("SELECT balance FROM users WHERE user_id = ?");
        $stmtBalance->execute([$user_id]);
        $buyerBalance = (int)$stmtBalance->fetchColumn();

        if ($buyerBalance < $totalCost) {
            return Response::json([
                'success' => false,
                'error' => "Saldo tidak mencukupi. Saldo Anda: Rp" . number_format($buyerBalance, 0, ',', '.') . ", Total: Rp" . number_format($totalCost, 0, ',', '.')
            ], 400);
        }

        $pdo->beginTransaction();

        try {
            $stmtDeduct = $pdo->prepare("UPDATE users SET balance = balance - ? WHERE user_id = ?");
            $stmtDeduct->execute([$totalCost, $user_id]);

            $processedItems = [];

            foreach ($cartItems as $item) {
                $product_id = $item['product_id'];
                $store_id = $item['store_id'];
                $quantity = $item['quantity'];
                $price = $item['price'];
                $stock = $item['stock'];
                $cart_item_id = $item['cart_item_id'];

                $total_price = $price * $quantity;

                $stmtUpdate = $pdo->prepare("UPDATE product SET stock = stock - ? WHERE product_id = ?");
                $stmtUpdate->execute([$quantity, $product_id]);

                $stmtInsert = $pdo->prepare("
                    INSERT INTO \"order\" (buyer_id, product_id, store_id, total_price, shipping_address, status)
                    VALUES (?, ?, ?, ?, ?, 'waiting_approval')
                    RETURNING order_id
                ");
                $stmtInsert->execute([$user_id, $product_id, $store_id, $total_price, $shipping_address]);
                $order_id = $stmtInsert->fetchColumn();

                $processedItems[] = [
                    'order_id' => $order_id,
                    'product_id' => $product_id,
                    'quantity' => $quantity,
                    'total_price' => $total_price
                ];

                $stmtDelete = $pdo->prepare("UPDATE cart_item SET is_deleted = TRUE WHERE cart_item_id = ?");
                $stmtDelete->execute([$cart_item_id]);
            }

            $_SESSION['balance'] = $buyerBalance - $totalCost;

            $pdo->commit();

            return Response::json([
                'success' => true, 
                'message' => 'Checkout berhasil',
                'orders' => $processedItems,
                'total_orders' => count($processedItems)
            ]);

        } catch (Exception $e) {
            $pdo->rollBack();
            return Response::json(['success' => false, 'error' => $e->getMessage()], 500);
        }
    }


    return Response::json(['error' => 'Invalid action or method'], 400);

} catch (Throwable $e) {
    return Response::json(['error' => $e->getMessage()], 500);
}
