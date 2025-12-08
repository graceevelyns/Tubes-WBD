<?php
require_once dirname(__DIR__, 3) . '/lib/Session.php';
require_once dirname(__DIR__, 3) . '/lib/Database.php';

use Lib\Database;

if (!isset($_SESSION['role']) || $_SESSION['role'] !== 'BUYER') {
    header('Location: /pages/auth/login.php');
    exit;
}

$order_id = (int) ($_GET['order_id'] ?? 0);
$order = null;

if ($order_id) {
    try {
        $pdo = Database::pdo();

        $stmt = $pdo->prepare("
            SELECT
                o.order_id,
                o.product_id,
                o.status,
                p.product_name,
                p.main_image_path,
                p.price
            FROM \"order\" o
            JOIN product p ON p.product_id = o.product_id
            WHERE o.order_id = ? AND o.buyer_id = ?
        ");
        $stmt->execute([$order_id, $_SESSION['user_id']]);
        $order = $stmt->fetch(PDO::FETCH_ASSOC);
    } catch (Throwable $e) {
        error_log("Error fetching order: " . $e->getMessage());
    }
}

if (!$order) {
    header('Location: /pages/buyer/orderhistory.php');
    exit;
}

if ($order['status'] !== 'received') {
    header('Location: /pages/buyer/orderhistory.php');
    exit;
}
?>

<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Review Produk</title>
    <link rel="stylesheet" href="/css/fonts.css">
    <link rel="stylesheet" href="/css/components/navbar.css">
    <link rel="stylesheet" href="/css/components/toaster.css">
    <link rel="stylesheet" href="/css/buyer/reviewproduct.css">
</head>

<body>
    <?php include '../../components/navbar-buyer.php'; ?>

    <main class="review-container">
        <div class="review-card">
            <h1 class="review-title">Buat Review</h1>

            <div class="product-info">
                <img src="<?= htmlspecialchars($order['main_image_path'] ?? '/assets/buyer/placeholder-produk.svg') ?>"
                     alt="<?= htmlspecialchars($order['product_name']) ?>"
                     class="product-image">
                <div class="product-details">
                    <h3><?= htmlspecialchars($order['product_name']) ?></h3>
                    <p class="product-price">Rp<?= number_format((int)$order['price'], 0, ',', '.') ?></p>
                </div>
            </div>

            <form id="reviewForm" enctype="multipart/form-data">
                <input type="hidden" name="order_id" value="<?= $order_id ?>">

                <div class="form-group">
                    <label class="form-label">Rating <span class="required">*</span></label>
                    <div class="star-rating">
                        <input type="radio" name="rating" value="5" id="star5" required>
                        <label for="star5" title="5 stars">★</label>
                        <input type="radio" name="rating" value="4" id="star4">
                        <label for="star4" title="4 stars">★</label>
                        <input type="radio" name="rating" value="3" id="star3">
                        <label for="star3" title="3 stars">★</label>
                        <input type="radio" name="rating" value="2" id="star2">
                        <label for="star2" title="2 stars">★</label>
                        <input type="radio" name="rating" value="1" id="star1">
                        <label for="star1" title="1 star">★</label>
                    </div>
                </div>

                <div class="form-group">
                    <label for="review_text" class="form-label">Review (Optional, max 500 karakter)</label>
                    <textarea
                        id="review_text"
                        name="review_text"
                        rows="5"
                        maxlength="500"
                        placeholder="Tulis pengalaman Anda dengan produk ini..."
                        class="form-textarea"></textarea>
                    <div class="char-counter">
                        <span id="charCount">0</span>/500
                    </div>
                </div>

                <div class="form-group">
                    <label class="form-label">Foto Review (Optional, max 3 foto)</label>
                    <div class="image-upload-container">
                        <input
                            type="file"
                            id="images"
                            name="images[]"
                            accept="image/jpeg,image/png,image/webp"
                            multiple
                            class="file-input">
                        <label for="images" class="file-label">
                            <span>📷 Pilih Foto</span>
                        </label>
                        <div id="imagePreview" class="image-preview"></div>
                    </div>
                    <small class="form-help">Format: JPG, PNG, WEBP. Max 2MB per foto.</small>
                </div>

                <div class="form-actions">
                    <button type="button" onclick="window.history.back()" class="btn-cancel">Batal</button>
                    <button type="submit" class="btn-submit" id="submitBtn">Kirim Review</button>
                </div>
            </form>
        </div>
    </main>

    <script src="/js/components/toaster.js"></script>
    <script src="/js/components/navbar.js"></script>
    <script src="/js/buyer/reviewproduct.js"></script>
</body>

</html>
