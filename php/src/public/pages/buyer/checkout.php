<?php
require_once __DIR__ . '/../../../../src/lib/Bootstrap.php';
require_once __DIR__ . '/../../../../src/lib/Database.php';
require_once __DIR__ . '/../../../../src/lib/Response.php';
require_once __DIR__ . '/../../../../src/lib/Session.php';
require_once __DIR__ . '/../../../../src/lib/FeatureFlagHelper.php';

use Lib\Database;
use Lib\Response;
use Lib\FeatureFlagHelper;

require_role('BUYER');

$user_id = $_SESSION['user_id'] ?? 1;
$pdo = Database::pdo();

header('Content-Type: text/html; charset=utf-8');

$featureAccess = FeatureFlagHelper::getFeatureAccess();
error_log("[Checkout] Feature access result: " . json_encode($featureAccess));
$checkoutEnabled = $featureAccess['checkoutEnabled'] ?? true;
$checkoutReason = $featureAccess['checkoutReason'] ?? null;
error_log("[Checkout] checkoutEnabled: " . ($checkoutEnabled ? 'true' : 'false'));
error_log("[Checkout] checkoutReason: " . ($checkoutReason ?? 'null'));

if (!$checkoutEnabled) {
    error_log("[Checkout] Redirecting to cart - checkout disabled");
    $_SESSION['error_message'] = $checkoutReason ?: 'Fitur checkout telah dinonaktifkan oleh admin';
    header('Location: /pages/buyer/cart.php');
    exit();
}

    $query = "SELECT name, address, balance FROM users WHERE user_id = ? AND is_deleted = FALSE LIMIT 1";
    $stmt = $pdo->prepare($query);
    $stmt->execute([$user_id]);
    $user = $stmt->fetch(PDO::FETCH_ASSOC);
    $default_address = $user['address'] ?? '';
    $user_name = $user['name'] ?? 'User';
    $balance = $user['balance'] ?? 0;
    $INT_MAX_DB = 2147483647;
    $maxTopUp = max(1, $INT_MAX_DB - (int)$balance);

?>

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Nimonspedia - Checkout</title>
    <meta name="description" content="Complete your purchase at Nimonspedia">
    <link rel="stylesheet" href="/css/buyer/checkout.css">
    <link rel="stylesheet" href="/css/fonts.css">
    <link rel="stylesheet" href="/css/components/navbar.css">
    <link rel="stylesheet" href="/css/components/toaster.css">
</head>
<body>
    <?php include '../../components/navbar-buyer.php'; ?>
    
    <main class="main-content">
        <div class="checkout-grid">
            <div class="left-column">
                <h2 class="section-title">Checkout</h2>

                <div class="card">
                    <div class="card-header">
                        <h3 class="card-title">ALAMAT PENGIRIMAN</h3>
                        <button class="change-address-btn" onclick="handleChangeAddress()">Ubah Alamat</button>
                    </div>
                    <div class="address-content">
                        <div class="address-info">
                            <div class="address-icon">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                                    <circle cx="12" cy="10" r="3"></circle>
                                </svg>
                            </div>
                            <div class="address-details">
                                <p class="address-label">Alamat - <?php echo htmlspecialchars($user_name); ?></p>
                                <p class="address-text" id="shipping-address"><?php echo htmlspecialchars($default_address); ?></p>
                            </div>
                        </div>
                    </div>
                </div>
                
                <div id="orders-container"></div>
            </div>

            <div class="right-column">
                <div class="section-header">
                    <h3>Metode Pembayaran</h3>
                </div>
                
                <div class="card">
                    <div class="payment-method">
                        <div class="payment-icon">
                            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                                <rect x="1" y="4" width="22" height="16" rx="2" ry="2"></rect>
                                <line x1="1" y1="10" x2="23" y2="10"></line>
                            </svg>
                        </div>
                        <div class="payment-details">
                            <p class="payment-name">Nimoney Balance</p>
                            <p class="payment-balance"><?php echo formatCurrency($balance); ?></p>
                            <?php
                            function formatCurrency($amount) {
                                return "Rp" . number_format($amount, 0, ',', '.');
                            }
                            ?>
                        </div>
                    </div>
                </div>
                
                <div class="section-header">
                    <h3>Ringkasan Pembayaran</h3>
                </div>

                <div class="card">
                    <input type="hidden" id="current-balance" value="<?php echo $_SESSION['balance'] ?? 0; ?>">
                    <div class="summary-row">
                        <span class="summary-label">Total Tagihan</span>
                        <span id="total-amount" class="summary-amount">Rp0</span>
                    </div>
                    <div class="summary-row">
                        <span class="summary-label">Saldo setelah checkout</span>
                        <span id="remaining-balance" class="summary-amount">Rp0</span>
                    </div>
                    <div class="summary-row" id="hidden-topup">
                        <span class="summary-label">Saldo kurang?</span>
                        <button type="button" id="open-topup-btn" class="topup-button">Top up disini</button>
                    </div>
                    
                    <button id="confirm-button" class="confirm-button">
                        Konfirmasi Pembayaran
                    </button>
                </div>
            </div>
        </div>
    </main>

    
    <div id="modal" class="modal">
        <div class="modal-content">
            <div class="modal-icon">
                <svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="#5cb85c" stroke-width="2">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                    <polyline points="22 4 12 14.01 9 11.01"></polyline>
                </svg>
            </div>
            <h2>Pembayaran Berhasil!</h2>
            <p>Pesanan Anda sedang diproses</p>
            <button id="close-modal" class="modal-button">OK</button>
        </div>
    </div>

    <div id="address-modal" class="modal">
        <div class="modal-content address-modal-content">
            <h2>Ubah Alamat Pengiriman</h2>
            <div class="address-form">
                <label for="new-address">Alamat Lengkap</label>
                <textarea id="new-address" rows="4" placeholder="Masukkan alamat pengiriman lengkap"></textarea>
            </div>
            <div class="modal-actions">
                <button id="cancel-address" class="modal-button modal-cancel">Batal</button>
                <button id="save-address" class="modal-button modal-save">Simpan</button>
            </div>
        </div>
    </div>

    <div id="topup-modal" class="nb-modal" aria-hidden="true" role="dialog">
        <div class="nb-modal-card">
            <h3 class="nb-modal-title">Top Up Balance</h3>
            <form id="topup-form" action="/api/users.php?action=topup" method="POST">
                <label for="topup-amount" class="nb-modal-label">Jumlah (Rp)</label>
                <input id="topup-amount" name="amount" type="number" min="1" step="1" placeholder="contoh: 50000" class="nb-modal-input" required max="<?= htmlspecialchars($maxTopUp) ?>">
                <input type="hidden" name="redirect" value="/pages/buyer/checkout.php">
                <p id="topup-error" class="nb-modal-error"></p>
                <div class="nb-modal-actions">
                    <button type="button" class="nb-btn" id="cancel-topup">Batal</button>
                    <button type="submit" class="nb-btn nb-primary" id="submit-topup">Top Up</button>
                </div>
            </form>
        </div>
        <button class="nb-modal-backdrop" type="button" tabindex="-1" aria-label="close"></button>
    </div>

    <div id="confirm-checkout-modal" class="modal">
        <div class="modal-content">
            <div class="modal-icon">
                <img src="/assets/confirm.svg" alt="">
            </div>
            <h2>Konfirmasi Pembayaran</h2>
            <p>Apakah Anda yakin ingin melanjutkan pembayaran?</p>
            <div class="modal-actions" style="margin-top: 20px;">
                <button id="cancel-checkout" class="modal-button modal-cancel">Batal</button>
                <button id="proceed-checkout" class="modal-button modal-save">Ya, Lanjutkan</button>
            </div>
        </div>
    </div>

    <script src="/js/components/navbar.js"></script>
    <script src="/js/components/toaster.js"></script>
    <script>
        // Pass feature flag status to JavaScript
        window.CHECKOUT_ENABLED = <?php echo json_encode($checkoutEnabled); ?>;
        window.CHECKOUT_REASON = <?php echo json_encode($checkoutReason); ?>;
    </script>
    <script src="/js/buyer/checkout.js"></script>
    <script>
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get('success')) {
            Toaster.success('Top up berhasil! Saldo telah diperbarui.');
            window.history.replaceState({}, document.title, window.location.pathname);
        }
        if (urlParams.get('error')) {
            Toaster.error(urlParams.get('error'));
            window.history.replaceState({}, document.title, window.location.pathname);
        }
    </script>
</body>
</html>
