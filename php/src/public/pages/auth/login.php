<!doctype html>
<html lang="id">

<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Login Page – Buyer | Nimonspedia</title>
  <link rel="stylesheet" href="/css/auth/login.css" />
</head>

<body>
  <div class="login-wrapper">
    <div class="logo">
      <img src="/assets/logo.svg" alt="Nimonspedia" />
    </div>
    <div class="login-card">
      <h2>Masuk ke Nimonspedia</h2>
      <form id="login-form" method="POST" action="/api/auth.php?action=login">
        <input id="email" name="email" type="email" placeholder="Email" required />
        <input id="password" name="password" type="password" placeholder="Password" required />
        <button type="submit">Masuk</button>
      </form>
      <?php if (isset($_GET['error'])): ?>
        <p class="error"><?= htmlspecialchars($_GET['error']) ?></p>
      <?php endif; ?>
      <p id="error-msg" class="error"></p>
      <p class="register-link">
        Belum punya akun? <a href="/pages/auth/register.php">Daftar</a>
      </p>
    </div>
  </div>
</body>

</html>