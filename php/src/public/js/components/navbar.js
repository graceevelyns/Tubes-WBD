(function () {
  "use strict";

  const btn = document.querySelector("#nb-user-btn");
  const menu = document.querySelector("#nb-menu");

  if (btn && menu) {
    const openMenu = () => {
      btn.setAttribute("aria-expanded", "true");
      menu.classList.add("nb-show");
    };
    const closeMenu = () => {
      btn.setAttribute("aria-expanded", "false");
      menu.classList.remove("nb-show");
    };
    const isOpen = () => btn.getAttribute("aria-expanded") === "true";

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      isOpen() ? closeMenu() : openMenu();
    });
    btn.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        isOpen() ? closeMenu() : openMenu();
      }
      if (e.key === "Escape") closeMenu();
    });
    document.addEventListener("click", (e) => {
      if (!menu.contains(e.target) && !btn.contains(e.target)) closeMenu();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeMenu();
    });
    menu.addEventListener("click", (e) => {
      if (e.target && e.target.matches('a[role="menuitem"]')) closeMenu();
    });
  }

  const btnSellerMobile = document.querySelector("#nb-menu-btn-mobile");
  const menuSellerMobile = document.querySelector("#nb-seller-menu-mobile");

  if (btnSellerMobile && menuSellerMobile) {
    const openMenuSellerMobile = () => {
      btnSellerMobile.setAttribute("aria-expanded", "true");
      menuSellerMobile.classList.add("nb-show");
    };
    const closeMenuSellerMobile = () => {
      btnSellerMobile.setAttribute("aria-expanded", "false");
      menuSellerMobile.classList.remove("nb-show");
    };
    const isOpenSellerMobile = () =>
      btnSellerMobile.getAttribute("aria-expanded") === "true";

    btnSellerMobile.addEventListener("click", (e) => {
      e.stopPropagation();
      isOpenSellerMobile() ? closeMenuSellerMobile() : openMenuSellerMobile();
    });
    btnSellerMobile.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        isOpenSellerMobile() ? closeMenuSellerMobile() : openMenuSellerMobile();
      }
      if (e.key === "Escape") closeMenuSellerMobile();
    });
    document.addEventListener("click", (e) => {
      if (
        !menuSellerMobile.contains(e.target) &&
        !btnSellerMobile.contains(e.target)
      )
        closeMenuSellerMobile();
    });
    menuSellerMobile.addEventListener("click", (e) => {
      if (e.target && e.target.matches('a[role="menuitem"]'))
        closeMenuSellerMobile();
    });
  }

  const btnBuyerMobile = document.querySelector("#nb-menu-btn-mobile");
  const menuBuyerMobile = document.querySelector("#nb-buyer-menu-mobile");

  if (btnBuyerMobile && menuBuyerMobile) {
    const openMenuBuyerMobile = () => {
      btnBuyerMobile.setAttribute("aria-expanded", "true");
      menuBuyerMobile.classList.add("nb-show");
    };
    const closeMenuBuyerMobile = () => {
      btnBuyerMobile.setAttribute("aria-expanded", "false");
      menuBuyerMobile.classList.remove("nb-show");
    };
    const isOpenBuyerMobile = () =>
      btnBuyerMobile.getAttribute("aria-expanded") === "true";

    btnBuyerMobile.addEventListener("click", (e) => {
      e.stopPropagation();
      isOpenBuyerMobile() ? closeMenuBuyerMobile() : openMenuBuyerMobile();
    });
    btnBuyerMobile.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        isOpenBuyerMobile() ? closeMenuBuyerMobile() : openMenuBuyerMobile();
      }
      if (e.key === "Escape") closeMenuBuyerMobile();
    });
    document.addEventListener("click", (e) => {
      if (
        !menuBuyerMobile.contains(e.target) &&
        !btnBuyerMobile.contains(e.target)
      )
        closeMenuBuyerMobile();
    });
    menuBuyerMobile.addEventListener("click", (e) => {
      if (e.target && e.target.matches('a[role="menuitem"]'))
        closeMenuBuyerMobile();
    });
  }

  const btnBuyerDesktop = document.querySelector("#nb-menu-btn-desktop");
  const menuBuyerDesktop = document.querySelector("#nb-buyer-menu-desktop");

  if (btnBuyerDesktop && menuBuyerDesktop) {
    const openMenuBuyerDesktop = () => {
      btnBuyerDesktop.setAttribute("aria-expanded", "true");
      menuBuyerDesktop.classList.add("nb-show");
    };
    const closeMenuBuyerDesktop = () => {
      btnBuyerDesktop.setAttribute("aria-expanded", "false");
      menuBuyerDesktop.classList.remove("nb-show");
    };
    const isOpenBuyerDesktop = () =>
      btnBuyerDesktop.getAttribute("aria-expanded") === "true";

    btnBuyerDesktop.addEventListener("click", (e) => {
      e.stopPropagation();
      isOpenBuyerDesktop() ? closeMenuBuyerDesktop() : openMenuBuyerDesktop();
    });
    btnBuyerDesktop.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        isOpenBuyerDesktop() ? closeMenuBuyerDesktop() : openMenuBuyerDesktop();
      }
      if (e.key === "Escape") closeMenuBuyerDesktop();
    });
    document.addEventListener("click", (e) => {
      if (
        !menuBuyerDesktop.contains(e.target) &&
        !btnBuyerDesktop.contains(e.target)
      )
        closeMenuBuyerDesktop();
    });
    menuBuyerDesktop.addEventListener("click", (e) => {
      if (e.target && e.target.matches('a[role="menuitem"]'))
        closeMenuBuyerDesktop();
    });
  }
})();

window.handleLogout = async function (event) {
  event.preventDefault();

  try {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/auth.php?action=logout", true);
    xhr.setRequestHeader("Content-Type", "application/json");
    xhr.send();
    const response = {
      json: () => new Promise((resolve) => {
      xhr.onload = () => resolve(JSON.parse(xhr.responseText));
      })
    };

    const result = await response.json();

    if (result.success) {
      window.location.href = "/pages/buyer/dashboard.php";
    } else {
      console.error("Logout failed:", result.error);
      window.location.href = "/pages/buyer/dashboard.php";
    }
  } catch (error) {
    console.error("Logout error:", error);
    window.location.href = "/pages/buyer/dashboard.php";
  }
};

window.handleTopUpClick = function (event) {
  event.preventDefault();
  const modal = document.getElementById("nb-topup-modal");
  if (modal) {
    modal.setAttribute("aria-hidden", "false");
    const input = document.getElementById("nb-topup-amount");
    if (input) {
      setTimeout(() => input.focus(), 0);
    }
  }
};

(function () {
  const btn = document.getElementById("nb-balance-btn");
  const modal = document.getElementById("nb-topup-modal");
  if (!btn || !modal) return;

  const backdrop = modal.querySelector(".nb-modal-backdrop");
  const form = document.getElementById("nb-topup-form");
  const input = document.getElementById("nb-topup-amount");
  const cancel = document.getElementById("nb-topup-cancel");
  const errorEl = document.getElementById("nb-topup-error");
  const balanceEl = document.getElementById("nb-balance-amount");

  const open = () => {
    modal.setAttribute("aria-hidden", "false");
    errorEl.textContent = "";
    input.value = "";
    setTimeout(() => input.focus(), 0);
  };
  const close = () => {
    modal.setAttribute("aria-hidden", "true");
  };

  const formatRp = (n) => {
    try {
      const s = (n | 0).toString();
      return s.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    } catch {
      return n;
    }
  };

  btn.addEventListener("click", open);
  backdrop && backdrop.addEventListener("click", close);
  cancel && cancel.addEventListener("click", close);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorEl.textContent = "";
    const amount = parseInt(input.value, 10) || 0;
    if (amount <= 0) {
      errorEl.textContent = "Masukkan jumlah > 0";
      return;
    }

    try {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/users.php?action=topup", true);
      xhr.setRequestHeader("Content-Type", "application/json");
      xhr.send(JSON.stringify({ amount }));
      const res = {
        ok: xhr.status >= 200 && xhr.status < 300,
        json: () => new Promise((resolve) => {
          xhr.onload = () => resolve(JSON.parse(xhr.responseText));
        })
      };
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Top up gagal");
      }
      if (balanceEl) balanceEl.textContent = formatRp(data.balance);
      close();
    } catch (err) {
      errorEl.textContent = err.message || "Terjadi error";
    }
  });
})();
