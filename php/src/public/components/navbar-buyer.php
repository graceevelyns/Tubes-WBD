<?php
require_once __DIR__ . '/../../lib/Bootstrap.php';
require_once __DIR__ . '/../../lib/Database.php';
require_once __DIR__ . '/../../lib/Response.php';
require_once dirname(__DIR__, 2) . '/lib/Session.php';
require_once dirname(__DIR__, 2) . '/lib/FeatureFlagHelper.php';

use Lib\Database;
use Lib\FeatureFlagHelper;

$pdo = Database::pdo();

$buyer_name = $_SESSION['user_name'];
$balance = (int) $_SESSION['balance'];
$INT_MAX_DB = 2147483647;
$maxTopUp = max(1, $INT_MAX_DB - $balance);

$featureAccess = FeatureFlagHelper::getFeatureAccess();
$checkoutEnabled = $featureAccess['checkoutEnabled'] ?? true;

$cart_sql = "SELECT COUNT(*) as cart_count FROM cart_item WHERE buyer_id = ? and is_deleted = FALSE;";
$cart_stmt = $pdo->prepare($cart_sql);
$cart_stmt->execute([$_SESSION['user_id']]);
$cart_result = $cart_stmt->fetch();
$cart_count = (int) $cart_result['cart_count'];
?>

<nav class="nb">
    <a class="nb-logo" href="/pages/buyer/dashboard.php">
        <img src="/assets/logo.svg" alt="nimonspedia logo">
    </a>

    <div class="nb-right">
        <a class="nb-link" href="/new/auction" aria-label="Auction">Auction</a>
        <a class="nb-link" href="/new/chat" aria-label="Chat">Chat</a>


        <?php if ($checkoutEnabled): ?>
        <a class="nb-cart" href="/pages/buyer/cart.php" aria-label="cart">
            <img src="/assets/cart.svg" alt="cart icon">
            <?php if ($cart_count > 0): ?>
                <span class="nb-cart-badge" aria-label="items in cart">
                    <?= htmlspecialchars($cart_count) ?>
                </span>
            <?php endif; ?>
        </a>
        <?php else: ?>
        <div class="nb-cart" style="opacity: 0.5; cursor: not-allowed;" title="Fitur checkout dinonaktifkan" aria-label="cart disabled">
            <img src="/assets/cart.svg" alt="cart icon">
        </div>
        <?php endif; ?>

        <button class="nb-btn" id="nb-balance-btn" type="button" aria-haspopup="dialog" aria-controls="nb-topup-modal">
            Balance: Rp <span id="nb-balance-amount"><?= number_format($balance, 0, ',', '.') ?></span>
        </button>

        <div class="nb-desktop-dropdown">
            <button class="nb-link" id="nb-menu-btn-desktop" type="button" aria-expanded="false" aria-controls="nb-buyer-menu-desktop">
                Profile
            </button>
            <div class="nb-menu" id="nb-buyer-menu-desktop" role="menu">
                <a role="menuitem" href="/pages/buyer/profile.php">Profile</a>
                <a role="menuitem" href="/pages/buyer/orderhistory.php">Order History</a>
                <a role="menuitem" href="#" onclick="handleLogout(event)">Logout</a>
            </div>
        </div>
    </div>
</nav>

<div class="nb-bottom-nav">
    <a class="nb-bottom-item" href="/pages/buyer/dashboard.php" aria-label="Home">
        <img src="/assets/home.svg" alt="home">
        <span>Home</span>
    </a>

    <a class="nb-bottom-item" href="/new/auction" aria-label="Auction">
        <img src="/assets/cart.svg" alt="auction">
        <span>Auction</span>
    </a>

    <?php if ($checkoutEnabled): ?>
    <a class="nb-bottom-item nb-cart-mobile" href="/pages/buyer/cart.php" aria-label="Cart">
        <img src="/assets/cart.svg" alt="cart icon">
        <?php if ($cart_count > 0): ?>
            <span class="nb-cart-badge-mobile" aria-label="items in cart">
                <?= htmlspecialchars($cart_count) ?>
            </span>
        <?php endif; ?>
        <span>Cart</span>
    </a>
    <?php else: ?>
    <div class="nb-bottom-item" style="opacity: 0.5; cursor: not-allowed;" title="Fitur checkout dinonaktifkan">
        <img src="/assets/cart.svg" alt="cart icon">
        <span>Cart</span>
    </div>
    <?php endif; ?>

    <div class="nb-bottom-dropdown">
        <button class="nb-bottom-item" id="nb-menu-btn-mobile" type="button" aria-expanded="false" aria-controls="nb-buyer-menu-mobile" style="background: transparent; border: none; cursor: pointer;">
            <img src="/assets/profilesvg.svg" alt="menu icon">
            <span>Profile</span>
        </button>
        <div class="nb-menu" id="nb-buyer-menu-mobile" role="menu">
            <a role="menuitem" href="/pages/buyer/profile.php">Profile</a>
            <a role="menuitem" href="/pages/buyer/orderhistory.php">Order History</a>
            <a role="menuitem" href="#" onclick="handleLogout(event)">Logout</a>
        </div>
    </div>
</div>

<div id="nb-topup-modal" class="nb-modal" aria-hidden="true" role="dialog" aria-labelledby="nb-topup-title">
    <div class="nb-modal-card">
        <h3 class="nb-modal-title">Top Up Balance</h3>

        <form action="/api/users.php?action=topup" method="POST">
            <label for="nb-topup-amount" class="nb-modal-label">Jumlah (Rp)</label>
            <input id="nb-topup-amount" name="amount" type="number" min="1" step="1" placeholder="contoh: 50000"
                class="nb-modal-input" required max="<?= htmlspecialchars($maxTopUp) ?>">
            <div class="nb-modal-actions">
                <button type="button" class="nb-btn" id="nb-topup-cancel">Batal</button>
                <button type="submit" class="nb-btn nb-primary" id="nb-topup-submit">Top Up</button>
            </div>

            <?php if (isset($_GET['success'])): ?>
                <p class="nb-modal-success">Top up berhasil! Saldo diperbarui.</p>
            <?php elseif (isset($_GET['error'])): ?>
                <p class="nb-modal-error"><?= htmlspecialchars($_GET['error']) ?></p>
            <?php endif; ?>
        </form>
    </div>
    <button class="nb-modal-backdrop" tabindex="-1" aria-label="close"></button>
</div>
