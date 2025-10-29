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
})();
