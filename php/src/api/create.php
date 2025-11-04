<?php
ob_start();
header('Content-Type: application/json; charset=utf-8');

require_once dirname(__DIR__) . '/lib/Session.php';
require_once dirname(__DIR__) . '/lib/Database.php';

use Lib\Database;

require_role('SELLER');

if (!isset($_SESSION['role']) || $_SESSION['role'] !== 'SELLER') {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Unauthorized']);
    exit;
}

function clean_text($s)
{
    return trim(strip_tags((string) $s));
}

try {
    $pdo = Database::pdo();
    $pdo->beginTransaction();

    $check = $pdo->prepare("SELECT store_id FROM store WHERE user_id = ? and is_deleted = FALSE LIMIT 1");
    $check->execute([$_SESSION['user_id']]);
    $store_id = (int) $check->fetchColumn();
    if ($store_id <= 0) {
        throw new RuntimeException("Seller belum memiliki toko.");
    }

    $name = substr(clean_text($_POST['product_name'] ?? ''), 0, 200);
    $desc = substr(clean_text($_POST['description'] ?? ''), 0, 1000);
    $catId = (int) ($_POST['category_id'] ?? 0);

    $MAX_PRICE = 2147483647;
    $MAX_STOCK = 2147483647;

    $rawPrice = trim((string) ($_POST['price'] ?? ''));
    $rawStock = trim((string) ($_POST['stock'] ?? ''));

    if ($rawPrice === '' || !preg_match('/^\d+$/', $rawPrice)) {
        throw new RuntimeException("Harga harus berupa angka bulat.");
    }
    $price = (int) $rawPrice;

    if ($rawStock === '' || !preg_match('/^\d+$/', $rawStock)) {
        throw new RuntimeException("Stok harus berupa bilangan bulat.");
    }
    $stock = (int) $rawStock;

    if ($name === '' || $catId <= 0)
        throw new RuntimeException("Data tidak lengkap.");
    if ($price < 1000)
        throw new RuntimeException("Harga minimal 1000.");
    if ($price > $MAX_PRICE)
        throw new RuntimeException("Harga maksimal Rp2.147.483.647.");
    if ($stock < 0)
        throw new RuntimeException("Stok tidak valid.");
    if ($stock > $MAX_STOCK)
        throw new RuntimeException("Stok maksimal 2.147.483.647.");

    $catCheck = $pdo->prepare("SELECT 1 FROM category WHERE category_id = ? and is_deleted = FALSE");
    $catCheck->execute([$catId]);
    if (!$catCheck->fetchColumn()) {
        throw new RuntimeException("Kategori tidak ditemukan.");
    }

    $imgPath = null;
    if (!empty($_FILES['image']) && $_FILES['image']['error'] !== UPLOAD_ERR_NO_FILE) {
        $f = $_FILES['image'];
        if ($f['error'] !== UPLOAD_ERR_OK)
            throw new RuntimeException("Upload gagal.");
        if ($f['size'] > 2 * 1024 * 1024)
            throw new RuntimeException("Ukuran gambar maksimal 2MB.");

        $mime = null;
        if (class_exists('finfo')) {
            $fi = new finfo(FILEINFO_MIME_TYPE);
            $mime = $fi->file($f['tmp_name']);
        } elseif (function_exists('mime_content_type')) {
            $mime = mime_content_type($f['tmp_name']);
        }
        $ext = null;
        if ($mime) {
            $ext = match ($mime) {
                'image/png' => 'png',
                'image/jpeg' => 'jpg',
                'image/webp' => 'webp',
                default => null,
            };
        }
        if (!$ext) {
            $name = strtolower($f['name'] ?? '');
            if (preg_match('/\.(png)$/', $name))
                $ext = 'png';
            elseif (preg_match('/\.(jpe?g)$/', $name))
                $ext = 'jpg';
            elseif (preg_match('/\.(webp)$/', $name))
                $ext = 'webp';
        }
        if (!$ext)
            throw new RuntimeException("Format gambar harus jpg/jpeg/png/webp.");

        $dir = __DIR__ . '/../public/uploads/products';
        if (!is_dir($dir)) {
            mkdir($dir, 0775, true);
        }
        $fname = 'p_' . uniqid() . '.' . $ext;
        $dest = $dir . '/' . $fname;
        if (!move_uploaded_file($f['tmp_name'], $dest)) {
            throw new RuntimeException('Gagal menyimpan gambar.');
        }
        $imgPath = '/uploads/products/' . $fname;
    }

    $insert = $pdo->prepare("
    INSERT INTO product (store_id, product_name, description, price, stock, main_image_path)
    VALUES (?, ?, ?, ?, ?, ?)
    RETURNING product_id
  ");
    $insert->execute([$store_id, $name, $desc, $price, $stock, $imgPath]);
    $pid = (int) $insert->fetchColumn();

    $insertCat = $pdo->prepare("INSERT INTO category_item (category_id, product_id) VALUES (?, ?)");
    $insertCat->execute([$catId, $pid]);

    $pdo->commit();

    if (ob_get_length() !== false) {
        @ob_end_clean();
    }
    echo json_encode(['success' => true, 'product_id' => $pid]);
} catch (Throwable $e) {
    try {
        if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
            $pdo->rollBack();
        }
    } catch (Throwable $ignored) {
    }
    $buffer = '';
    try {
        $buffer = ob_get_contents();
    } catch (Throwable $ignored) {
    }
    if (ob_get_length() !== false) {
        @ob_end_clean();
    }
    http_response_code(400);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
        'success' => false,
        'message' => $e->getMessage(),
        'debug' => trim((string) $buffer),
    ]);
}
