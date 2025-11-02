<?php
require_once __DIR__ . '/../lib/Bootstrap.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Session.php';

use Lib\Database;
use Lib\Response;

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];

// $user_id = $_SESSION['user_id'];
$user_id = 4;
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
        $input = json_decode(file_get_contents('php://input'), true);
        $product_id = $input['product_id'] ?? null;
        $quantity = $input['quantity'] ?? 1;

        if (!$product_id) {
            return Response::json(['error' => 'product_id is required'], 400);
        }

        $stmt = $pdo->prepare("SELECT stock FROM product WHERE product_id = ? and is_deleted = FALSE");
        $stmt->execute([$product_id]);
        $stock = $stmt->fetchColumn();
        if (!$stock) {
            return Response::json(['error' => 'Product not found'], 404);
        }
        if ($quantity > $stock) {
            return Response::json(['error' => 'Quantity exceeds stock'], 400);
        }

        $stmt = $pdo->prepare("
            INSERT INTO cart_item (buyer_id, product_id, quantity)
            VALUES (?, ?, ?)
            ON CONFLICT (buyer_id, product_id)
            DO UPDATE SET quantity = cart_item.quantity + EXCLUDED.quantity
        ");
        $stmt->execute([$user_id, $product_id, $quantity]);

        return Response::json(['success' => true, 'message' => 'Item added to cart']);
    }

    if ($action === 'updateQuantity' && $method === 'PUT') {
        $input = json_decode(file_get_contents('php://input'), true);
        $product_id = $input['product_id'] ?? null;
        $quantity = $input['quantity'] ?? null;

        if (!$product_id || !$quantity) {
            return Response::json(['error' => 'product_id and quantity required'], 400);
        }

        $stmt = $pdo->prepare("UPDATE cart_item SET quantity = ? WHERE buyer_id = ? AND product_id = ?");
        $stmt->execute([$quantity, $user_id, $product_id]);

        return Response::json(['success' => true, 'message' => 'Quantity updated']);
    }

    if ($action === 'removeItem' && $method === 'DELETE') {
        $input = json_decode(file_get_contents('php://input'), true);
        $product_id = $input['product_id'] ?? null;

        if (!$product_id) {
            return Response::json(['error' => 'product_id required'], 400);
        }

        $stmt = $pdo->prepare("UPDATE cart_item SET is_deleted = TRUE WHERE buyer_id = ? AND product_id = ?");
        $stmt->execute([$user_id, $product_id]);

        return Response::json(['success' => true, 'message' => 'Item removed']);
    }

    if ($action === 'checkout' && $method === 'POST') {
        $input = json_decode(file_get_contents('php://input'), true);
        // $shipping_address = $input['shipping_address'] ?? null;
        $shipping_address = 'ini dummy alamat';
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

        $pdo->beginTransaction();

        try {
            $processedItems = [];
            
            foreach ($cartItems as $item) {
                $product_id = $item['product_id'];
                $store_id = $item['store_id'];
                $quantity = $item['quantity'];
                $price = $item['price'];
                $stock = $item['stock'];
                $cart_item_id = $item['cart_item_id'];

                if ($stock < $quantity) {
                    throw new Exception("Stok tidak cukup untuk produk: {$item['product_name']}. Tersedia: {$stock}, Diminta: {$quantity}");
                }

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
