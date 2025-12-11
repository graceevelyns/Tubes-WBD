<?php
require_once dirname(__DIR__, 3) . '/lib/Session.php';
require_once dirname(__DIR__, 3) . '/lib/Database.php';

use Lib\Database;

require_role('SELLER');

$user_id = $_SESSION['user_id'];

try {
  $pdo = Database::pdo();
  $stmt = $pdo->prepare("SELECT store.*, users.email as user_email, users.address AS user_address FROM store JOIN users ON store.user_id = users.user_id WHERE store.user_id = ? AND store.is_deleted = FALSE LIMIT 1");
  $stmt->execute([$user_id]);
  $store = $stmt->fetch(PDO::FETCH_ASSOC);
  
  $prefStmt = $pdo->prepare('SELECT chat_enabled, auction_enabled, order_enabled FROM push_preferences WHERE user_id = ?');
  $prefStmt->execute([$user_id]);
  $preferences = $prefStmt->fetch(PDO::FETCH_ASSOC) ?: [
    'chat_enabled' => true,
    'auction_enabled' => true,
    'order_enabled' => true
  ];
} catch (Throwable $e) {
  $store = null;
  $preferences = [
    'chat_enabled' => true,
    'auction_enabled' => true,
    'order_enabled' => true
  ];
}
?>

<!DOCTYPE html>
<html lang="id">

<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Dashboard Penjual - <?= htmlspecialchars($store['store_name']) ?></title>
  <link href="https://cdn.quilljs.com/1.3.6/quill.snow.css" rel="stylesheet">
  <link rel="stylesheet" href="../../css/fonts.css">
  <link rel="stylesheet" href="/css/seller/dashboard.css" />
  <link rel="stylesheet" href="../../css/components/navbar.css">
</head>

<body>
  <?php include '../../components/navbar-seller.php'; ?>

  <div class="seller-container">
    <h2>Informasi Toko</h2>

    <div class="store-info" id="store-info">
      <img id="store-logo" src="<?= htmlspecialchars($store['store_logo_path'] ?? '/assets/minion.jpg') ?>"
        alt="Logo Toko" class="store-logo" />

      <div class="store-details">
        <h3 id="store-name"><?= htmlspecialchars($store['store_name'] ?? 'Toko Tidak Ditemukan') ?></h3>
        <div id="store-desc" class="store-description"><?= $store['store_description'] ?? 'Belum ada deskripsi toko.' ?></div>
        <p><small id="store-email"><?= htmlspecialchars($store['user_email'] ?? 'email@toko.com') ?></small></p>
        <p><small id="store-address"><?= htmlspecialchars($store['user_address'] ?? '-') ?></small></p>
      </div>

      <div class="store-actions">
        <button class="btn-edit" id="ubah-profil">Pengaturan</button>
      </div>
    </div>

    <div class="store-info-edit" id="store-edit" style="display: none;">
      <form id="edit-store-form" enctype="multipart/form-data">
        <div class="edit-layout">
          <div class="logo-edit-section">
            <div class="logo-preview-wrapper">
              <img id="logo-preview" src="<?= htmlspecialchars($store['store_logo_path'] ?? '/assets/minion.jpg') ?>"
                alt="Logo Preview" class="store-logo" />
              <div class="logo-overlay" onclick="document.getElementById('store-logo-input').click()">
                <img src="/assets/seller/camera.svg" alt="camera">
                <span>Ubah Logo</span>
              </div>
            </div>
            <input type="file" id="store-logo-input" name="store_logo" accept="image/*" style="display: none;" />
          </div>

          <div class="form-edit-section">
            <div class="form-group">
              <label for="store_name">Nama Toko</label>
              <input type="text" id="store_name" name="store_name" value="<?= htmlspecialchars($store['store_name']) ?>"
                required />
            </div>

            <div class="form-group">
              <label for="store_description_editor">Deskripsi Toko</label>
              <div id="store_description_editor"></div>
              <input type="hidden" id="store_description" name="store_description" />
            </div>

            <div class="form-group">
              <label for="email">Email Toko</label>
              <input type="email" id="email" name="email" value="<?= htmlspecialchars($store['user_email'])  ?>" readonly
                required />
            </div>

            <div class="form-group">
              <label for="address">Alamat Lengkap</label>
              <textarea id="address" name="address" rows="3"><?= htmlspecialchars($store['user_address']) ?></textarea>
            </div>

            <div class="form-group">
              <h4 style="margin: 20px 0 10px 0; font-size: 16px; color: #333;">Pengaturan Notifikasi</h4>
              <p style="margin: 0 0 15px 0; font-size: 13px; color: #666;">Atur preferensi notifikasi untuk berbagai aktivitas</p>
              
              <div class="notif-preferences">
                <label class="notif-switch">
                  <input type="checkbox" name="chat_enabled" value="1" <?= $preferences['chat_enabled'] ? 'checked' : '' ?>>
                  <span class="notif-slider"></span>
                  <span class="notif-label">
                    <strong>Notifikasi Chat</strong>
                    <small>Terima notifikasi untuk pesan chat baru</small>
                  </span>
                </label>

                <label class="notif-switch">
                  <input type="checkbox" name="auction_enabled" value="1" <?= $preferences['auction_enabled'] ? 'checked' : '' ?>>
                  <span class="notif-slider"></span>
                  <span class="notif-label">
                    <strong>Notifikasi Auction</strong>
                    <small>Terima notifikasi untuk update lelang</small>
                  </span>
                </label>

                <label class="notif-switch">
                  <input type="checkbox" name="order_enabled" value="1" <?= $preferences['order_enabled'] ? 'checked' : '' ?>>
                  <span class="notif-slider"></span>
                  <span class="notif-label">
                    <strong>Notifikasi Pesanan</strong>
                    <small>Terima notifikasi untuk pesanan masuk</small>
                  </span>
                </label>
              </div>
            </div>

            <div class="edit-actions">
              <button type="button" class="btn-cancel" id="batal-edit">Batal</button>
              <button type="submit" class="btn-save">
                <span class="btn-text">Simpan</span>
                <span class="btn-loading" style="display: none;">
                  <span class="spinner"></span> Menyimpan...
                </span>
              </button>
            </div>
          </div>
        </div>
      </form>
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
      <button onclick="location.href='/pages/seller/order-management.php'">Lihat Orderan</button>
      <button onclick="location.href='/pages/seller/add-product.php'">Tambah Produk Baru</button>
      <button id="export-csv-btn" class="btn-export">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
          <polyline points="7 10 12 15 17 10"></polyline>
          <line x1="12" y1="15" x2="12" y2="3"></line>
        </svg>
        Export Performance (CSV)
      </button>
    </div>
  </div>

  <script src="https://cdn.quilljs.com/1.3.6/quill.js"></script>
  <script>
    window.STORE_DESCRIPTION = <?= json_encode($store['store_description'] ?? '') ?>;
  </script>
  <script type="module" src="/js/seller/dashboard.js"></script>
  <script src="../../js/components/navbar.js"></script>
</body>

</html>