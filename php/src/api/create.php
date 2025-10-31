<?php
if (session_status() === PHP_SESSION_NONE)
    session_start();
ob_start();
header('Content-Type: application/json; charset=utf-8');

require_once dirname(__DIR__) . '/lib/Database.php';
require_once dirname(__DIR__) . '/lib/SessionManager.php';

use Lib\Database;
use Lib\SessionManager;

SessionManager::initializeFromCookie();

if (!isset($_SESSION['role']) || $_SESSION['role'] !== 'SELLER') {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Unauthorized']);
    exit;
}

if (empty($_POST['csrf']) || !hash_equals($_SESSION['csrf'] ?? '', $_POST['csrf'])) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'CSRF tidak valid']);
    exit;
}

function clean_text($s)
{
    return trim((string) $s);
}

try {
    $pdo = Database::pdo();
    $pdo->beginTransaction();

    $store_id = (int) ($_POST['store_id'] ?? 0);
    $chk = $pdo->prepare("SELECT store_id FROM store WHERE store_id = ? AND user_id = ?");
    $chk->execute([$store_id, $_SESSION['user_id'] ?? 0]);
    if (!$chk->fetchColumn()) {
        throw new RuntimeException("Toko tidak valid.");
    }

    $name = substr(clean_text($_POST['product_name'] ?? ''), 0, 200);
    $desc = substr(clean_text($_POST['description'] ?? ''), 0, 1000);
    $catId = (int) ($_POST['category_id'] ?? 0);
    $price = (int) ($_POST['price'] ?? 0);
    $stock = (int) ($_POST['stock'] ?? 0);

    if ($name === '' || $catId <= 0)
        throw new RuntimeException("Data tidak lengkap.");
    if ($price < 1000)
        throw new RuntimeException("Harga minimal 1000.");
    if ($stock < 0)
        throw new RuntimeException("Stok tidak valid.");

    $catChk = $pdo->prepare("SELECT 1 FROM category WHERE category_id = ?");
    $catChk->execute([$catId]);
    if (!$catChk->fetchColumn()) {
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
            throw new RuntimeException("Format gambar harus JPG/PNG/WebP.");
        $dir = dirname(__DIR__) . '/public/uploads/products';
        if (!is_dir($dir))
            mkdir($dir, 0775, true);
        $fname = 'p_' . bin2hex(random_bytes(8)) . '.' . $ext;
        $dest = $dir . '/' . $fname;
        if (!move_uploaded_file($f['tmp_name'], $dest))
            throw new RuntimeException("Gagal menyimpan gambar.");
        $imgPath = '/uploads/products/' . $fname;
    }

    $ins = $pdo->prepare("
    INSERT INTO product (store_id, product_name, description, price, stock, main_image_path)
    VALUES (?, ?, ?, ?, ?, ?)
    RETURNING product_id
  ");
    $ins->execute([$store_id, $name, $desc, $price, $stock, $imgPath]);
    $pid = (int) $ins->fetchColumn();

    $insC = $pdo->prepare("INSERT INTO category_item (category_id, product_id) VALUES (?, ?)");
    $insC->execute([$catId, $pid]);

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
