<?php
require_once dirname(__DIR__, 3) . '/lib/Session.php';
require_once __DIR__ . '/../../components/pagination.php';
require_once dirname(__DIR__, 3) . '/lib/Database.php';
require_role('SELLER');

use Lib\Database;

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

</head>
<body>

    <div class="container">
        <?php include '../../components/navbar-seller.php'; ?>
        
        <h2>Order Management</h2>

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
            'choices' => [10, 20, 30, 50]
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

    <script src="/js/seller/order-management.js"></script>
</body>
</html>