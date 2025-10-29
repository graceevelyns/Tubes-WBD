<?php
if (session_status() === PHP_SESSION_NONE)
    session_start();
?>

<nav class="nb">
    <a class="nb-logo" href="/product-discovery.php">
        <img src="/assets/logo.svg" alt="nimonspedia logo">
    </a>

    <div class="nb-right">
        <a class="nb-link" href="/pages/auth/login.html" aria-label="Masuk">Masuk</a>
        <a class="nb-link" href="/pages/auth/register.html" aria-label="Daftar">Daftar</a>
    </div>
</nav>