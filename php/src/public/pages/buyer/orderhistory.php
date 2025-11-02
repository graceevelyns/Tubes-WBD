<?php
require_once dirname(__DIR__, 3) . '/lib/Session.php';
require_role('BUYER');
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Riwayat Pesanan - Nimonspedia</title>
    <meta name="description" content="Kelola dan lacak riwayat pesanan Anda di Nimonspedia">
    
    <link rel="stylesheet" href="/css/buyer/orderhistory.css">
    <link rel="stylesheet" href="/css/fonts.css">
    <link rel="stylesheet" href="/css/components/navbar.css">
</head>
<body>
    <?php include '../../components/navbar-buyer.php'; ?>

    <main class="container">
        <h1>Riwayat Pesanan</h1>

        <div class="filters">
            <div class="search-container">
                <svg class="search-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
                </svg>
                <input 
                    type="text" 
                    id="searchInput" 
                    class="search-input" 
                    placeholder="Cari transaksi"
                >
            </div>
            <select id="statusFilter" class="status-select">
                <option value="all">Semua Status</option>
                <option value="waiting_approval">Waiting Approval</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="on_delivery">On Delivery</option>
                <option value="received">Received</option>
            </select>
        </div>

        <div id="ordersContainer"></div>
    </main>
    <script src="../../js/components/navbar.js"></script>
    <script src="../../js/buyer/orderhistory.js"></script>
</body>
</html>