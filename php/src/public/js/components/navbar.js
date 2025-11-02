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
    const isOpenSellerMobile = () => btnSellerMobile.getAttribute("aria-expanded") === "true";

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
      if (!menuSellerMobile.contains(e.target) && !btnSellerMobile.contains(e.target)) closeMenuSellerMobile();
    });
    menuSellerMobile.addEventListener("click", (e) => {
      if (e.target && e.target.matches('a[role="menuitem"]')) closeMenuSellerMobile();
    });
  }
})();

window.handleLogout = async function (event) {
  event.preventDefault();

  try {
    const response = await fetch("/api/auth.php?action=logout", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
    });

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
