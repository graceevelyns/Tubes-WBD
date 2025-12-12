<?php
require_once dirname(__DIR__, 3) . '/lib/Session.php';
require_once __DIR__ . '/../../components/pagination.php';
require_once dirname(__DIR__, 3) . '/lib/Database.php';
require_once dirname(__DIR__, 3) . '/lib/FeatureFlagHelper.php';
require_role('SELLER');

use Lib\Database;
use Lib\FeatureFlagHelper;

$featureAccess = FeatureFlagHelper::getFeatureAccess();
$checkoutEnabled = $featureAccess['checkoutEnabled'] ?? true;
$checkoutReason = $featureAccess['checkoutReason'] ?? null;

$page = max(1, (int) ($_GET['page'] ?? 1));
$per_page = max(1, (int) ($_GET['limit'] ?? 10));

try {
    $pdo = Database::pdo();

    $user_id = $_SESSION['user_id'] ?? 1;

    $storeStmt = $pdo->prepare("SELECT store_id FROM store WHERE user_id = ?");
    $storeStmt->execute([$user_id]);
    $store_id = $storeStmt->fetchColumn();

    if (!$store_id) {
        throw new Exception("Store not found");
    }

    $countStmt = $pdo->prepare("SELECT COUNT(*) FROM \"order\" WHERE store_id = ?");
    $countStmt->execute([$store_id]);
    $total = (int) $countStmt->fetchColumn();

} catch (Throwable $e) {
    $total = 0;
    $error_message = $e->getMessage();
}
$total_pages = max(1, (int) ceil($total / $per_page));

?>

<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Order Management - Nimonspedia</title>
    <link rel="stylesheet" href="/css/seller/order-management.css">
    <link rel="stylesheet" href="/css/fonts.css">
    <link rel="stylesheet" href="/css/components/navbar.css">
    <link rel="stylesheet" href="/css/components/pagination.css">
    <link rel="stylesheet" href="/css/components/toaster.css">

</head>
<body>

    <div class="container">
        <?php include '../../components/navbar-seller.php'; ?>

        <h2>Order Management</h2>

        <?php if (!$checkoutEnabled): ?>
        <div style="background-color: #fef2f2; border: 1px solid #fca5a5; border-radius: 8px; padding: 24px; margin-bottom: 24px;">
            <div style="display: flex; align-items: start; gap: 12px;">
                <div style="flex-shrink: 0;">
                    <svg style="width: 24px; height: 24px; color: #dc2626;" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                </div>
                <div style="flex: 1;">
                    <h3 style="color: #991b1b; font-size: 14px; font-weight: 600; margin: 0 0 8px 0;">
                        Informasi: Fitur Checkout Dinonaktifkan
                    </h3>
                    <p style="color: #7f1d1d; font-size: 14px; margin: 0; line-height: 1.5;">
                        <?php echo htmlspecialchars($checkoutReason ?: 'Fitur checkout telah dinonaktifkan oleh admin. Pembeli tidak dapat melakukan checkout dan membuat order baru saat ini.'); ?>
                    </p>
                </div>
            </div>
        </div>
        <?php endif; ?>

        <div class="filter-tabs">
            <button class="tab-btn active" data-status="all">Semua</button>
            <button class="tab-btn" data-status="waiting_approval">Waiting Approval</button>
            <button class="tab-btn" data-status="approved">Approved</button>
            <button class="tab-btn" data-status="on_delivery">On Delivery</button>
            <button class="tab-btn" data-status="received">Received</button>
            <button class="tab-btn" data-status="rejected">Rejected</button>
        </div>

        <div class="search-box">
            <input type="text" class="search-input" id="searchInput" placeholder="Cari order ID atau nama buyer">
        </div>

        <div id="order-table-container"></div>

        <div class="table-container">
            <table id="orderTable">
                <thead>
                    <tr>
                        <th>Order ID</th>
                        <th>Tanggal</th>
                        <th>Buyer</th>
                        <th>Produk</th>
                        <th>Total</th>
                        <th>Status</th>
                        <th>Aksi</th>
                    </tr>
                </thead>
                <tbody id="tableBody">
                </tbody>
            </table>
        </div>

        <div style="margin-top: 30px;">
            <?php
            echo render_pagination($page, $total_pages, '/pages/seller/order-management.php', [
            'per_page' => $per_page,
            'choices' => [4, 8, 12, 20]
            ]);
            ?>
        </div>

        </div>
    </div>

    <div class="modal" id="detailModal">
        <div class="modal-content">
            <div class="modal-header">Detail Order</div>
            <div class="modal-body" id="modalBody"></div>
            <div class="modal-footer">
                <button class="btn-close" onclick="closeModal()">Tutup</button>
            </div>
        </div>
    </div>

    <div class="modal" id="approveModal">
        <div class="modal-content">
            <div class="modal-header">Setujui Pesanan</div>
            <div class="modal-body">
                Apakah Anda yakin ingin menyetujui order <b>#<span id="approveOrderId"></span></b>?
            </div>
            <div class="modal-footer">
                <button class="btn-close" onclick="closeApproveModal()">Batal</button>
                <button class="btn-approve" onclick="approveOrder(currentOrderId)">Setujui</button>
            </div>
        </div>
    </div>

    <div class="modal" id="rejectModal">
        <div class="modal-content">
            <div class="modal-header">Tolak Pesanan</div>
            <div class="modal-body">
                <p>Masukkan alasan penolakan:</p>
                <textarea id="rejectReason" class="reject-textarea" placeholder="Alasan penolakan (wajib diisi)" required></textarea>
                <p id="rejectError" class="error-message" style="display:none;">Alasan penolakan wajib diisi</p>
            </div>
            <div class="modal-footer">
                <button class="btn-close" onclick="closeRejectModal()">Batal</button>
                <button class="btn-reject" onclick="confirmReject()">Tolak Pesanan</button>
            </div>
        </div>
    </div>

    <div class="modal" id="deliveryModal">
        <div class="modal-content">
            <div class="modal-header">Set Waktu Pengiriman</div>
            <div class="modal-body">
                <p>Masukkan estimasi waktu pengiriman:</p>
                <input type="datetime-local" id="deliveryTime" class="delivery-input" required>
                <p id="deliveryError" class="error-message" style="display:none;">Waktu pengiriman wajib diisi</p>
            </div>
            <div class="modal-footer">
                <button class="btn-close" onclick="closeDeliveryModal()">Batal</button>
                <button class="btn-approve" onclick="confirmDelivery()">Kirim Barang</button>
            </div>
        </div>
    </div>

    <div id="toast-container"></div>

    <script src="/js/components/navbar.js"></script>
    <script src="/js/components/toaster.js"></script>
    <script src="/js/seller/order-management.js"></script>
</body>
</html>