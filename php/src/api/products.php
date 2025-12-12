<?php
require_once __DIR__ . '/../lib/Bootstrap.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Response.php';
require_once __DIR__ . '/../lib/Session.php';

use Lib\Database;
use Lib\Response;

// CORS headers
header('Access-Control-Allow-Origin: http://localhost:5173');
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Accept, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

$action = $_GET['action'];
$method = $_SERVER['REQUEST_METHOD'];

if ($action === 'getProductsCount' && $method === 'GET') {
    try {
        $pdo = Database::pdo();
        $totalStmt = $pdo->query("SELECT COUNT(*) AS total FROM product");
        $totalRow = $totalStmt->fetch();
        $total = (int) $totalRow['total'];

        return Response::json([
            'total_products' => $total
        ]);
    } catch (Throwable $e) {
        return Response::json(['error' => $e->getMessage()], 500);
    }
}

if ($action === 'getAllProducts' && $method === 'GET') {
    try {
        $pdo = Database::pdo();

        $page = max(1, (int) ($_GET['page'] ?? 1));
        $limit = max(1, min(100, (int) ($_GET['limit'] ?? 8)));
        $offset = ($page - 1) * $limit;

        $search = trim($_GET['search'] ?? '');
        $category_id = trim($_GET['category_id'] ?? '');
        $category_ids_raw = trim($_GET['category_ids'] ?? '');
        $min_price = trim($_GET['min_price'] ?? '');
        $max_price = trim($_GET['max_price'] ?? '');
        $sort = $_GET['sort'] ?? 'stock_desc';

        $conditions = [];
        $params = [];

        if ($search !== '') {
            $conditions[] = "(LOWER(a.product_name) LIKE LOWER(?) OR LOWER(a.description) LIKE LOWER(?) OR LOWER(b.store_name) LIKE LOWER(?))";
            $params[] = "%{$search}%";
            $params[] = "%{$search}%";
            $params[] = "%{$search}%";
        }

        $category_ids = [];
        if ($category_ids_raw !== '') {
            foreach (explode(',', $category_ids_raw) as $cid) {
                $cid = trim($cid);
                if ($cid !== '' && ctype_digit($cid)) {
                    $category_ids[] = (int) $cid;
                }
            }
            $category_ids = array_values(array_unique($category_ids));
        }

        if (!empty($category_ids)) {
            $in = implode(',', array_fill(0, count($category_ids), '?'));
            $conditions[] = "c.category_id IN ($in)";
            foreach ($category_ids as $cid) {
                $params[] = $cid;
            }
        } elseif ($category_id !== '') {
            $conditions[] = "c.category_id = ?";
            $params[] = $category_id;
        }

        if ($min_price !== '') {
            $conditions[] = "a.price >= ?";
            $params[] = (float) $min_price;
        }

        if ($max_price !== '') {
            $conditions[] = "a.price <= ?";
            $params[] = (float) $max_price;
        }

        $whereSQL = '';
        if (!empty($conditions)) {
            $whereSQL = 'WHERE ' . implode(' AND ', $conditions) . ' AND a.is_deleted = FALSE';
        } else {
            $whereSQL = 'WHERE a.is_deleted = FALSE';
        }

        $countSQL = "SELECT COUNT(DISTINCT a.product_id) AS total
            FROM product a
            JOIN store b ON b.store_id = a.store_id
            LEFT JOIN category_item c ON c.product_id = a.product_id
            $whereSQL
        ";
        $countStmt = $pdo->prepare($countSQL);
        foreach ($params as $i => $param) {
            $countStmt->bindValue($i + 1, $param);
        }
        $countStmt->execute();
        $total_filtered = (int) $countStmt->fetchColumn();

        $total_pages = max(1, ceil($total_filtered / $limit));

        $orderBy = match ($sort) {
            'newest' => 'CASE WHEN a.stock = 0 THEN 1 ELSE 0 END, a.created_at DESC',
            'oldest' => 'CASE WHEN a.stock = 0 THEN 1 ELSE 0 END, a.created_at ASC',
            'name_asc' => 'CASE WHEN a.stock = 0 THEN 1 ELSE 0 END, a.product_name ASC',
            'name_desc' => 'CASE WHEN a.stock = 0 THEN 1 ELSE 0 END, a.product_name DESC',
            'price_asc' => 'CASE WHEN a.stock = 0 THEN 1 ELSE 0 END, a.price ASC',
            'price_desc' => 'CASE WHEN a.stock = 0 THEN 1 ELSE 0 END, a.price DESC',
            'stock_asc' => 'a.stock ASC',
            default => 'CASE WHEN a.stock = 0 THEN 1 ELSE 0 END, a.stock DESC',
        };

        $stmt = $pdo->prepare("SELECT  a.*, b.store_name,
            CASE 
                WHEN EXISTS (
                    SELECT 1 FROM auctions au 
                    WHERE au.product_id = a.product_id 
                    AND au.status IN ('active', 'scheduled') 
                    AND au.is_deleted = FALSE
                ) THEN TRUE 
                ELSE FALSE 
            END as in_auction
            FROM product a
            JOIN store b ON b.store_id = a.store_id
            LEFT JOIN category_item c ON c.product_id = a.product_id
            WHERE a.is_deleted = FALSE
            " . (!empty($conditions) ? 'AND ' . implode(' AND ', $conditions) : '') . "
            ORDER BY $orderBy
            LIMIT ? OFFSET ?
        ");
        foreach ($params as $i => $param) {
            $stmt->bindValue($i + 1, $param);
        }
        $stmt->bindValue(count($params) + 1, $limit, PDO::PARAM_INT);
        $stmt->bindValue(count($params) + 2, $offset, PDO::PARAM_INT);
        $stmt->execute();
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $products = array_map(function ($p) {
            $p['product_name'] = htmlspecialchars((string)($p['product_name'] ?? ''), ENT_QUOTES, 'UTF-8');
            $p['store_name'] = htmlspecialchars((string)($p['store_name'] ?? ''), ENT_QUOTES, 'UTF-8');
            $p['main_image_path'] = htmlspecialchars((string)($p['main_image_path'] ?? ''), ENT_QUOTES, 'UTF-8');
            return $p;
        }, $rows ?: []);

        return Response::json([
            'products' => $products,
            'page' => $page,
            'total_pages' => $total_pages,
            'total_products' => $total_filtered
        ]);
    } catch (Throwable $e) {
        return Response::json(['error' => $e->getMessage()], 500);
    }
}

if ($action === 'getProductsByStore' && $method === 'GET') {
    try {
        $pdo = Database::pdo();

        $store_id = (int) ($_GET['store_id'] ?? 0);
        $page = (int) ($_GET['page'] ?? 1);
        $limit = (int) ($_GET['limit'] ?? 10);
        $offset = ($page - 1) * $limit;

        $search = trim($_GET['search'] ?? '');
        $category_id = $_GET['category_id'] ?? '';
        $category_ids_raw = trim($_GET['category_ids'] ?? '');
        $min_price = $_GET['min_price'] ?? '';
        $max_price = $_GET['max_price'] ?? '';

        $conditions = ["a.store_id = ?"];
        $params = [$store_id];

        if ($search !== '') {
            $conditions[] = "LOWER(a.product_name) LIKE LOWER(?)";
            $params[] = "%{$search}%";
        }

        $category_ids = [];
        if ($category_ids_raw !== '') {
            foreach (explode(',', $category_ids_raw) as $cid) {
                $cid = trim($cid);
                if ($cid !== '' && ctype_digit($cid)) {
                    $category_ids[] = (int) $cid;
                }
            }
            $category_ids = array_values(array_unique($category_ids));
        }

        if (!empty($category_ids)) {
            $in = implode(',', array_fill(0, count($category_ids), '?'));
            $conditions[] = "c.category_id IN ($in)";
            foreach ($category_ids as $cid) {
                $params[] = $cid;
            }
        } elseif ($category_id !== '') {
            $conditions[] = "c.category_id = ?";
            $params[] = $category_id;
        }

        if ($min_price !== '') {
            $conditions[] = "a.price >= ?";
            $params[] = $min_price;
        }

        if ($max_price !== '') {
            $conditions[] = "a.price <= ?";
            $params[] = $max_price;
        }

        $whereSQL = 'WHERE ' . implode(' AND ', $conditions);

        $countSQL = "SELECT COUNT(DISTINCT a.product_id) AS total
            FROM product a
            JOIN store b ON b.store_id = a.store_id
            LEFT JOIN category_item c ON c.product_id = a.product_id
            $whereSQL
            AND a.is_deleted = FALSE
        ";
        $countStmt = $pdo->prepare($countSQL);
        foreach ($params as $i => $param) {
            $countStmt->bindValue($i + 1, $param);
        }
        $countStmt->execute();
        $total_filtered = (int) $countStmt->fetchColumn();

        $total_pages = max(1, ceil($total_filtered / $limit));

        $stmt = $pdo->prepare("SELECT a.*, b.store_name
            FROM product a
            JOIN store b ON b.store_id = a.store_id
            LEFT JOIN category_item c ON c.product_id = a.product_id
            $whereSQL
            AND a.is_deleted = FALSE
            ORDER BY a.stock DESC
            LIMIT ? OFFSET ?
        ");
        foreach ($params as $i => $param) {
            $stmt->bindValue($i + 1, $param);
        }
        $stmt->bindValue(count($params) + 1, $limit, PDO::PARAM_INT);
        $stmt->bindValue(count($params) + 2, $offset, PDO::PARAM_INT);
        $stmt->execute();
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $products = array_map(function ($p) {
            $p['product_name'] = htmlspecialchars((string)($p['product_name'] ?? ''), ENT_QUOTES, 'UTF-8');
            $p['store_name'] = htmlspecialchars((string)($p['store_name'] ?? ''), ENT_QUOTES, 'UTF-8');
            $p['main_image_path'] = htmlspecialchars((string)($p['main_image_path'] ?? ''), ENT_QUOTES, 'UTF-8');
            return $p;
        }, $rows ?: []);

        return Response::json([
            'products' => $products,
            'page' => $page,
            'total_pages' => $total_pages,
            'total_products' => $total_filtered
        ]);
    } catch (Throwable $e) {
        return Response::json(['error' => $e->getMessage()], 500);
    }
}

if ($action === 'getProductDetail' && $method === 'GET') {
    try {
        $pdo = Database::pdo();

        $product_id = (int) ($_GET['product_id'] ?? 0);

        if (!$product_id) {
            return Response::json(['error' => 'product_id tidak disertakan'], 400);
        }

        $stmt = $pdo->prepare("
            SELECT
                p.*,
                s.store_name,
                s.store_id,
                COALESCE(AVG(pr.rating), 0) as average_rating,
                COUNT(pr.review_id) as review_count
            FROM product p
            JOIN store s ON s.store_id = p.store_id
            LEFT JOIN product_review pr ON pr.product_id = p.product_id AND pr.is_deleted = FALSE AND pr.is_hidden = FALSE
            WHERE p.product_id = ? AND p.is_deleted = FALSE
            GROUP BY p.product_id, s.store_name, s.store_id
        ");
        $stmt->execute([$product_id]);
        $product = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$product) {
            return Response::json(['error' => 'Produk tidak ditemukan'], 404);
        }

        $product['average_rating'] = round($product['average_rating'], 1);
        $product['review_count'] = (int) $product['review_count'];

        $categoryStmt = $pdo->prepare("
            SELECT c.category_id, c.name
            FROM category_item ci
            JOIN category c ON c.category_id = ci.category_id
            WHERE ci.product_id = ? AND ci.is_deleted = FALSE
        ");
        $categoryStmt->execute([$product_id]);
        $product['categories'] = $categoryStmt->fetchAll(PDO::FETCH_ASSOC);

        return Response::json([
            'success' => true,
            'product' => $product
        ]);
    } catch (Throwable $e) {
        return Response::json(['error' => $e->getMessage()], 500);
    }
}

if ($action === 'updateProduct' && $method === 'POST') {
    try {
        $pdo = Database::pdo();

        $product_id = (int) ($_POST['product_id'] ?? 0);
        $store_id = (int) ($_POST['store_id'] ?? 0);
        $product_name = trim($_POST['product_name'] ?? '');
        $description = trim($_POST['description'] ?? '');
        $category_id = (int) ($_POST['category_id'] ?? 0);

        $MAX_PRICE = 2147483647;
        $MAX_STOCK = 2147483647;

        $rawPrice = trim((string)($_POST['price'] ?? ''));
        $rawStock = trim((string)($_POST['stock'] ?? ''));
        if ($rawPrice === '' || !preg_match('/^\d+$/', $rawPrice)) {
            return Response::json(['message' => 'Harga harus berupa angka bulat.'], 400);
        }
        if ($rawStock === '' || !preg_match('/^\d+$/', $rawStock)) {
            return Response::json(['message' => 'Stok harus berupa bilangan bulat.'], 400);
        }
        $price = (int) $rawPrice;
        $stock = (int) $rawStock;
        $current_image = trim($_POST['current_image'] ?? '');

        if (!$product_id || !$store_id) {
            return Response::json(['message' => 'ID produk atau toko tidak valid.'], 400);
        }

        if (strlen($product_name) < 1 || strlen($product_name) > 200) {
            return Response::json(['message' => 'Nama produk harus antara 1-200 karakter.'], 400);
        }

        if (strlen($description) > 1000) {
            return Response::json(['message' => 'Deskripsi maksimal 1000 karakter.'], 400);
        }

        if (!$category_id) {
            return Response::json(['message' => 'Kategori wajib dipilih.'], 400);
        }

        if ($price < 1000) {
            return Response::json(['message' => 'Harga minimal Rp1000.'], 400);
        }
        if ($price > $MAX_PRICE) {
            return Response::json(['message' => 'Harga maksimal Rp2.147.483.647.'], 400);
        }

        if ($stock < 0) {
            return Response::json(['message' => 'Stok tidak boleh negatif.'], 400);
        }
        if ($stock > $MAX_STOCK) {
            return Response::json(['message' => 'Stok maksimal 2.147.483.647.'], 400);
        }

        $checkStmt = $pdo->prepare("
            SELECT p.product_id
            FROM product p
            JOIN store s ON s.store_id = p.store_id
            WHERE p.product_id = ? AND s.user_id = ? AND p.is_deleted = FALSE
        ");
        $checkStmt->execute([$product_id, $_SESSION['user_id'] ?? 0]);
        if (!$checkStmt->fetch()) {
            return Response::json(['message' => 'Produk tidak ditemukan atau Anda tidak memiliki akses.'], 403);
        }

        $image_path = $current_image;
        if (isset($_FILES['image']) && $_FILES['image']['error'] === UPLOAD_ERR_OK) {
            $file = $_FILES['image'];

            if ($file['size'] > 2 * 1024 * 1024) {
                return Response::json(['message' => 'Ukuran file maksimal 2MB.'], 400);
            }

            $mime = null;
            if (class_exists('finfo')) {
                $fi = new finfo(FILEINFO_MIME_TYPE);
                $mime = $fi->file($file['tmp_name']);
            } elseif (function_exists('mime_content_type')) {
                $mime = mime_content_type($file['tmp_name']);
            }

            $ext = match ($mime) {
                'image/jpeg' => 'jpg',
                'image/png' => 'png',
                'image/webp' => 'webp',
                default => null,
            };
            if (!$ext) {
                return Response::json(['message' => 'Format file tidak didukung. Gunakan jpg, jpeg, png, atau webp.'], 400);
            }

            $upload_dir = __DIR__ . '/../public/uploads/products';
            if (!is_dir($upload_dir)) {
                mkdir($upload_dir, 0755, true);
            }
            $filename = 'product_' . $product_id . '_' . time() . '.' . $ext;
            $upload_path = $upload_dir . '/' . $filename;

            if (!move_uploaded_file($file['tmp_name'], $upload_path)) {
                return Response::json(['message' => 'Gagal mengunggah file.'], 500);
            }

            $image_path = '/uploads/products/' . $filename;

            if ($current_image && $current_image !== $image_path) {
                $old = __DIR__ . '/../public' . $current_image;
                if (is_file($old)) {
                    @unlink($old);
                }
            }
        }

        $pdo->beginTransaction();

        try {
            $updateStmt = $pdo->prepare("
                UPDATE product
                SET product_name = ?, description = ?, price = ?, stock = ?, main_image_path = ?, updated_at = CURRENT_TIMESTAMP
                WHERE product_id = ?
            ");
            $updateStmt->execute([$product_name, $description, $price, $stock, $image_path, $product_id]);

            $softDel = $pdo->prepare("UPDATE category_item SET is_deleted = TRUE WHERE product_id = ? AND category_id <> ?");
            $softDel->execute([$product_id, $category_id]);

            $update_or_insert = $pdo->prepare(
                "INSERT INTO category_item (product_id, category_id, is_deleted)
                 VALUES (?, ?, FALSE)
                 ON CONFLICT (product_id, category_id)
                 DO UPDATE SET is_deleted = EXCLUDED.is_deleted"
            );
            $update_or_insert->execute([$product_id, $category_id]);

            $pdo->commit();

            return Response::json([
                'success' => true,
                'message' => 'Produk berhasil diperbarui.',
                'product_id' => $product_id
            ]);
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
    } catch (Throwable $e) {
        return Response::json(['message' => 'Terjadi kesalahan: ' . $e->getMessage()], 500);
    }
}

if ($action === 'getStores' && $method === 'GET') {
    try {
        $pdo = Database::pdo();

        $page = max(1, (int) ($_GET['page'] ?? 1));
        $limit = max(1, min(100, (int) ($_GET['limit'] ?? 10)));
        $offset = ($page - 1) * $limit;
        $search = trim($_GET['search'] ?? '');

        $conditions = ["s.is_deleted = FALSE"];
        $params = [];

        if ($search !== '') {
            $conditions[] = "(LOWER(s.store_name) LIKE LOWER(?) OR LOWER(u.name) LIKE LOWER(?))";
            $params[] = "%{$search}%";
            $params[] = "%{$search}%";
        }

        $whereSQL = 'WHERE ' . implode(' AND ', $conditions);

        $countSQL = "SELECT COUNT(*) AS total
            FROM store s
            JOIN users u ON u.user_id = s.user_id
            $whereSQL
        ";
        $countStmt = $pdo->prepare($countSQL);
        foreach ($params as $i => $param) {
            $countStmt->bindValue($i + 1, $param);
        }
        $countStmt->execute();
        $total = (int) $countStmt->fetchColumn();

        $total_pages = max(1, ceil($total / $limit));

        $stmt = $pdo->prepare("
            SELECT
                s.store_id,
                s.store_name,
                s.store_description,
                s.store_logo_path,
                u.name as user_name,
                u.email
            FROM store s
            JOIN users u ON u.user_id = s.user_id
            $whereSQL
            ORDER BY s.store_name ASC
            LIMIT ? OFFSET ?
        ");
        foreach ($params as $i => $param) {
            $stmt->bindValue($i + 1, $param);
        }
        $stmt->bindValue(count($params) + 1, $limit, PDO::PARAM_INT);
        $stmt->bindValue(count($params) + 2, $offset, PDO::PARAM_INT);
        $stmt->execute();
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $stores = array_map(function ($s) {
            $s['store_name'] = htmlspecialchars((string)($s['store_name'] ?? ''), ENT_QUOTES, 'UTF-8');
            $s['store_description'] = htmlspecialchars((string)($s['store_description'] ?? ''), ENT_QUOTES, 'UTF-8');
            $s['user_name'] = htmlspecialchars((string)($s['user_name'] ?? ''), ENT_QUOTES, 'UTF-8');
            $s['store_logo_path'] = htmlspecialchars((string)($s['store_logo_path'] ?? ''), ENT_QUOTES, 'UTF-8');
            return $s;
        }, $rows ?: []);

        return Response::json([
            'success' => true,
            'stores' => $stores,
            'page' => $page,
            'limit' => $limit,
            'total' => $total,
            'total_pages' => $total_pages
        ]);
    } catch (Throwable $e) {
        return Response::json(['error' => $e->getMessage()], 500);
    }
}

return Response::json(['error' => 'API endpoint not found'], 404);
