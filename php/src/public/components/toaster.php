<?php
if (session_status() === PHP_SESSION_NONE)
    session_start();
$flash = $_SESSION['flash'] ?? [];
unset($_SESSION['flash']);
?>
<div id="toaster-root" class="toaster-root" role="region" aria-label="Notifikasi" aria-live="polite"
    aria-atomic="false">
</div>

<?php if (!empty($flash)): ?>
    <script>
        window.__TOASTER_FLASH__ = <?php echo json_encode($flash, JSON_UNESCAPED_UNICODE); ?>;
    </script>
<?php endif; ?>