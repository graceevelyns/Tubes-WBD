(() => {
  "use strict";

  const pfForm = document.getElementById("pf-form");
  const pwForm = document.getElementById("pw-form");
  const settingsForm = document.getElementById("settings-form");
  const tabs = document.querySelectorAll(".pf-tab");
  const panes = {
    personal: document.getElementById("pane-personal"),
    password: document.getElementById("pane-password"),
    settings: document.getElementById("pane-settings"),
  };
  const modal = document.getElementById("pf-modal");
  const modalTitle = document.getElementById("pf-modal-title");
  const modalText = document.getElementById("pf-modal-text");
  const modalCancel = document.getElementById("pf-modal-cancel");
  const modalConfirm = document.getElementById("pf-modal-confirm");

  function showModal(title, text, onConfirm) {
    modalTitle.textContent = title || "Konfirmasi";
    modalText.textContent = text || "Apakah Anda yakin?";
    modal.classList.add("pf-show");
    const cleanup = () => {
      modal.classList.remove("pf-show");
      modalCancel.removeEventListener("click", onCancel);
      modalConfirm.removeEventListener("click", onDoConfirm);
    };
    const onCancel = () => cleanup();
    const onDoConfirm = () => {
      try {
        onConfirm && onConfirm();
      } finally {
        cleanup();
      }
    };
    modalCancel.addEventListener("click", onCancel);
    modalConfirm.addEventListener("click", onDoConfirm);
  }

  function setError(name, msg) {
    const err = document.querySelector(`.pf-error[data-error-for="${name}"]`);
    if (err) err.textContent = msg || "";
  }
  function clearErrors(form) {
    form.querySelectorAll(".pf-error").forEach((e) => (e.textContent = ""));
  }

  function disableButton(btn, text) {
    if (!btn) return () => {};
    const original = btn.textContent;
    btn.disabled = true;
    if (text) btn.textContent = text;
    return () => {
      btn.disabled = false;
      btn.textContent = original;
    };
  }

  function validPassword(pw) {
    return (
      typeof pw === "string" &&
      pw.length >= 8 &&
      /[A-Z]/.test(pw) &&
      /[a-z]/.test(pw) &&
      /\d/.test(pw) &&
      /[^A-Za-z0-9]/.test(pw)
    );
  }

  function activate(tab) {
    const key = tab === "password" ? "password" : tab === "settings" ? "settings" : "personal";
    tabs.forEach((t) => {
      const active = t.dataset.tab === key;
      t.classList.toggle("pf-tab-active", active);
      t.setAttribute("aria-selected", String(active));
    });
    Object.entries(panes).forEach(([k, el]) => {
      if (!el) return;
      el.classList.toggle("pf-pane-active", k === key);
    });
  }

  tabs.forEach((t) =>
    t.addEventListener("click", () => activate(t.dataset.tab))
  );
  document.getElementById("pf-goto-password")?.addEventListener("click", () => {
    activate("password");
  });
  const initialTab = location.hash === "#password" ? "password" : "personal";
  activate(initialTab);
  if (location.hash) {
    try {
      history.replaceState(null, "", location.pathname + location.search);
    } catch {}
  }

  const eyeOpen =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 5C6 5 2.73 9.11 1 12c1.73 2.89 5 7 11 7s9.27-4.11 11-7c-1.73-2.89-5-7-11-7Z" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="2" fill="none"/></svg>';
  const eyeClosed =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M3 3l18 18" stroke="currentColor" stroke-width="2"/><path d="M12 5C8.4 5 5.6 6.6 3.7 8.7M20.3 15.3C18.4 17.4 15.6 19 12 19c-3.6 0-6.4-1.6-8.3-3.7" stroke="currentColor" stroke-width="2"/><path d="M9.5 9.5a3.5 3.5 0 004.9 4.9" stroke="currentColor" stroke-width="2"/></svg>';

  document.querySelectorAll(".pf-passwrap").forEach((w) => {
    const input = w.querySelector("input");
    const btn = w.querySelector(".pf-toggle");
    if (!btn) return;
    btn.innerHTML = eyeOpen;
    btn.addEventListener("click", () => {
      if (!input) return;
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.innerHTML = show ? eyeClosed : eyeOpen;
    });
  });

  try {
    const nameEl = document.querySelector(".pf-side-name");
    const avatar = document.querySelector(".pf-avatar");
    const initial = (nameEl?.textContent || "U").trim().charAt(0).toUpperCase();
    if (avatar && initial) avatar.textContent = initial;
  } catch {}

  const newPwInput = pwForm?.elements["new_password"];
  const confirmPwInput = pwForm?.elements["confirm_password"];
  const oldPwInput = pwForm?.elements["old_password"];
  const crit = {
    len: document.querySelector('.pf-crit[data-crit="len"]'),
    upper: document.querySelector('.pf-crit[data-crit="upper"]'),
    lower: document.querySelector('.pf-crit[data-crit="lower"]'),
    digit: document.querySelector('.pf-crit[data-crit="digit"]'),
    symbol: document.querySelector('.pf-crit[data-crit="symbol"]'),
  };

  function updateCriteria(pw) {
    if (typeof pw !== "string") pw = "";
    const checks = {
      len: pw.length >= 8,
      upper: /[A-Z]/.test(pw),
      lower: /[a-z]/.test(pw),
      digit: /\d/.test(pw),
      symbol: /[^A-Za-z0-9]/.test(pw),
    };
    Object.keys(checks).forEach((k) => {
      const el = crit[k];
      if (!el) return;
      const isValid = !!checks[k];
      if (isValid) {
        el.style.display = "none";
      } else {
        el.style.display = "";
      }
    });
  }

  newPwInput?.addEventListener("input", () =>
    updateCriteria(newPwInput.value || "")
  );
  if (newPwInput) updateCriteria(newPwInput.value || "");

  newPwInput?.addEventListener("input", () => {
    const v = (newPwInput.value || "").toString();
    if (!v) setError("new_password", "Wajib diisi");
    else if (!validPassword(v))
      setError("new_password", "Tidak valid");
    else setError("new_password", "");
    if (confirmPwInput) {
      const c = (confirmPwInput.value || "").toString();
      if (c && c !== v) setError("confirm_password", "Tidak cocok");
      else setError("confirm_password", "");
    }
  });

  confirmPwInput?.addEventListener("input", () => {
    const v = (newPwInput?.value || "").toString();
    const c = (confirmPwInput.value || "").toString();
    if (!c) setError("confirm_password", "");
    else if (c !== v) setError("confirm_password", "Tidak cocok");
    else setError("confirm_password", "");
  });

  oldPwInput?.addEventListener("input", () => {
    if ((oldPwInput.value || "").toString()) setError("old_password", "");
  });

  pfForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    clearErrors(pfForm);
    const fd = new FormData(pfForm);
    const name = (fd.get("name") || "").toString().trim();
    const address = (fd.get("address") || "").toString().trim();
    if (!name) {
      setError("name", "Nama wajib diisi.");
      return;
    }
    if (name.length > 200) {
      setError("name", "Maksimal 200 karakter.");
      return;
    }
    if (address.length > 255) {
      setError("address", "Maksimal 255 karakter.");
      return;
    }

    showModal("Simpan Perubahan", "Apakah Anda yakin menyimpan profil?", () => {
      const btn = document.getElementById("pf-save");
      const restore = disableButton(btn, "Menyimpan...");
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/pages/buyer/profile.php?action=updateProfile", true);
      xhr.onload = function () {
        let parsed = null;
        try {
          parsed = JSON.parse(this.responseText || "null");
        } catch (_) {}
        if (this.status === 200 && parsed && parsed.success) {
          window.Toaster?.success("Profil berhasil diperbarui");
          try {
            const v = pfForm.querySelector('input[name="name"]').value;
            const a = pfForm.querySelector('textarea[name="address"]').value;
            const sideName = document.querySelector(".pf-side-name");
            const infoName = document.querySelector(
              ".pf-info-item .pf-info-value"
            );
            if (sideName) sideName.textContent = v;
            if (infoName) infoName.textContent = v;
            const infoAddress = document.querySelectorAll(
              ".pf-info-item .pf-info-value"
            )[2];
            if (infoAddress) infoAddress.textContent = a || "-";
            const avatar = document.querySelector(".pf-avatar");
            const initial = (v || "").trim().charAt(0).toUpperCase() || "U";
            if (avatar) avatar.textContent = initial;
            const nbName = document.getElementById("nb-user-name");
            if (nbName) nbName.textContent = v;
          } catch (_) {}
        } else {
          const msg = (parsed && parsed.message) || "Gagal memperbarui profil";
          window.Toaster?.error(msg);
        }
        restore();
      };
      xhr.onerror = function () {
        window.Toaster?.error("Jaringan bermasalah");
        restore();
      };
      xhr.send(fd);
    });
  });

  pwForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    clearErrors(pwForm);
    const fd = new FormData(pwForm);
    const oldp = (fd.get("old_password") || "").toString();
    const np = (fd.get("new_password") || "").toString();
    const cp = (fd.get("confirm_password") || "").toString();
    if (!oldp) {
      setError("old_password", "Wajib diisi");
      return;
    }
    if (!np) {
      setError("new_password", "Wajib diisi");
      return;
    }
    if (!validPassword(np)) {
      setError("new_password", "Tidak valid");
      return;
    }
    if (cp !== np) {
      setError("confirm_password", "Tidak cocok");
      return;
    }

    showModal("Ubah Password", "Apakah Anda yakin mengubah password?", () => {
      const btn = document.getElementById("pw-save");
      const restore = disableButton(btn, "Menyimpan...");
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/pages/buyer/profile.php?action=changePassword", true);
      xhr.onload = function () {
        let parsed = null;
        try {
          parsed = JSON.parse(this.responseText || "null");
        } catch (_) {}
        if (this.status === 200 && parsed && parsed.success) {
          window.Toaster?.success(
            "Password berhasil diubah. Silakan login ulang."
          );
          setTimeout(() => {
            window.location.href = "/pages/auth/login.php";
          }, 1100);
        } else {
          const msg = (parsed && parsed.message) || "Gagal mengubah password";
          window.Toaster?.error(msg);
        }
        restore();
      };
      xhr.onerror = function () {
        window.Toaster?.error("Jaringan bermasalah");
        restore();
      };
      xhr.send(fd);
    });
  });

  // Settings Form
  if (settingsForm) {
    settingsForm.addEventListener("submit", function (e) {
      e.preventDefault();
      clearErrors(settingsForm);

      const btn = document.getElementById("settings-save");
      const restore = disableButton(btn, "Menyimpan...");

      const fd = new FormData(settingsForm);
      fd.append("action", "updatePreferences");

      const xhr = new XMLHttpRequest();
      xhr.open("POST", "", true);
      xhr.onload = function () {
        try {
          const parsed = JSON.parse(xhr.responseText);
          if (parsed.success) {
            window.Toaster?.success(
              parsed.message || "Pengaturan berhasil disimpan"
            );
          } else {
            const msg = parsed.message || "Gagal menyimpan pengaturan";
            window.Toaster?.error(msg);
          }
        } catch {
          window.Toaster?.error("Respons server tidak valid");
        }
        restore();
      };
      xhr.onerror = function () {
        window.Toaster?.error("Jaringan bermasalah");
        restore();
      };
      xhr.send(fd);
    });
  }
})();
