<?php
require_once dirname(__DIR__, 3) . '/lib/Session.php';
require_once __DIR__ . '/../../components/pagination.php';
require_once dirname(__DIR__, 3) . '/lib/Database.php';
require_role('SELLER');

use Lib\Database;

$page = max(1, (int) ($_GET['page'] ?? 1));
$per_page = max(1, (int) ($_GET['limit'] ?? 10));

$user_id = $_SESSION['user_id'] ?? 1;

try {
  $pdo = Database::pdo();
  
  $storeStmt = $pdo->prepare("SELECT store_id FROM store WHERE user_id = ? AND is_deleted = FALSE");
  $storeStmt->execute([$user_id]);
  $store_id = $storeStmt->fetchColumn();
  
  if (!$store_id) {
    throw new Exception("Store not found");
  }
  
  $countStmt = $pdo->prepare("SELECT COUNT(*) FROM product WHERE store_id = ? AND is_deleted = FALSE");
  $countStmt->execute([$store_id]);
  $total = (int) $countStmt->fetchColumn();

  $catStmt = $pdo->query("SELECT category_id, name FROM category WHERE is_deleted = FALSE ORDER BY name ASC");
  $categories = $catStmt->fetchAll(PDO::FETCH_ASSOC);
  
} catch (Throwable $e) {
  $total = 0;
  $categories = [];
  $error_message = $e->getMessage();
}

$total_pages = max(1, (int) ceil($total / $per_page));
?>

<!DOCTYPE html>
<html lang="id">

<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Manajemen Produk - Nimonspedia</title>
  <link rel="stylesheet" href="../../css/fonts.css">
  <link rel="stylesheet" href="/css/seller/product-management.css" />
  <link rel="stylesheet" href="../../css/components/navbar.css">
  <link rel="stylesheet" href="../../css/components/pagination.css">
</head>

<body>
  <?php include '../../components/navbar-seller.php'; ?>

  <div class="container">
    <h2>Manajemen Produk</h2>

    <div class="action-bar">
      <div class="search-box">
        <input type="text" id="search-input" placeholder="Cari produk" />
      </div>
      
      <select id="category-filter" class="filter-select">
        <option value="">Semua Kategori</option>
        <?php foreach ($categories as $c): ?>
          <option value="<?= htmlspecialchars($c['category_id']) ?>">
            <?= htmlspecialchars($c['name']) ?>
          </option>
        <?php endforeach; ?>
      </select>
      
      <select id="stock-filter" class="filter-select">
        <option value="">Semua Stok</option>
        <option value="tersedia">Tersedia (>10)</option>
        <option value="menipis">Menipis (1-10)</option>
        <option value="habis">Habis</option>
      </select>
      
      <select id="sort-select" class="filter-select">
        <option value="newest">Terbaru</option>
        <option value="oldest">Terlama</option>
        <option value="name_asc">Nama A-Z</option>
        <option value="name_desc">Nama Z-A</option>
        <option value="price_asc">Harga Terendah</option>
        <option value="price_desc">Harga Tertinggi</option>
        <option value="stock_asc">Stok Terendah</option>
        <option value="stock_desc">Stok Tertinggi</option>
      </select>
      
      <button class="btn-primary" onclick="location.href='/pages/seller/add-product.php'">
        Tambah Produk Baru
      </button>
    </div>

    <?php if (isset($error_message)): ?>
      <div class="error-msg"><?= htmlspecialchars($error_message) ?></div>
    <?php endif; ?>

    <div id="product-table-container">
    </div>

    <p id="error-msg" class="error-msg"></p>
  </div>

  <div style="margin-top: 30px;">
    <?php
    echo render_pagination($page, $total_pages, '/pages/seller/products.php', [
      'per_page' => $per_page,
      'choices' => [4, 8, 12, 20]
    ]);
    ?>
  </div>

  <script src="/js/seller/product-management.js"></script>
  <script src="/js/seller/product-management-auction.js"></script>
  <script src="../../js/components/navbar.js"></script>
  <div class="modal" id="pm-delete-modal">
    <div class="modal-content">
      <div class="modal-header">Hapus Produk</div>
      <div class="modal-body">
        Apakah Anda yakin ingin menghapus <b id="pm-delete-name"></b> (<span>#</span><span id="pm-delete-id"></span>)?
      </div>
      <div class="modal-footer">
        <button class="btn-close" onclick="closeDeleteModal()">Batal</button>
        <button class="btn-danger" id="pm-delete-confirm" onclick="confirmDelete()">Hapus</button>
      </div>
    </div>
  </div>
</body>

</html>