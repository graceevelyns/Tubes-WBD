<?php
if (session_status() === PHP_SESSION_NONE)
    session_start();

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

$store = null;
try {
    $pdo = Database::pdo();
    $stmt = $pdo->prepare("
    SELECT s.store_id, s.store_name, s.store_description, s.store_logo_path
    FROM store s
    WHERE s.store_id = ?
  ");
    $stmt->execute([$store_id]);
    $store = $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
} catch (Throwable $e) {
    error_log('detailstore: ' . $e->getMessage());
}

if (!$store) {
    http_response_code(404);
    $store = [
        'store_id' => $store_id,
        'store_name' => 'Toko Tidak Ditemukan',
        'store_description' => 'Deskripsi toko tidak tersedia.',
        'store_logo_path' => '/assets/buyer/placeholder-store.svg',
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
    <?php include '../../components/navbar-buyer.php'; ?>

    <div class="container">
        <section class="store-header">
            <div class="store-logo">
                <img src="<?= e($store['store_logo_path'] ?: '/assets/buyer/placeholder-store.svg') ?>"
                    alt="<?= e($store['store_name']) ?>">
            </div>
            <div>
                <h1 class="store-name"><?= e($store['store_name']) ?></h1>
                <p class="store-desc"><?= e($store['store_description']) ?></p>
            </div>
        </section>

        <div class="filter-bar">
            <input id="search-input" type="text" placeholder="Cari di <?= e($store['store_name']) ?>">
            <select id="category-select">
                <option value="">Semua Kategori</option>
            </select>
            <input id="min-price" type="number" min="0" placeholder="Harga min">
            <input id="max-price" type="number" min="0" placeholder="Harga max">
            <button id="filter-btn">Terapkan</button>
        </div>

        <div id="product-list" class="product-list"></div>
        <div id="error-msg" class="error-msg"></div>
        <div class="pg-wrap" aria-label="Pagination"></div>
    </div>

    <script>
        window.CURRENT_STORE_ID = <?= (int) $store_id ?>;
    </script>
    <script src="/js/buyer/detailstore.js"></script>
    <script src="/js/components/navbar.js"></script>
</body>

</html>