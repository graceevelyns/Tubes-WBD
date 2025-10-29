<?php
// test session data
session_start();
$_SESSION['user_name'] = 'Grace';
$_SESSION['balance'] = 500000;
$_SESSION['cart_count'] = 3;
$_SESSION['role'] = 'BUYER';

// components
require_once __DIR__ . '/../../components/pagination.php';

// dummy data untuk pagination
$all_items = range(1, 100);

// paging
$page = max(1, (int) ($_GET['page'] ?? 1));
$per_page = max(1, (int) ($_GET['limit'] ?? 10));
$total = count($all_items);
$total_pages = max(1, (int) ceil($total / $per_page));
$offset = ($page - 1) * $per_page;
$items_page = array_slice($all_items, $offset, $per_page);
?>

<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Detail Produk</title>
    <link rel="stylesheet" href="../../css/fonts.css">
    <link rel="stylesheet" href="../../css/components/navbar.css">
    <link rel="stylesheet" href="../../css/components/pagination.css">
</head>

<body>
    <?php include '../../components/navbar-buyer.php'; ?>

    <main style="padding: 20px;">
        <h1>Detail Produk</h1>

        <?php foreach ($items_page as $item): ?>
            <div>Content detail produk item ke-<?php echo $item; ?></div>
        <?php endforeach; ?>

        <div style="margin-top: 40px;">
            <?php
            echo render_pagination($page, $total_pages, '?', [
                'per_page' => $per_page
            ]);
            ?>
        </div>

    </main>
    <script src="../../js/components/navbar.js"></script>
</body>

</html>