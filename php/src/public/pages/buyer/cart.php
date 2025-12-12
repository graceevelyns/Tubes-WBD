<?php
require_once dirname(__DIR__, 3) . '/lib/Session.php';
require_once dirname(__DIR__, 3) . '/lib/FeatureFlagHelper.php';

use Lib\FeatureFlagHelper;

require_role('BUYER');

$user_id = $_SESSION['user_id'];

// Check feature flags
$featureAccess = FeatureFlagHelper::getFeatureAccess();
$checkoutEnabled = $featureAccess['checkoutEnabled'] ?? true;
$checkoutReason = $featureAccess['checkoutReason'] ?? null;

?>

<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Nimonspedia - Keranjang Belanja</title>
  <meta name="description" content="Keranjang belanja Anda di Nimonspedia - Lihat dan lakukan checkout untuk barang yang dipilih.">

  <link rel="stylesheet" href="/css/fonts.css">
  <link rel="stylesheet" href="/css/buyer/cart.css">
  <link rel="stylesheet" href="/css/components/navbar.css">
  <link rel="stylesheet" href="/css/components/toaster.css">
</head>

<body>
  <?php include '../../components/navbar-buyer.php'; ?>

  <div class="container">
    <div class="page-title">
      <h2>Keranjang Belanja</h2>
    </div>

    <?php if (!$checkoutEnabled): ?>
    <div style="background-color: #fef2f2; border: 1px solid #fca5a5; border-radius: 8px; padding: 24px; margin-bottom: 24px;">
      <div style="display: flex; align-items: start; gap: 12px;">
        <div style="flex-shrink: 0;">
          <svg style="width: 24px; height: 24px; color: #dc2626;" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <div style="flex: 1;">
          <h3 style="color: #991b1b; font-size: 14px; font-weight: 600; margin: 0 0 8px 0;">
            Fitur Checkout Dinonaktifkan
          </h3>
          <p style="color: #7f1d1d; font-size: 14px; margin: 0; line-height: 1.5;">
            <?php echo htmlspecialchars($checkoutReason ?: 'Fitur checkout telah dinonaktifkan oleh admin. Anda tidak dapat melakukan checkout saat ini.'); ?>
          </p>
        </div>
      </div>
    </div>
    <?php endif; ?>

    <div id="cart-vendors" class="vendors-container"></div>

    <div class="cart-summary">
      <div class="summary-row">
        <span class="summary-label">Total Barang</span>
        <span id="total-items" class="summary-value">0</span>
      </div>

      <div class="summary-row total-row">
        <span class="summary-total-label">Total Harga</span>
        <span id="total-price" class="summary-total-price">Rp0</span>
      </div>

      <button id="checkout-btn" class="checkout-button">Checkout</button>
    </div>
  </div>

  <div id="delete-modal" class="modal">
    <div class="modal-content">
      <h3 class="modal-title">Konfirmasi Hapus</h3>
      <p class="modal-text">Apakah Anda yakin ingin menghapus item ini dari keranjang?</p>
      <div class="modal-actions">
        <button id="delete-cancel" class="modal-btn modal-btn-secondary">Batal</button>
        <button id="delete-confirm" class="modal-btn modal-btn-danger">Hapus</button>
      </div>
    </div>
  </div>

  <script src="../../js/components/toaster.js"></script>
  <script>
    // Pass feature flag status to JavaScript
    window.CHECKOUT_ENABLED = <?php echo json_encode($checkoutEnabled); ?>;
    window.CHECKOUT_REASON = <?php echo json_encode($checkoutReason); ?>;

    // Show error message if redirected from checkout
    <?php if (isset($_SESSION['error_message'])): ?>
      window.addEventListener('DOMContentLoaded', function() {
        window.Toaster?.error(<?php echo json_encode($_SESSION['error_message']); ?>);
      });
      <?php unset($_SESSION['error_message']); ?>
    <?php endif; ?>
  </script>
  <script type="module" src="../../js/buyer/cart.js"></script>
  <script src="../../js/components/navbar.js"></script>
</body>
</html>
