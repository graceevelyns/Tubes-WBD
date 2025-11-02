<?php
if (session_status() === PHP_SESSION_NONE)
    session_start();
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

        <button class="nb-btn" id="nb-balance-btn" type="button" aria-haspopup="dialog">
            Balance: Rp<span id="nb-balance-amount"><?= number_format($balance, 0, ',', '.') ?></span>
        </button>

        <div class="nb-dropdown">
            <button class="nb-btn" id="nb-user-btn" type="button" aria-expanded="false" aria-controls="nb-menu">
                <?= htmlspecialchars($buyer_name) ?>
                <img src="/assets/dropdown.svg" alt="dropdown icon">
            </button>
            <div class="nb-menu" id="nb-menu" role="menu">
                <a role="menuitem" href="/pages/buyer/profile.php">Profile</a>
                <a role="menuitem" href="/pages/buyer/order-history.php">Order History</a>
                <a role="menuitem" href="/pages/auth/login.html" onclick="handleLogout(event)">Logout</a>
            </div>
        </div>
    </div>
</nav>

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