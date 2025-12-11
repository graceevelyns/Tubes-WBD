<?php
require_once dirname(__DIR__, 3) . '/lib/Session.php';
require_once __DIR__ . '/../../components/pagination.php';
require_once dirname(__DIR__, 3) . '/lib/Database.php';

use Lib\Database;

function e($v)
{
    return htmlspecialchars((string) ($v ?? ''), ENT_QUOTES, 'UTF-8');
}
function rupiah($n)
{
    return 'Rp' . number_format((int) $n, 0, ',', '.');
}

$store_id = max(1, (int) ($_GET['id'] ?? 1));
$page = max(1, (int) ($_GET['page'] ?? 1));
$per_page = max(1, (int) ($_GET['limit'] ?? 8));

$store = null;
$categories = [];
$total = 0;
try {
    $pdo = Database::pdo();
    $stmt = $pdo->prepare("
    SELECT s.store_id, s.store_name, s.store_description, s.store_logo_path, s.user_id as seller_id
    FROM store s
    WHERE s.store_id = ? AND s.is_deleted = FALSE
  ");
    $stmt->execute([$store_id]);
    $store = $stmt->fetch(PDO::FETCH_ASSOC) ?: null;

    $catStmt = $pdo->query("SELECT category_id, name FROM category WHERE is_deleted = FALSE ORDER BY name ASC");
    $categories = $catStmt->fetchAll(PDO::FETCH_ASSOC);

    $countStmt = $pdo->prepare("SELECT COUNT(*) FROM product WHERE store_id = ? AND is_deleted = FALSE");
    $countStmt->execute([$store_id]);
    $total = (int) $countStmt->fetchColumn();
} catch (Throwable $e) {
    error_log('detailstore: ' . $e->getMessage());
}

$total_pages = max(1, (int) ceil($total / $per_page));

if (!$store) {
    http_response_code(404);
    $store = [
        'store_id' => $store_id,
        'store_name' => 'Toko Tidak Ditemukan',
        'store_description' => 'Deskripsi toko tidak tersedia.',
        'store_logo_path' => '/assets/buyer/placeholder-store.svg',
        'seller_id' => null,
    ];
}
?>
<!doctype html>
<html lang="id">

<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="stylesheet" href="/css/fonts.css">
    <link rel="stylesheet" href="/css/components/navbar.css">
    <link rel="stylesheet" href="/css/components/pagination.css">
    <link rel="stylesheet" href="/css/buyer/dashboard.css">
    <link rel="stylesheet" href="/css/buyer/detailstore.css">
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

    <div class="container">
        <h2>Produk <?= e($store['store_name']) ?></h2>

        <section class="store-header">
            <div class="store-logo">
                <img src="<?= e($store['store_logo_path'] ?: '/assets/buyer/placeholder-store.svg') ?>"
                    alt="<?= e($store['store_name']) ?>">
            </div>
            <div class="store-info">
                <h1 class="store-name"><?= e($store['store_name']) ?></h1>
                <div class="store-desc store-description"><?= $store['store_description'] ?? '' ?></div>
                <?php if (isset($_SESSION['role']) && $_SESSION['role'] === 'BUYER' && isset($store['seller_id'])): ?>
                    <button class="chat-seller-btn" onclick="window.location.href='/new/chat?store_id=<?= (int)$store['seller_id'] ?>'">
                        Chat dengan Penjual
                    </button>
                <?php endif; ?>
            </div>
        </section>

        <div class="filter-bar">
            <input id="search-input" type="text" placeholder="Cari di <?= e($store['store_name']) ?>">
            <select id="category-select">
                <option value="">Semua Kategori</option>
                <?php foreach ($categories as $c): ?>
                    <option value="<?= htmlspecialchars($c['category_id']) ?>">
                        <?= htmlspecialchars($c['name']) ?>
                    </option>
                <?php endforeach; ?>
            </select>
            <input id="min-price" type="number" min="0" placeholder="Harga min">
            <input id="max-price" type="number" min="0" placeholder="Harga max">
            <select id="sort-select">
                <option value="stock_desc">Stok Terbanyak</option>
                <option value="newest">Terbaru</option>
                <option value="oldest">Terlama</option>
                <option value="name_asc">Nama A-Z</option>
                <option value="name_desc">Nama Z-A</option>
                <option value="price_asc">Harga Terendah</option>
                <option value="price_desc">Harga Tertinggi</option>
            </select>
        </div>

        <div id="product-list" class="product-list"></div>
        <p id="error-msg" class="error-msg"></p>
    </div>

    <div style="margin-top: 40px;">
        <?php
        echo render_pagination($page, $total_pages, '/pages/buyer/detailstore.php', [
            'per_page' => $per_page,
            'choices' => [4, 8, 12, 16],
            'additional_params' => ['id' => $store_id]
        ]);
        ?>
    </div>

    <script>
        window.CURRENT_STORE_ID = <?= (int) $store_id ?>;
    </script>
    <script type="module" src="/js/buyer/detailstore.js"></script>
    <script src="/js/components/navbar.js"></script>
</body>

</html>