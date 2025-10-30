<?php
if (session_status() === PHP_SESSION_NONE) {
  session_start();
}
require_once dirname(__DIR__, 3) . '/lib/Database.php';

use Lib\Database;

$user_id = $_SESSION['user_id'] ?? 1;
try {
  $pdo = Database::pdo();
  $stmt = $pdo->prepare("SELECT * FROM store WHERE user_id = ?");
  $stmt->execute([$user_id]);
  $store = $stmt->fetch(PDO::FETCH_ASSOC);
} catch (Throwable $e) {
  $store = null;
}
?>

<!DOCTYPE html>
<html lang="id">

<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Dashboard Penjual - <?= htmlspecialchars($store['store_name']) ?></title>
  <link rel="stylesheet" href="../../css/fonts.css">
  <link rel="stylesheet" href="/css/seller/dashboard.css" />
  <link rel="stylesheet" href="../../css/components/navbar.css">
</head>

<body>
  <?php include '../../components/navbar-seller.php'; ?>

  <div class="seller-container">
    <h2>Informasi Toko</h2>

    <div class="store-info">
      <img src="<?= htmlspecialchars($store['store_logo_path'] ?? '/assets/minion.jpg') ?>" alt="Logo Toko"
        class="store-logo" />
      <div class="store-details">
        <h3><?= htmlspecialchars($store['store_name'] ?? 'Toko Tidak Ditemukan') ?></h3>
        <p><?= htmlspecialchars($store['store_description'] ?? 'Belum ada deskripsi toko.') ?></p>
        <p><small><?= htmlspecialchars($store['email'] ?? 'email@toko.com') ?> | +62 812-3456-7890</small></p>
      </div>
      <div class="store-actions">
        <button class="btn-edit">Ubah</button>
      </div>
    </div>

    <h2>Statistik Toko</h2>
    <div class="store-stats" id="store-stats">
      <div class="stat-card"><span>Total Produk Unik</span>
        <h3 id="total-products">-</h3>
      </div>
      <div class="stat-card"><span>Pending Orders</span>
        <h3 id="pending-orders">-</h3>
      </div>
      <div class="stat-card"><span>Produk Stok Menipis</span>
        <h3 id="low-stock">-</h3>
      </div>
      <div class="stat-card"><span>Total Pendapatan</span>
        <h3 id="total-revenue">Rp-</h3>
      </div>
    </div>

    <h2>Aksi</h2>
    <div class="store-actions-grid">
      <button onclick="location.href='/pages/seller/product-management.php'">Kelola Produk</button>
      <button onclick="location.href='/pages/seller/orders-management.php'">Lihat Orderan</button>
      <button onclick="location.href='/pages/seller/add-product.php'">Tambah Produk Baru</button>
    </div>
  </div>

  <script type="module" src="/js/seller/dashboard.js"></script>
  <script src="../../js/components/navbar.js"></script>
</body>

</html>