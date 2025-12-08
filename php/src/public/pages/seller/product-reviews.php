<?php
require_once dirname(__DIR__, 3) . '/lib/Session.php';
require_once dirname(__DIR__, 3) . '/lib/Database.php';

use Lib\Database;

if (!isset($_SESSION['role']) || $_SESSION['role'] !== 'SELLER') {
    header('Location: /pages/auth/login.php');
    exit;
}

$product_id = (int) ($_GET['product_id'] ?? 0);
$product = null;

if ($product_id) {
    try {
        $pdo = Database::pdo();

        $stmt = $pdo->prepare("
            SELECT 
                p.product_id,
                p.product_name,
                p.main_image_path,
                s.store_id,
                s.store_name
            FROM product p
            JOIN store s ON s.store_id = p.store_id
            WHERE p.product_id = ? AND s.user_id = ? AND p.is_deleted = FALSE
        ");
        $stmt->execute([$product_id, $_SESSION['user_id']]);
        $product = $stmt->fetch(PDO::FETCH_ASSOC);

        if ($product) {
            $statsStmt = $pdo->prepare("
                SELECT
                    COALESCE(AVG(rating), 0) as average_rating,
                    COUNT(*) as review_count
                FROM product_review
                WHERE product_id = ? AND is_deleted = FALSE AND is_hidden = FALSE
            ");
            $statsStmt->execute([$product_id]);
            $stats = $statsStmt->fetch(PDO::FETCH_ASSOC);
            $product['average_rating'] = round($stats['average_rating'], 1);
            $product['review_count'] = (int) $stats['review_count'];
        }
    } catch (Throwable $e) {
        error_log("Error fetching product: " . $e->getMessage());
    }
}

if (!$product) {
    header('Location: /pages/seller/product-management.php');
    exit;
}
?>

<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Reviews - <?= htmlspecialchars($product['product_name']) ?></title>
    <link rel="stylesheet" href="/css/fonts.css">
    <link rel="stylesheet" href="/css/components/navbar.css">
    <link rel="stylesheet" href="/css/components/toaster.css">
    <link rel="stylesheet" href="/css/seller/product-reviews.css">
</head>
<body>
    <?php include '../../components/navbar-seller.php'; ?>

    <main class="reviews-container">
        <div class="product-header">
            <div class="product-info">
                <img src="<?= htmlspecialchars($product['main_image_path'] ?? '/assets/placeholder.png') ?>" 
                     alt="<?= htmlspecialchars($product['product_name']) ?>" 
                     class="product-image">
                <div class="product-details">
                    <h1><?= htmlspecialchars($product['product_name']) ?></h1>
                    <div class="product-stats">
                        <div class="rating">
                            <span class="rating-value"><?= $product['average_rating'] ?></span>
                            <span class="rating-stars">★★★★★</span>
                            <span class="review-count">(<?= $product['review_count'] ?> reviews)</span>
                        </div>
                    </div>
                </div>
            </div>
            <a href="/pages/seller/product-management.php" class="btn-back">← Kembali</a>
        </div>

        <div class="reviews-section">
            <h2>Reviews dari Pembeli</h2>
            <div id="reviewsContainer">
                <div class="loading">Memuat reviews...</div>
            </div>
            <div id="reviewsPagination"></div>
        </div>
    </main>

    <?php include __DIR__ . '/../../components/toaster.php'; ?>
    <script src="/js/components/toaster.js"></script>
    <script src="/js/components/navbar.js"></script>
    <script src="/js/seller/product-reviews.js"></script>
    <script>
        document.addEventListener('DOMContentLoaded', () => {
            loadReviews(<?= $product_id ?>, 1);
        });
    </script>
</body>
</html>
