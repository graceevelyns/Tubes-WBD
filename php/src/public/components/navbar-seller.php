<?php
if (session_status() === PHP_SESSION_NONE)
    session_start();
$seller_name = $_SESSION['store_name'] ?? $_SESSION['user_name'] ?? 'Seller';
$balance = isset($_SESSION['balance']) ? (int) $_SESSION['balance'] : null;
?>

<nav class="nb">
    <a class="nb-logo" href="/pages/seller/dashboard-seller.php">
        <img src="/assets/logo.svg" alt="nimonspedia logo">
    </a>

    <div class="nb-right">
        <a class="nb-link" href="/pages/seller/dashboard.php" aria-label="Dashboard">Dashboard</a>
        <a class="nb-link" href="/pages/seller/product-management.php" aria-label="Produk">Produk</a>
        <a class="nb-link" href="/pages/seller/order-management.php" aria-label="Orders">Orders</a>

        <?php if ($balance !== null): ?>
            <span class="nb-btn nb-balance-label">
                Balance: Rp<?= number_format($balance, 0, ',', '.') ?>
            </span>
        <?php endif; ?>

        <a class="nb-link" href="#" onclick="handleLogout(event)" aria-label="Logout">Logout</a>
    </div>
</nav>