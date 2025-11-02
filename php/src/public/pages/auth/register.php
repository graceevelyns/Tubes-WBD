<!doctype html>
<html lang="id">

<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Daftar – Nimonspedia</title>
    <link href="https://cdn.quilljs.com/1.3.6/quill.snow.css" rel="stylesheet">
    <link rel="stylesheet" href="/css/auth/register.css" />
</head>

<body>
    <header class="brand">
        <img src="/assets/logo.svg" alt="Nimonspedia">
    </header>

    <main class="register-layout">
        <section class="left">
            <img class="illustration" src="/assets/auth/jualbelimudah.png" alt="Ilustrasi" />
            <h3>Jual Beli Mudah Hanya di Nimonspedia</h3>
            <p>Gabung dan rasakan kemudahan bertransaksi di Nimonspedia.</p>
        </section>

        <section class="card">
            <h1>Daftar Sekarang</h1>
            <p class="muted">Sudah punya akun Nimonspedia?
                <a href="/pages/auth/login.php">Masuk</a>
            </p>

            <hr class="divider" />

            <form id="register-form" method="POST" autocomplete="off">
                <div class="field full">
                    <label>Role</label>
                    <div class="role-toggle">
                        <input type="radio" id="role-buyer" name="role" value="BUYER" checked>
                        <label for="role-buyer" class="option">Buyer</label>

                        <input type="radio" id="role-seller" name="role" value="SELLER">
                        <label for="role-seller" class="option">Seller</label>

                        <div class="slider"></div>
                    </div>
                </div>

                <div class="field half">
                    <label for="full_name">Nama Lengkap</label>
                    <input id="full_name" name="fullname" type="text" placeholder="Nimons Pedia" required />
                </div>

                <div class="field half">
                    <label for="email">Email</label>
                    <input id="email" name="email" type="email" placeholder="nimonspedia@gmail.com" required />
                </div>

                <div class="field half password-field">
                    <label for="password">Password</label>
                    <input id="password" name="password" type="password" placeholder="Masukkan password" required />
                </div>

                <div class="field half password-field">
                    <label for="password_confirm">Konfirmasi Password</label>
                    <input id="password_confirm" name="password_confirm" type="password" placeholder="Masukkan password" required />
                </div>

                <div class="field full">
                    <label for="address">Alamat</label>
                    <input id="address" name="address" type="text" placeholder="Labtek V, ITB" required />
                </div>

                <div id="seller-fields" style="display: none;">
                    <div class="field full">
                        <label for="store_name">Nama Toko</label>
                        <input id="store_name" name="store_name" type="text" placeholder="Contoh: Toko Nimonspedia" maxlength="100" />
                    </div>

                    <div class="field full">
                        <label>Deskripsi Toko</label>
                        <div id="store_description_editor" style="background: white;"></div>
                        <input type="hidden" id="store_description" name="store_description" />
                    </div>

                    <div class="field full">
                        <label for="store_logo">Logo Toko</label>
                        <input id="store_logo" name="store_logo" type="file" accept="image/*" style="display: none;" />
                        <div class="logo-upload-area" id="logo-upload-area">
                            <div class="logo-preview" id="logo-preview">
                                <span class="upload-placeholder">Klik untuk upload logo (maks 2MB)</span>
                            </div>
                        </div>
                    </div>
                </div>

                <?php if (isset($_GET['error'])): ?>
                    <p class="error"><?= htmlspecialchars($_GET['error']) ?></p>
                <?php endif; ?>
                <p id="error-msg" class="error"></p>

                <button type="submit" class="submit">Buat Akun</button>
            </form>
        </section>
    </main>

    <script src="https://cdn.quilljs.com/1.3.6/quill.js"></script>
    <script type="module" src="/js/auth/register.js"></script>
</body>

</html>