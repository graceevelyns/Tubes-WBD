<?php
require_once dirname(__DIR__, 3) . '/lib/Session.php';
require_role('BUYER');
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Detail Pesanan - Buyer</title>
    <meta name="description" content="Detail pesanan buyer - nimonspedia">
    
    <link rel="stylesheet" href="/css/buyer/orderdetail.css">
    <link rel="stylesheet" href="/css/fonts.css">
    <link rel="stylesheet" href="/css/components/navbar.css">
</head>
<body>
    <?php include '../../components/navbar-buyer.php'; ?>

    <div class="container">

        <a href="../../pages/buyer/orderhistory.php" class="back-button">
        ← Kembali ke Riwayat Pesanan
        </a>

        <h1 class="page-title">Detail Pesanan</h1>

        <div class="order-detail-card">
        <div class="order-header">
            <div class="store-info">
            <h3 id="storeName"></h3>
            <div class="order-meta">
                <span id="orderDate"></span> | <span id="orderId"></span>
            </div>
            </div>
            <span class="status-badge" id="statusBadge"></span>
        </div>

        <div id="productList"></div>

        <div class="order-total">
            <span class="total-label">Total</span>
            <span class="total-amount" id="totalAmount"></span>
        </div>

        <div class="action-buttons">
            <button class="btn btn-primary" onclick="viewDetail()">Lihat Detail</button>
            <button class="btn btn-secondary" onclick="cancelOrder()">Batalkan</button>
        </div>
        </div>

        <div class="delivery-info">
            <div class="info-row">
                <span class="info-label">Alamat:</span> <span id="address"></span>
            </div>
            <div class="info-row">
                <span class="info-label">Estimasi:</span> <span id="estimation"></span>
            </div>
        </div>

        <div class="order-timeline" id="orderTimeline"></div>
    </div>

    <div id="toast" class="toast"></div>

    <script src="..\..\js\components\navbar.js"></script>
    <script src="..\..\js\buyer\orderdetail.js"></script>
    <div class="modal" id="confirmModal">
      <div class="modal-content">
        <div class="modal-header">Konfirmasi Penerimaan</div>
        <div class="modal-body">Apakah Anda yakin telah menerima pesanan ini?</div>
        <div class="modal-footer">
          <button class="btn btn-secondary" onclick="closeConfirmModal()">Batal</button>
          <button class="btn btn-success" onclick="confirmReceipt()">Konfirmasi</button>
        </div>
      </div>
    </div>
</body>
</html>
