<?php
require_once __DIR__ . '/../lib/Bootstrap.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Session.php';

use Lib\Database;
use Lib\Response;

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];

$user_id = $_SESSION['user_id'] ?? null;

$pdo = Database::pdo();

try {
    if ($action === 'create' && $method === 'POST') {
        if (!$user_id) {
            return Response::json(['success' => false, 'error' => 'Unauthorized'], 401);
        }

        $order_id = $_POST['order_id'] ?? null;
        $rating = $_POST['rating'] ?? null;
        $review_text = trim($_POST['review_text'] ?? '');

        if (!$order_id || !$rating) {
            return Response::json(['success' => false, 'error' => 'order_id dan rating wajib diisi'], 400);
        }

        $rating = (int) $rating;
        if ($rating < 1 || $rating > 5) {
            return Response::json(['success' => false, 'error' => 'Rating harus antara 1-5'], 400);
        }

        if (strlen($review_text) > 500) {
            return Response::json(['success' => false, 'error' => 'Review text maksimal 500 karakter'], 400);
        }

        $stmt = $pdo->prepare("
            SELECT o.order_id, o.product_id, o.buyer_id, o.status
            FROM \"order\" o
            WHERE o.order_id = ?
        ");
        $stmt->execute([$order_id]);
        $order = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$order) {
            return Response::json(['success' => false, 'error' => 'Order tidak ditemukan'], 404);
        }

        if ($order['buyer_id'] != $user_id) {
            return Response::json(['success' => false, 'error' => 'Anda tidak memiliki akses untuk review order ini'], 403);
        }

        if ($order['status'] !== 'received') {
            return Response::json(['success' => false, 'error' => 'Review hanya bisa diberikan setelah order diterima'], 400);
        }

        $checkStmt = $pdo->prepare("SELECT review_id FROM product_review WHERE order_id = ? AND is_deleted = FALSE");
        $checkStmt->execute([$order_id]);
        if ($checkStmt->fetch()) {
            return Response::json(['success' => false, 'error' => 'Order ini sudah direview'], 400);
        }

        $pdo->beginTransaction();
        try {
            $insertStmt = $pdo->prepare("
                INSERT INTO product_review (order_id, product_id, buyer_id, rating, review_text)
                VALUES (?, ?, ?, ?, ?)
                RETURNING review_id
            ");
            $insertStmt->execute([
                $order_id,
                $order['product_id'],
                $user_id,
                $rating,
                $review_text ?: null
            ]);
            $review = $insertStmt->fetch(PDO::FETCH_ASSOC);
            $review_id = $review['review_id'];

            if (isset($_FILES['images']) && is_array($_FILES['images']['tmp_name'])) {
                $images = $_FILES['images'];
                $imageCount = count($images['tmp_name']);

                if ($imageCount > 3) {
                    throw new Exception('Maksimal 3 gambar review');
                }

                $upload_dir = __DIR__ . '/../public/uploads/reviews';
                if (!is_dir($upload_dir)) {
                    mkdir($upload_dir, 0755, true);
                }

                for ($i = 0; $i < $imageCount; $i++) {
                    if ($images['error'][$i] !== UPLOAD_ERR_OK) {
                        continue;
                    }

                    if ($images['size'][$i] > 2 * 1024 * 1024) {
                        throw new Exception('Ukuran file maksimal 2MB per gambar');
                    }

                    $mime = null;
                    if (class_exists('finfo')) {
                        $fi = new finfo(FILEINFO_MIME_TYPE);
                        $mime = $fi->file($images['tmp_name'][$i]);
                    } elseif (function_exists('mime_content_type')) {
                        $mime = mime_content_type($images['tmp_name'][$i]);
                    }

                    $ext = match ($mime) {
                        'image/jpeg' => 'jpg',
                        'image/png' => 'png',
                        'image/webp' => 'webp',
                        default => null,
                    };

                    if (!$ext) {
                        throw new Exception('Format file tidak didukung. Gunakan jpg, jpeg, png, atau webp.');
                    }

                    $filename = 'review_' . $review_id . '_' . $i . '_' . time() . '.' . $ext;
                    $upload_path = $upload_dir . '/' . $filename;

                    if (!move_uploaded_file($images['tmp_name'][$i], $upload_path)) {
                        throw new Exception('Gagal mengunggah file');
                    }

                    $image_path = '/uploads/reviews/' . $filename;

                    $imgStmt = $pdo->prepare("
                        INSERT INTO review_image (review_id, image_path)
                        VALUES (?, ?)
                    ");
                    $imgStmt->execute([$review_id, $image_path]);
                }
            }

            $pdo->commit();

            return Response::json([
                'success' => true,
                'message' => 'Review berhasil dibuat',
                'review_id' => $review_id
            ]);
        } catch (Exception $e) {
            $pdo->rollBack();
            return Response::json(['success' => false, 'error' => $e->getMessage()], 500);
        }
    }

    if ($action === 'list' && $method === 'GET') {
        $product_id = $_GET['product_id'] ?? null;

        if (!$product_id) {
            return Response::json(['success' => false, 'error' => 'product_id wajib diisi'], 400);
        }

        $page = isset($_GET['page']) ? max(1, intval($_GET['page'])) : 1;
        $limit = isset($_GET['limit']) ? max(1, intval($_GET['limit'])) : 10;
        $offset = ($page - 1) * $limit;

        $countStmt = $pdo->prepare("
            SELECT COUNT(*) as total
            FROM product_review
            WHERE product_id = ? AND is_deleted = FALSE AND is_hidden = FALSE
        ");
        $countStmt->execute([$product_id]);
        $totalRecords = $countStmt->fetch(PDO::FETCH_ASSOC)['total'];

        $stmt = $pdo->prepare("
            SELECT
                pr.review_id,
                pr.rating,
                pr.review_text,
                pr.created_at,
                u.name as buyer_name,
                (
                    SELECT json_agg(ri.image_path)
                    FROM review_image ri
                    WHERE ri.review_id = pr.review_id AND ri.is_deleted = FALSE
                ) as images,
                (
                    SELECT json_build_object(
                        'reply_id', rr.reply_id,
                        'reply_text', rr.reply_text,
                        'created_at', rr.created_at,
                        'seller_name', us.name
                    )
                    FROM review_reply rr
                    JOIN users us ON us.user_id = rr.seller_id
                    WHERE rr.review_id = pr.review_id AND rr.is_deleted = FALSE
                    LIMIT 1
                ) as reply
            FROM product_review pr
            JOIN users u ON u.user_id = pr.buyer_id
            WHERE pr.product_id = ? AND pr.is_deleted = FALSE AND pr.is_hidden = FALSE
            ORDER BY pr.created_at DESC
            LIMIT ? OFFSET ?
        ");
        $stmt->execute([$product_id, $limit, $offset]);
        $reviews = $stmt->fetchAll(PDO::FETCH_ASSOC);

        foreach ($reviews as &$review) {
            if ($review['images']) {
                $review['images'] = json_decode($review['images'], true);
            } else {
                $review['images'] = [];
            }

            if ($review['reply']) {
                $review['reply'] = json_decode($review['reply'], true);
            }
        }

        return Response::json([
            'success' => true,
            'data' => $reviews,
            'pagination' => [
                'page' => $page,
                'limit' => $limit,
                'total' => $totalRecords,
                'total_pages' => ceil($totalRecords / $limit)
            ]
        ]);
    }

    if ($action === 'stats' && $method === 'GET') {
        $product_id = $_GET['product_id'] ?? null;

        if (!$product_id) {
            return Response::json(['success' => false, 'error' => 'product_id wajib diisi'], 400);
        }

        $stmt = $pdo->prepare("
            SELECT
                COALESCE(AVG(rating), 0) as average_rating,
                COUNT(*) as review_count
            FROM product_review
            WHERE product_id = ? AND is_deleted = FALSE AND is_hidden = FALSE
        ");
        $stmt->execute([$product_id]);
        $stats = $stmt->fetch(PDO::FETCH_ASSOC);

        return Response::json([
            'success' => true,
            'data' => [
                'average_rating' => round($stats['average_rating'], 1),
                'review_count' => (int) $stats['review_count']
            ]
        ]);
    }

    if ($action === 'reply' && $method === 'POST') {
        if (!$user_id) {
            return Response::json(['success' => false, 'error' => 'Unauthorized'], 401);
        }

        $input = json_decode(file_get_contents('php://input'), true);
        $review_id = $input['review_id'] ?? null;
        $reply_text = trim($input['reply_text'] ?? '');

        if (!$review_id || !$reply_text) {
            return Response::json(['success' => false, 'error' => 'review_id dan reply_text wajib diisi'], 400);
        }

        $stmt = $pdo->prepare("
            SELECT pr.review_id, pr.product_id, p.store_id, s.user_id as seller_user_id
            FROM product_review pr
            JOIN product p ON p.product_id = pr.product_id
            JOIN store s ON s.store_id = p.store_id
            WHERE pr.review_id = ? AND pr.is_deleted = FALSE
        ");
        $stmt->execute([$review_id]);
        $review = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$review) {
            return Response::json(['success' => false, 'error' => 'Review tidak ditemukan'], 404);
        }

        if ($review['seller_user_id'] != $user_id) {
            return Response::json(['success' => false, 'error' => 'Hanya seller yang bisa reply review produknya'], 403);
        }

        $checkStmt = $pdo->prepare("SELECT reply_id FROM review_reply WHERE review_id = ? AND is_deleted = FALSE");
        $checkStmt->execute([$review_id]);
        if ($checkStmt->fetch()) {
            return Response::json(['success' => false, 'error' => 'Review ini sudah direply'], 400);
        }

        $insertStmt = $pdo->prepare("
            INSERT INTO review_reply (review_id, seller_id, reply_text)
            VALUES (?, ?, ?)
            RETURNING reply_id
        ");
        $insertStmt->execute([$review_id, $user_id, $reply_text]);
        $reply = $insertStmt->fetch(PDO::FETCH_ASSOC);

        return Response::json([
            'success' => true,
            'message' => 'Reply berhasil dibuat',
            'reply_id' => $reply['reply_id']
        ]);
    }

    if ($action === 'check_reviewable' && $method === 'GET') {
        if (!$user_id) {
            return Response::json(['success' => false, 'error' => 'Unauthorized'], 401);
        }

        $order_id = $_GET['order_id'] ?? null;

        if (!$order_id) {
            return Response::json(['success' => false, 'error' => 'order_id wajib diisi'], 400);
        }

        $stmt = $pdo->prepare("
            SELECT o.order_id, o.status, o.buyer_id
            FROM \"order\" o
            WHERE o.order_id = ?
        ");
        $stmt->execute([$order_id]);
        $order = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$order) {
            return Response::json(['success' => false, 'can_review' => false, 'reason' => 'Order tidak ditemukan']);
        }

        if ($order['buyer_id'] != $user_id) {
            return Response::json(['success' => false, 'can_review' => false, 'reason' => 'Bukan order Anda']);
        }

        if ($order['status'] !== 'received') {
            return Response::json(['success' => false, 'can_review' => false, 'reason' => 'Order belum diterima']);
        }

        $checkStmt = $pdo->prepare("SELECT review_id FROM product_review WHERE order_id = ? AND is_deleted = FALSE");
        $checkStmt->execute([$order_id]);
        if ($checkStmt->fetch()) {
            return Response::json(['success' => false, 'can_review' => false, 'reason' => 'Sudah direview']);
        }

        return Response::json(['success' => true, 'can_review' => true]);
    }

    return Response::json(['success' => false, 'error' => 'Invalid action or method'], 400);

} catch (Throwable $e) {
    return Response::json(['success' => false, 'error' => $e->getMessage()], 500);
}
