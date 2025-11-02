<?php
require_once dirname(__DIR__, 3) . '/lib/Session.php';
require_once dirname(__DIR__, 3) . '/lib/Database.php';
require_role('SELLER');

use Lib\Database;

$pdo = Database::pdo();

$user_id = (int) $_SESSION['user_id'];
$storeStmt = $pdo->prepare("SELECT store_id, store_name FROM store WHERE user_id = ? and is_deleted = FALSE LIMIT 1");
$storeStmt->execute([$user_id]);
$store = $storeStmt->fetch(PDO::FETCH_ASSOC);
if (!$store) {
    http_response_code(400);
    echo "Seller belum memiliki toko.";
    exit;
}
$store_id = (int) $store['store_id'];
$cats = $pdo->query("SELECT category_id, name FROM category WHERE is_deleted = FALSE ORDER BY name ASC")->fetchAll(PDO::FETCH_ASSOC);
?>

<!DOCTYPE html>
<html lang="id">

<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1.0" />
    <title>Tambah Produk Baru</title>
    <link rel="stylesheet" href="/css/fonts.css">
    <link rel="stylesheet" href="/css/components/navbar.css">
    <link rel="stylesheet" href="/css/components/toaster.css">
    <link rel="stylesheet" href="/css/seller/add-product.css">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/quill@1.3.7/dist/quill.snow.css">
</head>

<body>
    <?php include '../../components/navbar-seller.php'; ?>

    <main class="ap-wrap">
        <form id="ap-form" class="ap-card" enctype="multipart/form-data" novalidate>
            <h1 class="ap-title">Tambah Produk Baru</h1>
            <label class="ap-label">Nama Produk <span class="ap-hint">(max 200 karakter)</span>
                <input class="ap-input" type="text" name="product_name" maxlength="200" required
                    placeholder="Masukkan nama produk">
            </label>

            <div class="ap-label">Deskripsi Produk <span class="ap-hint">(max 1000 karakter)</span></div>
            <div id="ap-desc-editor" class="ap-editor" aria-label="Deskripsi produk"></div>
            <input type="hidden" name="description" id="ap-desc-hidden" />

            <label class="ap-label">Kategori
                <div class="ap-select-wrap">
                    <select class="ap-select" name="category_id" required>
                        <option value="">Pilih kategori</option>
                        <?php foreach ($cats as $c): ?>
                            <option value="<?= (int) $c['category_id'] ?>"><?= htmlspecialchars($c['name']) ?></option>
                        <?php endforeach; ?>
                    </select>
                    <img src="/assets/dropdown.svg" alt="" class="ap-dropdown">
                </div>
            </label>

            <label class="ap-label">Harga <span class="ap-hint">(min Rp1000)</span>
                <input class="ap-input" type="text" inputmode="numeric" min="1000" max="2147483647" name="price" required
                    placeholder="contoh: 12500000">
            </label>

            <label class="ap-label">Stok <span class="ap-hint">(min 0)</span>
                <input class="ap-input" type="number" min="0" max="2147483647" step="1" name="stock" required placeholder="contoh: 20">
            </label>

            <div class="ap-grid-img">
                <div>
                    <div class="ap-label">Foto produk <span class="ap-hint">(jpg/jpeg/png/webp)</span></div>
                    <div class="ap-imgbox" id="ap-imgbox">Tidak ada foto</div>
                    <label class="ap-file-btn" id="ap-file-btn">
                        <input type="file" id="ap-file" name="image"
                            accept="image/jpg, image/jpeg, image/png, image/webp" hidden>
                        <span id="ap-file-text">Pilih foto</span>
                    </label>
                    <div class="ap-file-hint">Max 2MB</div>
                </div>
            </div>

            <div class="ap-actions">
                <button type="submit" class="ap-btn ap-btn-primary">Simpan</button>
                <a href="/pages/seller/product-management.php" class="ap-btn ap-btn-batal">Batal</a>
            </div>
        </form>
    </main>

    <?php include __DIR__ . '/../../components/toaster.php'; ?>
    <script src="/js/components/navbar.js"></script>
    <script src="/js/components/toaster.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/quill@1.3.7/dist/quill.min.js"></script>
    <script src="/js/seller/add-product.js"></script>
</body>

</html>