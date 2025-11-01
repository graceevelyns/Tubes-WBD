<?php
if (session_status() === PHP_SESSION_NONE)
    session_start();

require_once dirname(__DIR__, 3) . '/lib/Database.php';

use Lib\Database;

$role = isset($_SESSION['role']) ? strtoupper(trim($_SESSION['role'])) : '';
if ($role !== 'SELLER') {
    http_response_code(403);
    echo "Hanya SELLER yang boleh membuka halaman ini.";
    exit;
}

$product_id = (int) ($_GET['id'] ?? 0);
if (!$product_id) {
    http_response_code(400);
    echo "ID produk tidak valid.";
    exit;
}

$pdo = Database::pdo();

$productStmt = $pdo->prepare("
    SELECT p.*, s.store_id, s.store_name, ci.category_id 
    FROM product p 
    JOIN store s ON s.store_id = p.store_id 
    LEFT JOIN category_item ci ON ci.product_id = p.product_id
    WHERE p.product_id = ? AND s.user_id = ?
");
$productStmt->execute([$product_id, $_SESSION['user_id'] ?? 0]);
$product = $productStmt->fetch(PDO::FETCH_ASSOC);

if (!$product) {
    http_response_code(404);
    echo "Produk tidak ditemukan atau Anda tidak memiliki akses.";
    exit;
}

$cats = $pdo->query("SELECT category_id, name FROM category ORDER BY name ASC")->fetchAll(PDO::FETCH_ASSOC);

if (empty($_SESSION['csrf'])) {
    try {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    } catch (Throwable $e) {
        $_SESSION['csrf'] = bin2hex(openssl_random_pseudo_bytes(32));
    }
}
?>

<!DOCTYPE html>
<html lang="id">

<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1.0" />
    <title>Edit Produk</title>
    <link rel="stylesheet" href="/css/fonts.css">
    <link rel="stylesheet" href="/css/components/navbar.css">
    <link rel="stylesheet" href="/css/components/toaster.css">
    <link rel="stylesheet" href="/css/seller/edit-product.css">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/quill@1.3.7/dist/quill.snow.css">
</head>

<body>
    <?php include '../../components/navbar-seller.php'; ?>

    <main class="ep-wrap">
        <form id="ep-form" class="ep-card" enctype="multipart/form-data" novalidate>
            <h1 class="ep-title">Edit Produk</h1>
            <input type="hidden" name="product_id" value="<?= (int) $product['product_id'] ?>">
            <input type="hidden" name="store_id" value="<?= (int) $product['store_id'] ?>">
            <input type="hidden" name="csrf" value="<?= htmlspecialchars($_SESSION['csrf'] ?? '') ?>">
            <input type="hidden" name="current_image"
                value="<?= htmlspecialchars($product['main_image_path'] ?? '') ?>">

            <label class="ep-label">Nama Produk <span class="ep-hint">(max 200 karakter)</span>
                <input class="ep-input" type="text" name="product_name" maxlength="200" required
                    placeholder="Masukkan nama produk" value="<?= htmlspecialchars($product['product_name'] ?? '') ?>">
            </label>

            <label class="ep-label">Deskripsi Produk <span class="ep-hint">(max 1000 karakter)</span>
                <div id="ep-desc-editor" class="ep-editor" aria-label="Deskripsi produk"></div>
                <input type="hidden" name="description" id="ep-desc-hidden"
                    value="<?= htmlspecialchars($product['description'] ?? '') ?>" />
            </label>

            <label class="ep-label">Kategori
                <div class="ep-select-wrap">
                    <select class="ep-select" name="category_id" required>
                        <option value="">Pilih kategori</option>
                        <?php foreach ($cats as $c): ?>
                            <option value="<?= (int) $c['category_id'] ?>" <?= ($c['category_id'] == $product['category_id']) ? 'selected' : '' ?>>
                                <?= htmlspecialchars($c['name']) ?>
                            </option>
                        <?php endforeach; ?>
                    </select>
                    <img src="/assets/dropdown.svg" alt="" class="ep-dropdown">
                </div>
            </label>

            <label class="ep-label">Harga <span class="ep-hint">(min Rp1000)</span>
                <input class="ep-input" type="text" inputmode="numeric" min="1000" name="price" required
                    placeholder="contoh: 12500000" value="<?= (int) $product['price'] ?>">
            </label>

            <label class="ep-label">Stok
                <input class="ep-input" type="number" min="0" step="1" name="stock" required placeholder="contoh: 20"
                    value="<?= (int) $product['stock'] ?>">
            </label>

            <div class="ep-grid-img">
                <div>
                    <div class="ep-label">Foto produk <span class="ep-hint">(jpg/jpeg/png/webp)</span></div>
                    <div class="ep-imgbox" id="ep-imgbox">
                        <?php if (!empty($product['main_image_path'])): ?>
                            <img src="<?= htmlspecialchars($product['main_image_path']) ?>" alt="Current product image">
                        <?php else: ?>
                            Tidak ada foto
                        <?php endif; ?>
                    </div>
                    <label class="ep-file-btn" id="ep-file-btn">
                        <input type="file" id="ep-file" name="image"
                            accept="image/jpg, image/jpeg, image/png, image/webp" hidden>
                        <span id="ep-file-text">Ganti foto</span>
                    </label>
                    <div class="ep-file-hint">Max 2MB</div>
                </div>
            </div>

            <div class="ep-actions">
                <button type="submit" class="ep-btn ep-btn-primary">Simpan Perubahan</button>
                <a href="/pages/seller/product-management.php" class="ep-btn ep-btn-batal">Batal</a>
            </div>
        </form>
    </main>

    <?php include __DIR__ . '/../../components/toaster.php'; ?>
    <script src="/js/components/toaster.js"
        onerror="console.warn('absolute toaster.js failed, trying relative')"></script>
    <script>
        if (typeof window.Toaster === 'undefined') {
            var s = document.createElement('script');
            s.src = '../../js/components/toaster.js';
            s.onload = function () { console.log('Loaded toaster.js via relative path'); };
            s.onerror = function () { console.warn('Relative toaster.js failed; Toaster unavailable'); };
            document.head.appendChild(s);
        }
    </script>
    <script src="https://cdn.jsdelivr.net/npm/quill@1.3.7/dist/quill.min.js"></script>
    <script src="/js/seller/edit-product.js"></script>
</body>

</html>