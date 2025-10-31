<?php
if (session_status() === PHP_SESSION_NONE) session_start();

require_once dirname(__DIR__, 3) . '/lib/Database.php';
require_once dirname(__DIR__, 3) . '/lib/SessionManager.php';

use Lib\Database;
use Lib\SessionManager;

SessionManager::initializeFromCookie();

$role = isset($_SESSION['role']) ? strtoupper(trim($_SESSION['role'])) : '';
if ($role !== 'SELLER') {
  http_response_code(403);
  echo "Hanya SELLER yang boleh membuka halaman ini.";
  exit;
}

$pdo = Database::pdo();
$storeStmt = $pdo->prepare("SELECT store_id, store_name FROM store WHERE user_id = ?");
$storeStmt->execute([$_SESSION['user_id'] ?? 0]);
$store = $storeStmt->fetch(PDO::FETCH_ASSOC);
if (!$store) {
    http_response_code(400);
    echo "Seller belum memiliki toko.";
    exit;
}
$store_id = (int) $store['store_id'];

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
            <input type="hidden" name="store_id" value="<?= (int) $store_id ?>">
            <input type="hidden" name="csrf" value="<?= htmlspecialchars($_SESSION['csrf'] ?? '') ?>">

            <label class="ap-label">Nama Produk <span class="ap-hint">(max 200 karakter)</span>
                <input class="ap-input" type="text" name="product_name" maxlength="200" required
                    placeholder="Masukkan nama produk">
            </label>

            <label class="ap-label">Deskripsi Produk <span class="ap-hint">(max 1000 karakter)</span>
                <div id="ap-desc-editor" class="ap-editor" aria-label="Deskripsi produk"></div>
                <input type="hidden" name="description" id="ap-desc-hidden" />
            </label>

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
                <input class="ap-input" type="text" inputmode="numeric" min="1000" name="price" required
                    placeholder="contoh: 12500000">
            </label>

            <label class="ap-label">Stok
                <input class="ap-input" type="number" min="0" step="1" name="stock" required placeholder="contoh: 20">
            </label>

            <div class="ap-grid-img">
                <div>
                    <div class="ap-label">Foto produk <span class="ap-hint">(jpg/jpeg/png/webp)</span></div>
                    <div class="ap-imgbox" id="ap-imgbox">Tidak ada foto</div>
                    <label class="ap-file-btn" id="ap-file-btn">
                        <input type="file" id="ap-file" name="image" accept="image/jpg, image/jpeg, image/png, image/webp" hidden>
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
    <script src="/js/components/toaster.js" onerror="console.warn('absolute toaster.js failed, trying relative')"></script>
    <script>
      if (typeof window.Toaster === 'undefined') {
        var s = document.createElement('script');
        s.src = '../../js/components/toaster.js';
        s.onload = function(){ console.log('Loaded toaster.js via relative path'); };
        s.onerror = function(){ console.warn('Relative toaster.js failed; Toaster unavailable'); };
        document.head.appendChild(s);
      }
    </script>
    <script src="https://cdn.jsdelivr.net/npm/quill@1.3.7/dist/quill.min.js"></script>
    <script src="/js/seller/add-product.js"></script>
</body>

</html>
