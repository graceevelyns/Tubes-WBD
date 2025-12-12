<?php
require_once dirname(__DIR__, 3) . '/lib/Session.php';
require_once dirname(__DIR__, 3) . '/lib/Database.php';
require_once dirname(__DIR__, 3) . '/lib/FeatureFlagHelper.php';

use Lib\Database;
use Lib\FeatureFlagHelper;

if (!function_exists('sanitize_html_allowlist')) {
    function sanitize_html_allowlist(string $html): string
    {
        $allowed_tags = '<p><br><ul><ol><li><b><strong><i><em><u><a><h1><h2><h3>';
        $clean = strip_tags($html, $allowed_tags);
        $clean = preg_replace('#\son\w+\s*=\s*("|\').*?\1#i', '', $clean);
        $clean = preg_replace_callback('#<a\s+([^>]+)>#i', function ($m) {
            $attrs = $m[1];
            if (preg_match('#href\s*=\s*("|\')(.*?)\1#i', $attrs, $h)) {
                $href = $h[2];
                if (preg_match('#^\s*(javascript:|data:)#i', $href)) {
                    $href = '#';
                }
                return '<a href="' . htmlspecialchars($href, ENT_QUOTES) . '" target="_blank" rel="noopener noreferrer">';
            }
            return '<a>';
        }, $clean);
        return $clean;
    }
}

function e($v)
{
    return htmlspecialchars((string) ($v ?? ''), ENT_QUOTES, 'UTF-8');
}

function rupiah($n)
{
    return 'Rp' . number_format((int) $n, 0, ',', '.');
}

$product_id = (int) ($_GET['id'] ?? 1);
$product = null;
$categories = [];
$review_stats = ['average_rating' => 0, 'review_count' => 0];
$available_auction = null;

try {
    $pdo = Database::pdo();

    $stmt = $pdo->prepare("
        SELECT
            p.product_id as id,
            p.product_name as name,
            p.price,
            p.stock,
            p.description,
            p.main_image_path,
            p.store_id,
            s.store_name,
            s.store_description,
            s.store_logo_path
        FROM product p
        JOIN store s ON p.store_id = s.store_id
        WHERE p.product_id = ? AND p.is_deleted = FALSE AND s.is_deleted = FALSE
    ");
    $stmt->execute([$product_id]);
    $result = $stmt->fetch(PDO::FETCH_ASSOC);

    if ($result) {
        $product = [
            'id' => (int) $result['id'],
            'name' => $result['name'],
            'price' => (int) $result['price'],
            'stock' => (int) $result['stock'],
            'description_html' => $result['description'] ?: '',
            'images' => [$result['main_image_path'] ?? '/assets/buyer/placeholder-produk.svg'],
            'store' => [
                'id' => (int) $result['store_id'],
                'name' => $result['store_name'] ?? 'Toko Tidak Diketahui',
                'description' => $result['store_description'] ?? 'Deskripsi toko tidak tersedia',
                'image' => $result['store_logo_path'] ?? '/assets/buyer/store-placeholder.svg'
            ]
        ];

        $catStmt = $pdo->prepare("
            SELECT c.name
            FROM category c
            JOIN category_item ci ON c.category_id = ci.category_id
            WHERE ci.product_id = ? AND c.is_deleted = FALSE
        ");
        $catStmt->execute([$product_id]);
        $categories = $catStmt->fetchAll(PDO::FETCH_COLUMN);

        $statsStmt = $pdo->prepare("
            SELECT
                COALESCE(AVG(rating), 0) as average_rating,
                COUNT(*) as review_count
            FROM product_review
            WHERE product_id = ? AND is_deleted = FALSE AND is_hidden = FALSE
        ");
        $statsStmt->execute([$product_id]);
        $review_stats = $statsStmt->fetch(PDO::FETCH_ASSOC);
        $review_stats['average_rating'] = round($review_stats['average_rating'], 1);

        $auctionStmt = $pdo->prepare("
            SELECT
                auction_id,
                status,
                start_time,
                end_time
            FROM auctions
            WHERE product_id = ?
              AND is_deleted = FALSE
              AND status IN ('scheduled', 'active')
            ORDER BY start_time ASC
            LIMIT 1
        ");
        $auctionStmt->execute([$product_id]);
        $available_auction = $auctionStmt->fetch(PDO::FETCH_ASSOC);
    }
} catch (Throwable $e) {
    error_log("Error fetching product: " . $e->getMessage());
}

if (!$product) {
    $product = [
        'id' => $product_id,
        'name' => 'Produk Tidak Ditemukan',
        'price' => 0,
        'stock' => 0,
        'description_html' => '<p>Produk yang Anda cari tidak ditemukan.</p>',
        'images' => ['/assets/buyer/placeholder-produk.svg'],
        'store' => [
            'id' => 0,
            'name' => 'Toko Tidak Diketahui',
            'description' => 'Deskripsi toko tidak tersedia',
            'image' => '/assets/buyer/store-placeholder.svg'
        ]
    ];
}

$is_logged_in_buyer = (isset($_SESSION['role']) && $_SESSION['role'] === 'BUYER');

$featureAccess = FeatureFlagHelper::getFeatureAccess();
$checkoutEnabled = $featureAccess['checkoutEnabled'] ?? true;
$checkoutReason = $featureAccess['checkoutReason'] ?? '';
?>

<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Detail Produk - <?= e($product['name']) ?></title>
    <link rel="stylesheet" href="/css/fonts.css">
    <link rel="stylesheet" href="/css/components/navbar.css">
    <link rel="stylesheet" href="/css/components/pagination.css">
    <link rel="stylesheet" href="/css/components/toaster.css">
    <link rel="stylesheet" href="/css/buyer/detailproduk.css">
</head>

<body>
    <?php
    if (isset($_SESSION['role'])) {
        if ($_SESSION['role'] === 'BUYER') {
            include '../../components/navbar-buyer.php';
        } elseif ($_SESSION['role'] === 'SELLER') {
            include '../../components/navbar-seller.php';
        }
    } else {
        include '../../components/navbar-guest.php';
    }
    ?>

    <main class="detailproduk-wrap">
        <div class="detailproduk-topbar">
            <!-- ini buat nampilin Home > Kategori > Nama Produk -->
            <div class="detailproduk-breadcrumb">
                <a href="/pages/buyer/dashboard.php">Home</a> <span>›</span>
                <?php if (!empty($categories)): ?>
                    <?php foreach ($categories as $index => $category): ?>
                        <span><?= htmlspecialchars($category) ?></span>
                        <?php if ($index < count($categories) - 1): ?>
                            <span>›</span>
                        <?php endif; ?>
                    <?php endforeach; ?>
                    <span>›</span>
                <?php endif; ?>
                <span><?= htmlspecialchars($product['name']) ?></span>
            </div>
        </div>

        <div class="detailproduk-grid">
            <!-- gambar produk -->
            <section class="detailproduk-image">
                <div class="detailproduk-media">
                    <img src="<?= htmlspecialchars($product['images'][0]) ?>"
                        alt="<?= htmlspecialchars($product['name']) ?>">
                </div>
            </section>

            <!-- detail -->
            <section class="detailproduk-content">
                <h1 class="detailproduk-title"><?= htmlspecialchars($product['name']) ?></h1>
                <div class="detailproduk-price">Rp<?= number_format((int) $product['price'], 0, ',', '.') ?></div>

                <div class="product-rating">
                    <div class="rating-stars">
                        <?php
                        $avgRating = $review_stats['average_rating'];
                        for ($i = 1; $i <= 5; $i++) {
                            if ($i <= floor($avgRating)) {
                                echo '<span class="star filled">★</span>';
                            } elseif ($i - $avgRating < 1 && $avgRating > 0) {
                                echo '<span class="star half">★</span>';
                            } else {
                                echo '<span class="star empty">★</span>';
                            }
                        }
                        ?>
                    </div>
                    <span class="rating-text"><?= $avgRating ?>/5.0 (<?= $review_stats['review_count'] ?> reviews)</span>
                </div>

                <h3 class="detailproduk-h3">Deskripsi</h3>
                <div class="detailproduk-desc-card">
                    <?= sanitize_html_allowlist($product['description_html']) ?>
                </div>

                <div class="detailproduk-store-card">
                    <div class="detailproduk-store-info">
                        <div class="detailproduk-store-image">
                            <img src="<?= htmlspecialchars($product['store']['image']) ?>"
                                alt="<?= htmlspecialchars($product['store']['name']) ?>">
                        </div>
                        <div class="detailproduk-store-details">
                            <div class="detailproduk-store-name" data-store-id="<?= (int) $product['store']['id'] ?>">
                                <?= htmlspecialchars($product['store']['name']) ?></div>
                            <div class="detailproduk-store-desc store-description">
                                <?= $product['store']['description'] ?? '' ?>
                            </div>
                        </div>
                    </div>

                    <!-- Store Actions -->
                    <div class="detailproduk-store-actions">
                        <?php if ($is_logged_in_buyer): ?>
                            <a href="/new/chat?store_id=<?= (int) $product['store']['id'] ?>"
                                class="detailproduk-store-action-btn detailproduk-chat-store-btn"
                                title="Mulai chat dengan toko ini">
                                <svg xmlns="http://www.w3.org/2000/svg" class="detailproduk-btn-icon" viewBox="0 0 24 24" fill="currentColor">
                                    <path fill-rule="evenodd" d="M4.848 2.771A49.144 49.144 0 0112 2.25c2.43 0 4.817.178 7.152.52 1.978.292 3.348 2.024 3.348 3.97v6.02c0 1.946-1.37 3.678-3.348 3.97a48.901 48.901 0 01-3.476.383.39.39 0 00-.297.17l-2.755 4.133a.75.75 0 01-1.248 0l-2.755-4.133a.39.39 0 00-.297-.17 48.9 48.9 0 01-3.476-.384c-1.978-.29-3.348-2.024-3.348-3.97V6.741c0-1.946 1.37-3.678 3.348-3.97zM6.75 8.25a.75.75 0 01.75-.75h9a.75.75 0 010 1.5h-9a.75.75 0 01-.75-.75zm.75 2.25a.75.75 0 000 1.5H12a.75.75 0 000-1.5H7.5z" clip-rule="evenodd" />
                                </svg>
                                Start Chat
                            </a>

                            <?php if ($available_auction): ?>
                                <a href="http://localhost:5173/auction/<?= (int) $available_auction['auction_id'] ?>"
                                    class="detailproduk-store-action-btn detailproduk-auction-btn"
                                    title="Lihat lelang untuk produk ini">
                                    <svg xmlns="http://www.w3.org/2000/svg" class="detailproduk-btn-icon" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M10.464 8.746c.227-.18.497-.311.786-.394v2.795a2.252 2.252 0 01-.786-.393c-.394-.313-.546-.681-.546-1.004 0-.323.152-.691.546-1.004zM12.75 15.662v-2.824c.347.085.664.228.921.421.427.32.579.686.579.991 0 .305-.152.671-.579.991a2.534 2.534 0 01-.921.42z" />
                                        <path fill-rule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25zM12.75 6a.75.75 0 00-1.5 0v.816a3.836 3.836 0 00-1.72.756c-.712.566-1.112 1.35-1.112 2.178 0 .829.4 1.612 1.113 2.178.502.4 1.102.647 1.719.756v2.978a2.536 2.536 0 01-.921-.421l-.879-.66a.75.75 0 00-.9 1.2l.879.66c.533.4 1.169.645 1.821.75V18a.75.75 0 001.5 0v-.81a4.124 4.124 0 001.821-.749c.745-.559 1.179-1.344 1.179-2.191 0-.847-.434-1.632-1.179-2.191a4.122 4.122 0 00-1.821-.75V8.354c.29.082.559.213.786.393l.415.33a.75.75 0 00.933-1.175l-.415-.33a3.836 3.836 0 00-1.719-.755V6z" clip-rule="evenodd" />
                                    </svg>
                                    Pergi ke Lelang
                                    <?php if ($available_auction['status'] === 'active'): ?>
                                        <span class="auction-badge active">Aktif</span>
                                    <?php elseif ($available_auction['status'] === 'scheduled'): ?>
                                        <span class="auction-badge scheduled">Terjadwal</span>
                                    <?php endif; ?>
                                </a>
                            <?php endif; ?>
                        <?php else: ?>
                            <a href="/pages/auth/login.php"
                                class="detailproduk-store-action-btn detailproduk-chat-store-btn"
                                title="Login untuk chat dengan toko">
                                <svg xmlns="http://www.w3.org/2000/svg" class="detailproduk-btn-icon" viewBox="0 0 24 24" fill="currentColor">
                                    <path fill-rule="evenodd" d="M4.848 2.771A49.144 49.144 0 0112 2.25c2.43 0 4.817.178 7.152.52 1.978.292 3.348 2.024 3.348 3.97v6.02c0 1.946-1.37 3.678-3.348 3.97a48.901 48.901 0 01-3.476.383.39.39 0 00-.297.17l-2.755 4.133a.75.75 0 01-1.248 0l-2.755-4.133a.39.39 0 00-.297-.17 48.9 48.9 0 01-3.476-.384c-1.978-.29-3.348-2.024-3.348-3.97V6.741c0-1.946 1.37-3.678 3.348-3.97zM6.75 8.25a.75.75 0 01.75-.75h9a.75.75 0 010 1.5h-9a.75.75 0 01-.75-.75zm.75 2.25a.75.75 0 000 1.5H12a.75.75 0 000-1.5H7.5z" clip-rule="evenodd" />
                                </svg>
                                Start Chat
                            </a>
                        <?php endif; ?>
                    </div>
                </div>
            </section>

            <!-- keranjang produk -->
            <div class="detailproduk-keranjang">
                <div class="detailproduk-box">
                    <div class="detailproduk-box-title">Atur jumlah</div>
                    <div class="detailproduk-qty-row">
                        <button type="button" id="qminus" class="detailproduk-qty-btn" aria-label="Kurangi">−</button>
                        <input id="qty" class="detailproduk-qty-input" type="number" value="1" min="1"
                            max="<?= (int) $product['stock'] ?>" inputmode="numeric">
                        <button type="button" id="qplus" class="detailproduk-qty-btn" aria-label="Tambah">+</button>
                    </div>
                    <div class="detailproduk-stok">Stok total: <b><?= (int) $product['stock'] ?></b></div>
                    <div class="detailproduk-subrow">
                        <span class="muted">Subtotal</span>
                        <span id="subtot"
                            class="detailproduk-subtot">Rp<?= number_format((int) $product['price'], 0, ',', '.') ?></span>
                    </div>

                    <?php if ($is_logged_in_buyer): ?>
                        <?php if (!$checkoutEnabled): ?>
                            <div class="detailproduk-warning" style="background-color: #fff3cd; border: 1px solid #ffc107; color: #856404; padding: 12px; border-radius: 8px; margin-bottom: 12px; font-size: 14px;">
                                Fitur checkout dinonaktifkan: <?= htmlspecialchars($checkoutReason) ?>
                            </div>
                        <?php endif; ?>
                        <div class="detailproduk-actions">
                            <button id="addcart" class="detailproduk-add-btn detailproduk-primary-btn" 
                                <?= ($product['stock'] <= 0 || !$checkoutEnabled) ? 'disabled' : '' ?>
                                <?= !$checkoutEnabled ? 'title="' . htmlspecialchars($checkoutReason) . '"' : '' ?>
                                data-product="<?= (int) $product['id'] ?>">
                                <svg class="detailproduk-btn-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M2.25 2.25a.75.75 0 000 1.5h1.386c.17 0 .318.114.362.278l2.558 9.592a3.752 3.752 0 00-2.806 3.63c0 .414.336.75.75.75h15.75a.75.75 0 000-1.5H5.378A2.25 2.25 0 017.5 15h11.218a.75.75 0 00.674-.421 60.358 60.358 0 002.96-7.228.75.75 0 00-.525-.965A60.864 60.864 0 005.68 4.509l-.232-.867A1.875 1.875 0 003.636 2.25H2.25zM3.75 20.25a1.5 1.5 0 113 0 1.5 1.5 0 01-3 0zM16.5 20.25a1.5 1.5 0 113 0 1.5 1.5 0 01-3 0z" />
                                </svg>
                                Tambah ke Keranjang
                            </button>
                            <a href="/new/chat?store_id=<?= (int) $product['store']['id'] ?>&product_id=<?= (int) $product['id'] ?>"
                                class="detailproduk-chat-btn detailproduk-secondary-btn"
                                title="Chat dengan penjual tentang produk ini">
                                <svg class="detailproduk-btn-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
                                    <path fill-rule="evenodd" d="M4.848 2.771A49.144 49.144 0 0112 2.25c2.43 0 4.817.178 7.152.52 1.978.292 3.348 2.024 3.348 3.97v6.02c0 1.946-1.37 3.678-3.348 3.97a48.901 48.901 0 01-3.476.383.39.39 0 00-.297.17l-2.755 4.133a.75.75 0 01-1.248 0l-2.755-4.133a.39.39 0 00-.297-.17 48.9 48.9 0 01-3.476-.384c-1.978-.29-3.348-2.024-3.348-3.97V6.741c0-1.946 1.37-3.678 3.348-3.97zM6.75 8.25a.75.75 0 01.75-.75h9a.75.75 0 010 1.5h-9a.75.75 0 01-.75-.75zm.75 2.25a.75.75 0 000 1.5H12a.75.75 0 000-1.5H7.5z" clip-rule="evenodd" />
                                </svg>
                                Chat Penjual
                            </a>
                        </div>
                        <div id="loading" class="detailproduk-loading" aria-live="polite" style="display:none;">Memproses…
                        </div>
                    <?php else: ?>
                        <a class="detailproduk-add disabled" aria-disabled="true">+ Keranjang</a>
                        <div class="detailproduk-helper">Login untuk menambahkan ke keranjang. <a
                                href="/pages/auth/login.php">Masuk</a></div>
                    <?php endif; ?>
                </div>
            </div>
        </div>

        <div class="reviews-section">
            <h2 class="reviews-title">Customer Reviews</h2>
            <div id="reviewsContainer" class="reviews-container">
                <div class="loading-reviews">Loading reviews...</div>
            </div>
            <div id="reviewsPagination" class="reviews-pagination"></div>
        </div>
    </main>
    <script>
        window.PRODUCT_ID = <?= (int) $product['id'] ?>;
        window.PRODUCT_PRICE = <?= (int) $product['price'] ?>;
        window.PRODUCT_STOCK = <?= (int) $product['stock'] ?>;
    </script>
    <script src="/js/components/toaster.js"></script>
    <script src="/js/components/navbar.js"></script>
    <script src="/js/buyer/detailproduk.js"></script>
</body>

</html>