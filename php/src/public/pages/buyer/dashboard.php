<?php
require_once dirname(__DIR__, 3) . '/lib/Session.php';
require_once __DIR__ . '/../../components/pagination.php';
require_once dirname(__DIR__, 3) . '/lib/Database.php';

use Lib\Database;

$page = max(1, (int) ($_GET['page'] ?? 1));
$per_page = max(1, (int) ($_GET['limit'] ?? 8));

try {
  $pdo = Database::pdo();
  $stmt = $pdo->query("SELECT COUNT(*) FROM product WHERE is_deleted = FALSE");
  $total = (int) $stmt->fetchColumn();
  $catStmt = $pdo->query("SELECT category_id, name FROM category WHERE is_deleted = FALSE ORDER BY name ASC");
  $categories = $catStmt->fetchAll(PDO::FETCH_ASSOC);
} catch (Throwable $e) {
  $total = 0;
  $categories = [];
}

$total_pages = max(1, (int) ceil($total / $per_page));
?>

<!DOCTYPE html>
<html lang="id">

<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Nimonspedia - Semua Produk</title>
  <link rel="stylesheet" href="../../css/fonts.css">
  <link rel="stylesheet" href="/css/buyer/dashboard.css" />
  <link rel="stylesheet" href="../../css/components/navbar.css">
  <link rel="stylesheet" href="../../css/components/pagination.css">
</head>

<body>
  <?php
  if (isset($_SESSION['role'])) {
    if ($_SESSION['role'] === 'BUYER') {
      include '../../components/navbar-buyer.php';
    } elseif ($_SESSION['role'] === 'SELLER') {
      include '../../components/navbar-seller.php';
    }
  } else {
    include '../../components/navbar-guest.php';
  }
  ?>

  <div class="container">
    <h2>Semua Produk</h2>
    <div class="db-hero">
      <img src="/assets/header-dashboard.svg" alt="Header Dashboard" loading="lazy" />
    </div>

    <button class="filter-toggle-btn" id="filter-toggle-btn">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <line x1="4" y1="6" x2="20" y2="6"></line>
        <line x1="4" y1="12" x2="20" y2="12"></line>
        <line x1="4" y1="18" x2="20" y2="18"></line>
        <circle cx="9" cy="6" r="2" fill="white"></circle>
        <circle cx="15" cy="12" r="2" fill="white"></circle>
        <circle cx="9" cy="18" r="2" fill="white"></circle>
      </svg>
      Filter & Cari
    </button>

    <div class="filter-bar">
      <input type="text" id="search-input" placeholder="Cari di Nimonspedia" />
      <div class="ms" id="category-ms" data-placeholder="Semua Kategori">
        <button type="button" class="ms-btn" aria-haspopup="listbox" aria-expanded="false">Semua Kategori</button>
        <div class="ms-menu" role="listbox" aria-multiselectable="true">
          <?php foreach ($categories as $c): ?>
            <label class="ms-item">
              <input type="checkbox" value="<?= htmlspecialchars($c['category_id']) ?>" />
              <span><?= htmlspecialchars($c['name']) ?></span>
            </label>
          <?php endforeach; ?>
        </div>
      </div>
      <input type="number" id="min-price" placeholder="Harga min" min="0" />
      <input type="number" id="max-price" placeholder="Harga max" min="0" />
      <select id="sort-select">
        <option value="stock_desc">Stok Terbanyak</option>
        <option value="newest">Terbaru</option>
        <option value="oldest">Terlama</option>
        <option value="name_asc">Nama A-Z</option>
        <option value="name_desc">Nama Z-A</option>
        <option value="price_asc">Harga Terendah</option>
        <option value="price_desc">Harga Tertinggi</option>
      </select>
    </div>

    <div id="product-list" class="product-list"></div>
    <p id="error-msg" class="error-msg"></p>
  </div>

  <div style="margin-top: 40px;">
    <?php
    echo render_pagination($page, $total_pages, '/pages/buyer/dashboard.php', [
      'per_page' => $per_page,
      'choices' => [4, 8, 12, 16]
    ]);
    ?>
  </div>

  <div class="filter-modal" id="filter-modal">
    <div class="filter-modal-content">
      <div class="filter-modal-header">
        <h3>Filter & Cari Produk</h3>
        <button class="filter-modal-close" id="filter-modal-close">&times;</button>
      </div>
      <div class="filter-modal-body">
        <div class="filter-bar">
          <input type="text" id="search-input-mobile" placeholder="Cari di Nimonspedia" />
          <div class="ms" id="category-ms-mobile" data-placeholder="Semua Kategori">
            <button type="button" class="ms-btn" aria-haspopup="listbox" aria-expanded="false">Semua Kategori</button>
            <div class="ms-menu" role="listbox" aria-multiselectable="true">
              <?php foreach ($categories as $c): ?>
                <label class="ms-item">
                  <input type="checkbox" value="<?= htmlspecialchars($c['category_id']) ?>" />
                  <span><?= htmlspecialchars($c['name']) ?></span>
                </label>
              <?php endforeach; ?>
            </div>
          </div>
          <input type="number" id="min-price-mobile" placeholder="Harga minimum" min="0" />
          <input type="number" id="max-price-mobile" placeholder="Harga maksimum" min="0" />
          <select id="sort-select-mobile">
            <option value="stock_desc">Stok Terbanyak</option>
            <option value="newest">Terbaru</option>
            <option value="oldest">Terlama</option>
            <option value="name_asc">Nama A-Z</option>
            <option value="name_desc">Nama Z-A</option>
            <option value="price_asc">Harga Terendah</option>
            <option value="price_desc">Harga Tertinggi</option>
          </select>
        </div>
      </div>
      <div class="filter-modal-footer">
        <button class="filter-reset-btn" id="filter-reset-btn">Reset</button>
        <button class="filter-apply-btn" id="filter-apply-btn">Terapkan</button>
      </div>
    </div>
  </div>

  <script type="module" src="/js/buyer/dashboard.js"></script>
  <script src="../../js/components/navbar.js"></script>
</body>

</html>