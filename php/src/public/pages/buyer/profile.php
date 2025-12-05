<?php
require_once dirname(__DIR__, 3) . '/lib/Session.php';
require_once dirname(__DIR__, 3) . '/lib/Database.php';
require_once dirname(__DIR__, 3) . '/lib/Response.php';
require_role('BUYER');

use Lib\Database;
use Lib\Response;

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$action = $_GET['action'] ?? $_POST['action'] ?? '';

if ($method === 'POST' && $action === 'updateProfile') {
  try {
    $user_id = (int) ($_SESSION['user_id'] ?? 0);
    $name = trim((string) ($_POST['name'] ?? ''));
    $address = trim((string) ($_POST['address'] ?? ''));

    if ($name === '') {
      return Response::json(['message' => 'Nama wajib diisi.'], 422);
    }
    if (mb_strlen($name) > 200) {
      return Response::json(['message' => 'Nama maksimal 200 karakter.'], 422);
    }
    if (mb_strlen($address) > 255) {
      return Response::json(['message' => 'Alamat maksimal 255 karakter.'], 422);
    }

    $pdo = Database::pdo();
    $stmt = $pdo->prepare('UPDATE users SET name = ?, address = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?');
    $stmt->execute([$name, $address, $user_id]);

    $_SESSION['user_name'] = $name;

    return Response::json(['success' => true]);
  } catch (Throwable $e) {
    return Response::json(['message' => 'Server error: ' . $e->getMessage()], 500);
  }
}

if ($method === 'POST' && $action === 'changePassword') {
  try {
    $user_id = (int) ($_SESSION['user_id'] ?? 0);
    $old = (string) ($_POST['old_password'] ?? '');
    $new = (string) ($_POST['new_password'] ?? '');
    $confirm = (string) ($_POST['confirm_password'] ?? '');

    if ($old === '' || $new === '' || $confirm === '') {
      return Response::json(['message' => 'Semua field password wajib diisi.'], 422);
    }
    if ($new !== $confirm) {
      return Response::json(['message' => 'Konfirmasi password tidak cocok.'], 422);
    }
    $hasUpper = preg_match('/[A-Z]/', $new);
    $hasLower = preg_match('/[a-z]/', $new);
    $hasDigit = preg_match('/\d/', $new);
    $hasSymbol = preg_match('/[^A-Za-z0-9]/', $new);
    if (!(strlen($new) >= 8 && $hasUpper && $hasLower && $hasDigit && $hasSymbol)) {
      return Response::json(['message' => 'Password baru harus mengandung minimal 8 karakter dan mengandung huruf besar, huruf kecil, angka, dan simbol.'], 422);
    }

    $pdo = Database::pdo();
    $stmt = $pdo->prepare('SELECT password FROM users WHERE user_id = ?');
    $stmt->execute([$user_id]);
    $stored = (string) ($stmt->fetchColumn() ?: '');
    $oldSha = hash('sha256', $old);
    if ($stored === '' || !hash_equals(strtolower($stored), strtolower($oldSha))) {
      return Response::json(['message' => 'Password lama tidak sesuai.'], 401);
    }

    $newSha = hash('sha256', $new);
    $upd = $pdo->prepare('UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?');
    $upd->execute([$newSha, $user_id]);

    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
      $p = session_get_cookie_params();
      setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'], $p['secure'], $p['httponly']);
    }
    session_destroy();

    return Response::json(['success' => true, 'logged_out' => true]);
  } catch (Throwable $e) {
    return Response::json(['message' => 'Server error: ' . $e->getMessage()], 500);
  }
}

if ($method === 'POST' && $action === 'updatePreferences') {
  try {
    $user_id = (int) ($_SESSION['user_id'] ?? 0);
    $chat_enabled = isset($_POST['chat_enabled']) && $_POST['chat_enabled'] === '1' ? 1 : 0;
    $auction_enabled = isset($_POST['auction_enabled']) && $_POST['auction_enabled'] === '1' ? 1 : 0;
    $order_enabled = isset($_POST['order_enabled']) && $_POST['order_enabled'] === '1' ? 1 : 0;

    $pdo = Database::pdo();
    
    $checkStmt = $pdo->prepare('SELECT user_id FROM push_preferences WHERE user_id = ?');
    $checkStmt->execute([$user_id]);
    $exists = $checkStmt->fetch();

    if ($exists) {
      $stmt = $pdo->prepare('UPDATE push_preferences SET chat_enabled = ?, auction_enabled = ?, order_enabled = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?');
      $stmt->execute([$chat_enabled, $auction_enabled, $order_enabled, $user_id]);
    } else {
      $stmt = $pdo->prepare('INSERT INTO push_preferences (user_id, chat_enabled, auction_enabled, order_enabled) VALUES (?, ?, ?, ?)');
      $stmt->execute([$user_id, $chat_enabled, $auction_enabled, $order_enabled]);
    }

    return Response::json(['success' => true, 'message' => 'Preferensi berhasil disimpan']);
  } catch (Throwable $e) {
    return Response::json(['message' => 'Server error: ' . $e->getMessage()], 500);
  }
}

$pdo = Database::pdo();
$user_id = (int) ($_SESSION['user_id'] ?? 0);
$uStmt = $pdo->prepare('SELECT email, name, address FROM users WHERE user_id = ? and is_deleted = FALSE');
$uStmt->execute([$user_id]);
$user = $uStmt->fetch(PDO::FETCH_ASSOC) ?: ['email' => '', 'name' => '', 'address' => ''];

// Get user preferences
$prefStmt = $pdo->prepare('SELECT chat_enabled, auction_enabled, order_enabled FROM push_preferences WHERE user_id = ?');
$prefStmt->execute([$user_id]);
$preferences = $prefStmt->fetch(PDO::FETCH_ASSOC) ?: [
  'chat_enabled' => true,
  'auction_enabled' => true,
  'order_enabled' => true
];
?>

<!DOCTYPE html>
<html lang="id">

<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Profile - Buyer</title>
  <link rel="stylesheet" href="/css/fonts.css">
  <link rel="stylesheet" href="/css/components/navbar.css">
  <link rel="stylesheet" href="/css/components/toaster.css">
  <link rel="stylesheet" href="/css/buyer/profile.css">
</head>

<body>
  <?php include '../../components/navbar-buyer.php'; ?>

  <?php $balance = (int) ($_SESSION['balance'] ?? 0); ?>
  <main class="pf-container">
    <aside class="pf-aside">
      <div class="pf-sidecard">
        <div class="pf-side-header">
          <div class="pf-avatar" aria-hidden="true">👤</div>
          <div>
            <div class="pf-side-name"><?= htmlspecialchars($user['name'] ?? 'Pengguna') ?></div>
            <div class="pf-side-role">Buyer</div>
          </div>
        </div>

        <div class="pf-side-section">BIODATA DIRI</div>
        <div class="pf-info-item">
          <div class="pf-info-label">Nama Lengkap</div>
          <div class="pf-info-value"><?= htmlspecialchars($user['name'] ?? '') ?></div>
        </div>
        <div class="pf-info-item">
          <div class="pf-info-label">Email</div>
          <div class="pf-info-value"><?= htmlspecialchars($user['email'] ?? '') ?></div>
        </div>
        <div class="pf-info-item">
          <div class="pf-info-label">Alamat</div>
          <div class="pf-info-value"><?= htmlspecialchars($user['address'] ?? '-') ?></div>
        </div>
        <div class="pf-info-item">
          <div class="pf-info-label">Balance</div>
          <div class="pf-info-value pf-balance">Rp<?= number_format($balance, 0, ',', '.') ?></div>
        </div>
      </div>
    </aside>

    <section class="pf-main">
      <div class="pf-maincard">
        <div class="pf-tabs" role="tablist">
          <button class="pf-tab pf-tab-active" role="tab" aria-selected="true" data-tab="personal">Biodata Diri</button>
          <button class="pf-tab" role="tab" aria-selected="false" data-tab="password">Ganti Password</button>
          <button class="pf-tab" role="tab" aria-selected="false" data-tab="settings">Pengaturan</button>
        </div>

        <div class="pf-pane pf-pane-active" id="pane-personal" role="tabpanel">
          <form id="pf-form" class="pf-form" method="post" novalidate>
            <label class="pf-label">Nama Lengkap
              <input class="pf-input" type="text" name="name" maxlength="200" required
                value="<?= htmlspecialchars($user['name'] ?? '') ?>" placeholder="Nama lengkap">
              <span class="pf-error" data-error-for="name"></span>
            </label>

            <label class="pf-label">Email
              <input class="pf-input" type="email" name="email" value="<?= htmlspecialchars($user['email'] ?? '') ?>"
                readonly>
            </label>

            <label class="pf-label">Alamat
              <textarea class="pf-input pf-textarea" name="address" rows="3" maxlength="255"
                placeholder="Alamat pengiriman"><?= htmlspecialchars($user['address'] ?? '') ?></textarea>
              <span class="pf-error" data-error-for="address"></span>
            </label>

            <div class="pf-actions">
              <button type="submit" class="pf-btn pf-btn-primary" id="pf-save">Simpan Perubahan</button>
              <button type="button" class="pf-btn pf-btn-ghost" id="pf-goto-password">Ganti Password</button>
            </div>
          </form>
        </div>

        <div class="pf-pane" id="pane-password" role="tabpanel">
          <form id="pw-form" class="pf-form" method="post" novalidate>
            <label class="pf-label">Current Password
              <div class="pf-passwrap">
                <input class="pf-input" type="password" name="old_password" required placeholder="••••••••">
                <button type="button" class="pf-toggle" aria-label="Tampilkan/Sembunyikan password">👁</button>
              </div>
              <span class="pf-error" data-error-for="old_password"></span>
            </label>

            <label class="pf-label">New Password
              <div class="pf-passwrap">
                <input class="pf-input" type="password" name="new_password" required placeholder="Masukkan password baru">
                <button type="button" class="pf-toggle" aria-label="Tampilkan/Sembunyikan password">👁</button>
              </div>
              <div class="pf-criteria" aria-live="polite">
                <div class="pf-crit" data-crit="len">Minimal 8 karakter</div>
                <div class="pf-crit" data-crit="upper">Minimal 1 huruf kapital</div>
                <div class="pf-crit" data-crit="lower">Minimal 1 huruf kecil</div>
                <div class="pf-crit" data-crit="digit">Minimal 1 angka</div>
                <div class="pf-crit" data-crit="symbol">Minimal 1 simbol</div>
              </div>
              <span class="pf-error" data-error-for="new_password"></span>
            </label>

            <label class="pf-label">Confirm New Password
              <div class="pf-passwrap">
                <input class="pf-input" type="password" name="confirm_password" required
                  placeholder="Ulangi password baru">
                <button type="button" class="pf-toggle" aria-label="Tampilkan/Sembunyikan password">👁</button>
              </div>
              <span class="pf-error" data-error-for="confirm_password"></span>
            </label>

            <div class="pf-actions">
              <button type="submit" class="pf-btn pf-btn-danger" id="pw-save">Ganti Password</button>
            </div>
          </form>
        </div>

        <div class="pf-pane" id="pane-settings" role="tabpanel">
          <form id="settings-form" class="pf-form" method="post" novalidate>
            <h3 class="pf-settings-title">Notifikasi & Preferensi</h3>
            <p class="pf-settings-desc">Atur preferensi notifikasi untuk berbagai aktivitas</p>

            <div class="pf-setting-item">
              <label class="pf-switch-label">
                <input type="checkbox" name="chat_enabled" value="1" class="pf-switch-input" 
                  <?= $preferences['chat_enabled'] ? 'checked' : '' ?>>
                <span class="pf-switch-slider"></span>
                <span class="pf-switch-text">
                  <strong>Notifikasi Chat</strong>
                  <small>Terima notifikasi untuk pesan chat baru</small>
                </span>
              </label>
            </div>

            <div class="pf-setting-item">
              <label class="pf-switch-label">
                <input type="checkbox" name="auction_enabled" value="1" class="pf-switch-input"
                  <?= $preferences['auction_enabled'] ? 'checked' : '' ?>>
                <span class="pf-switch-slider"></span>
                <span class="pf-switch-text">
                  <strong>Notifikasi Auction</strong>
                  <small>Terima notifikasi untuk update lelang dan bid</small>
                </span>
              </label>
            </div>

            <div class="pf-setting-item">
              <label class="pf-switch-label">
                <input type="checkbox" name="order_enabled" value="1" class="pf-switch-input"
                  <?= $preferences['order_enabled'] ? 'checked' : '' ?>>
                <span class="pf-switch-slider"></span>
                <span class="pf-switch-text">
                  <strong>Notifikasi Pesanan</strong>
                  <small>Terima notifikasi untuk status pesanan</small>
                </span>
              </label>
            </div>

            <div class="pf-actions">
              <button type="submit" class="pf-btn pf-btn-primary" id="settings-save">Simpan Pengaturan</button>
            </div>
          </form>
        </div>
      </div>
    </section>
  </main>

  <div class="pf-modal" id="pf-modal" aria-hidden="true" role="dialog" aria-modal="true">
    <div class="pf-modal-backdrop"></div>
    <div class="pf-modal-box" role="document">
      <h3 class="pf-modal-title" id="pf-modal-title">Konfirmasi</h3>
      <p class="pf-modal-text" id="pf-modal-text">Apakah Anda yakin?</p>
      <div class="pf-modal-actions">
        <button type="button" class="pf-btn pf-btn-ghost" id="pf-modal-cancel">Batal</button>
        <button type="button" class="pf-btn pf-btn-primary" id="pf-modal-confirm">Ya, Lanjutkan</button>
      </div>
    </div>
  </div>

  <?php include __DIR__ . '/../../components/toaster.php'; ?>
  <script src="/js/components/navbar.js"></script>
  <script src="/js/components/toaster.js"></script>
  <script src="/js/buyer/profile.js"></script>
</body>

</html>