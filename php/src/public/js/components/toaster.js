(() => {
  "use strict";

  const ROOT_ID = "toaster-root";
  const DEFAULT_TTL = 2400;

  function ensureRoot() {
    let root = document.getElementById(ROOT_ID);
    if (!root) {
      root = document.createElement("div");
      root.id = ROOT_ID;
      root.className = "toaster-root";
      root.setAttribute("aria-live", "polite");
      root.setAttribute("aria-atomic", "true");
      document.body.appendChild(root);
    }
    return root;
  }

  function iconFor(type) {
    if (type === "success") {
      return '<svg class="toast-icon" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M16.667 5.833L8.333 14.167 5 10.833" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    if (type === "warn") {
      return '<svg class="toast-icon" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M10 3.333L17.5 16.667H2.5L10 3.333Z" stroke="currentColor" stroke-width="2"/><path d="M10 8.333V11.667" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="10" cy="14.167" r="1" fill="currentColor"/></svg>';
    }
    return '<svg class="toast-icon" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M15 5L5 15M5 5l10 10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  }

  function createToast({
    type = "success",
    message = "",
    ttl = DEFAULT_TTL,
  } = {}) {
    const root = ensureRoot();
    const el = document.createElement("div");
    const safeType = ["success", "warn", "error"].includes(type)
      ? type
      : "success";
    el.className = `toast ${safeType}`;
    el.setAttribute("role", safeType === "error" ? "alert" : "status");
    el.innerHTML = `
      ${iconFor(safeType)}
      <div class="toast-message"></div>
      <button class="toast-close" aria-label="Tutup">×</button>
    `;
    el.querySelector(".toast-message").textContent = message;

    const closeBtn = el.querySelector(".toast-close");
    let closing = false;
    const close = () => {
      if (closing) return;
      closing = true;
      el.style.animation = "toast-out 160ms ease-in forwards";
      setTimeout(() => {
        el.remove();
      }, 170);
    };
    closeBtn.addEventListener("click", close);

    root.appendChild(el);

    const to = setTimeout(close, Math.max(1200, Number(ttl) || DEFAULT_TTL));
    el.addEventListener("pointerenter", () => clearTimeout(to), { once: true });
  }

  const API = {
    show: ({ type, message, ttl } = {}) => createToast({ type, message, ttl }),
    success: (message, opts = {}) =>
      createToast({ type: "success", message, ttl: opts.ttl }),
    warn: (message, opts = {}) =>
      createToast({ type: "warn", message, ttl: opts.ttl }),
    error: (message, opts = {}) =>
      createToast({ type: "error", message, ttl: opts.ttl }),
  };
  try {
    window.Toaster = Object.freeze(API);
  } catch (_) {
    window.Toaster = API;
  }
})();
