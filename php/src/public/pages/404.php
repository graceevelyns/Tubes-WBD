<!DOCTYPE html>
<html lang="id">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>404 - Halaman Tidak Ditemukan | Nimonspedia</title>
    <link rel="stylesheet" href="/css/fonts.css">
<style>
    * {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
        font-family: "Open Sauce One", "Arial Black", "Helvetica Neue", Arial, sans-serif;
    }

    body {
        background: white;
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
    }

    .container {
        text-align: center;
        max-width: 600px;
        width: 100%;
    }

    .error-code {
        font-size: 120px;
        font-weight: 800;
        color: #57a663;
        line-height: 1;
        margin-bottom: 20px;
        text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.1);
    }

    .error-title {
        font-size: 32px;
        font-weight: 700;
        color: #333;
        margin-bottom: 16px;
    }

    .error-message {
        font-size: 16px;
        color: #666;
        margin-bottom: 40px;
        line-height: 1.6;
    }

    /* ✅ Gambar diperkecil agar seukuran teks */
    .error-image {
        width: 120px; /* ukuran kecil proporsional */
        margin: 0 auto 24px;
    }

    .error-image img {
        width: 100%;
        height: auto;
        display: block;
    }

    .buttons {
        display: flex;
        gap: 16px;
        justify-content: center;
        flex-wrap: wrap;
    }

    .btn {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 12px 24px;
        border-radius: 8px;
        font-size: 16px;
        font-weight: 600;
        text-decoration: none;
        transition: all 0.3s ease;
        cursor: pointer;
        border: 2px solid #57a663;
    }

    .btn-primary {
        background: #57a663;
        color: white;
    }

    .btn-primary:hover {
        background: #4a8f54;
        transform: translateY(-2px);
        box-shadow: 0 4px 12px rgba(87, 166, 99, 0.3);
    }

    .btn-primary img,
    .btn-secondary img {
        width: 20px;
        height: 20px;
    }

    .btn-secondary {
        background: white;
        color: #57a663;
    }

    .btn-secondary:hover {
        background: #f5f7fa;
        transform: translateY(-2px);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
    }

    @media (max-width: 768px) {
        .error-code {
            font-size: 80px;
        }

        .error-title {
            font-size: 24px;
        }

        .error-message {
            font-size: 14px;
        }

        .error-image {
            width: 100px;
        }

        .btn {
            padding: 10px 20px;
            font-size: 14px;
        }
    }

    @media (max-width: 480px) {
        .error-code {
            font-size: 60px;
        }

        .error-title {
            font-size: 20px;
        }

        .buttons {
            flex-direction: column;
        }

        .btn {
            width: 100%;
            justify-content: center;
        }

        .error-image {
            width: 90px; /* kecil lagi di HP */
            margin-bottom: 16px;
        }
    }
</style>


</head>

<body>
    <div class="container">
        <div class="error-image">
            <img src="/assets/404.jpg" alt="404 Error - Page Not Found">
        </div>

        <h1 class="error-code">404</h1>
        <h2 class="error-title">Halaman Tidak Ditemukan</h2>
        <p class="error-message">
            Maaf, halaman yang Anda cari tidak dapat ditemukan. Halaman mungkin telah dipindahkan atau tidak tersedia.
        </p>

        <div class="buttons">
            <a href="/pages/buyer/dashboard.php" class="btn btn-primary">
                <img src="/assets/home.svg" alt="">
                Kembali ke Beranda
            </a>
            <button onclick="window.history.back()" class="btn btn-secondary">
                <img src="/assets/seller/leftarrow.svg" alt="">
                Halaman Sebelumnya
            </button>
        </div>
    </div>
</body>

</html>