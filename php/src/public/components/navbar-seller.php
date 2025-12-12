<?php
require_once dirname(__DIR__, 2) . '/lib/Session.php';
require_once dirname(__DIR__, 2) . '/lib/FeatureFlagHelper.php';
use Lib\FeatureFlagHelper;

$seller_name = $_SESSION['store_name'] ?? $_SESSION['user_name'] ?? 'Seller';
$balance = isset($_SESSION['balance']) ? (int) $_SESSION['balance'] : null;
$featureAccess = FeatureFlagHelper::getFeatureAccess();
$auctionEnabled = $featureAccess['auctionEnabled'] ?? true;
$chatEnabled = $featureAccess['chatEnabled'] ?? true;
?>

<nav class="nb">
    <a class="nb-logo" href="/pages/seller/dashboard.php">
        <img src="/assets/logo.svg" alt="nimonspedia logo">
    </a>

    <div class="nb-right">
        <a class="nb-link" href="/pages/seller/dashboard.php" aria-label="Dashboard">Dashboard</a>
        <a class="nb-link" href="/pages/seller/product-management.php" aria-label="Produk">Produk</a>
        <a class="nb-link" href="/pages/seller/order-management.php" aria-label="Orders">Orders</a>
        <?php if ($auctionEnabled): ?>
            <a class="nb-link" href="/new/auction" aria-label="Auction">Auction</a>
        <?php endif; ?>
        <?php if ($chatEnabled): ?>
            <a class="nb-link" href="/new/chat" aria-label="Chat">Chat</a>
        <?php endif; ?>

        <?php if ($balance !== null): ?>
            <span class="nb-btn nb-balance-label">
                Balance: Rp<?= number_format($balance, 0, ',', '.') ?>
            </span>
        <?php endif; ?>

        <a class="nb-link" href="#" onclick="handleLogout(event)" aria-label="Logout">Logout</a>
    </div>
</nav>

<div class="nb-bottom-nav">
    <a class="nb-bottom-item" href="/pages/seller/dashboard.php" aria-label="Dashboard">
        <img src="/assets/home.svg" alt="">
        <span>Dashboard</span>
    </a>

    <a class="nb-bottom-item" href="/pages/seller/product-management.php" aria-label="Products">
        <img src="/assets/products.svg" alt="">
        <span>Products</span>
    </a>

    <a class="nb-bottom-item" href="/pages/seller/order-management.php" aria-label="Orders">
        <img src="/assets/delivery.svg" alt="">
        <span>Orders</span>
    </a>

    <?php if ($auctionEnabled): ?>
        <a class="nb-bottom-item" href="/new/auction" aria-label="Auction">
            <img src="/assets/cart.svg" alt="">
            <span>Auction</span>
        </a>
    <?php endif; ?>

    <div class="nb-bottom-dropdown">
        <button class="nb-bottom-item" id="nb-menu-btn-mobile" type="button" aria-expanded="false" aria-controls="nb-seller-menu-mobile" style="background: transparent; border: none; cursor: pointer;">
            <img src="/assets/profilesvg.svg" alt="menu icon">
            <span>Menu</span>
        </button>
        <div class="nb-menu" id="nb-seller-menu-mobile" role="menu">
            <?php if ($balance !== null): ?>
                <a role="menuitem" style="pointer-events: none; opacity: 0.7;">Balance: Rp<?= number_format($balance, 0, ',', '.') ?></a>
            <?php endif; ?>
            <a role="menuitem" href="#" onclick="handleLogout(event)">Logout</a>
        </div>
    </div>
</div>
