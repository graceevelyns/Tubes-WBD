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

    <div class="filter-bar">
      <input type="text" id="search-input" placeholder="Cari di Nimonspedia" />
      <select id="category-select">
        <option value="">Semua Kategori</option>
        <?php foreach ($categories as $c): ?>
          <option value="<?= htmlspecialchars($c['category_id']) ?>">
            <?= htmlspecialchars($c['name']) ?>
          </option>
        <?php endforeach; ?>
      </select>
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

  <script type="module" src="/js/buyer/dashboard.js"></script>
  <script src="../../js/components/navbar.js"></script>
</body>

</html>