<?php
require_once dirname(__DIR__, 3) . '/lib/Session.php';
require_once dirname(__DIR__, 3) . '/lib/Database.php';

use Lib\Database;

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

                    <!-- add keranjang cuma bisa kalo udah login -->
                    <?php if ($is_logged_in_buyer): ?>
                        <button id="addcart" class="detailproduk-add" <?= $product['stock'] <= 0 ? 'disabled' : '' ?>
                            data-product="<?= (int) $product['id'] ?>">+ Keranjang</button>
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