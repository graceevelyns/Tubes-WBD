<?php
require_once dirname(__DIR__, 2) . '/lib/Session.php';
$buyer_name = $_SESSION['user_name'] ?? 'User';
$balance = (int) ($_SESSION['balance'] ?? 0);
$cart_count = (int) ($_SESSION['cart_count'] ?? 0);
?>

<nav class="nb">
    <a class="nb-logo" href="/pages/buyer/dashboard.php">
        <img src="/assets/logo.svg" alt="nimonspedia logo">
    </a>

    <div class="nb-right">
        <a class="nb-cart" href="/pages/buyer/cart.php" aria-label="cart">
            <img src="/assets/cart.svg" alt="cart icon">
            <?php if ($cart_count > 0): ?>
                <span class="nb-cart-badge" aria-label="items in cart">
                    <?= htmlspecialchars($cart_count) ?>
                </span>
            <?php endif; ?>
        </a>

        <button class="nb-btn" id="nb-balance-btn" type="button" aria-haspopup="dialog" aria-controls="nb-topup-modal">
            Balance: Rp <span id="nb-balance-amount"><?= number_format($balance, 0, ',', '.') ?></span>
        </button>

        <div class="nb-dropdown">
            <button class="nb-btn" id="nb-user-btn" type="button" aria-expanded="false" aria-controls="nb-menu">
                <?= htmlspecialchars($buyer_name) ?>
                <img src="/assets/dropdown.svg" alt="dropdown icon">
            </button>
            <div class="nb-menu" id="nb-menu" role="menu">
                <a role="menuitem" href="/pages/buyer/profile.php">Profile</a>
                <a role="menuitem" href="/pages/buyer/order-history.php">Order History</a>
                <a role="menuitem" href="/pages/buyer/dashboard.php" onclick="handleLogout(event)">Logout</a>
            </div>
        </div>
    </div>
</nav>

<div id="nb-topup-modal" class="nb-modal" aria-hidden="true" role="dialog" aria-labelledby="nb-topup-title">
    <div class="nb-modal-card">
        <h3 id="nb-topup-title" class="nb-modal-title">Top Up Balance</h3>
        <form id="nb-topup-form">
            <label for="nb-topup-amount" class="nb-modal-label">Jumlah (Rp)</label>
            <input id="nb-topup-amount" name="amount" type="number" min="1" step="1" placeholder="contoh: 50000"
                class="nb-modal-input" required>
            <p class="nb-modal-hint">Masukkan jumlah yang diinginkan</p>
            <div class="nb-modal-actions">
                <button type="button" class="nb-btn" id="nb-topup-cancel">Batal</button>
                <button type="submit" class="nb-btn nb-primary" id="nb-topup-submit">Top Up</button>
            </div>
            <p id="nb-topup-error" class="nb-modal-error" aria-live="polite"></p>
        </form>
    </div>
    <button class="nb-modal-backdrop" tabindex="-1" aria-label="close"></button>
</div>

<div class="nb-bottom-nav">
    <a class="nb-bottom-item" href="/pages/buyer/dashboard.php" aria-label="Home">
        <img src="/assets/home.svg" alt="Home">
        <span>Home</span>
    </a>

    <a class="nb-bottom-item" href="/pages/buyer/cart.php" aria-label="Cart">
        <div style="position: relative;">
            <img src="/assets/cart.svg" alt="Cart">
            <?php if ($cart_count > 0): ?>
                <span class="nb-cart-badge" aria-label="items in cart">
                    <?= htmlspecialchars($cart_count) ?>
                </span>
            <?php endif; ?>
        </div>
        <span>Cart</span>
    </a>
</div>