<?php
require_once dirname(__DIR__, 3) . '/lib/Session.php';
require_role('BUYER');

$user_id = $_SESSION['user_id'];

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
</head>

<body>
  <?php include '../../components/navbar-buyer.php'; ?>

  <div class="container">
    <div class="page-title">
      <h2>Keranjang Belanja</h2>
    </div>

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

  <div id="toast" class="toast"></div>

  <script type="module" src="../../js/buyer/cart.js"></script>
  <script src="../../js/components/navbar.js"></script>
</body>
</html>
