(() => {
  "use strict";
  const price = window.PRODUCT_PRICE || 0;
  const stock = window.PRODUCT_STOCK || 0;
  const productId = window.PRODUCT_ID || 0;

  const qminus = document.getElementById("qminus");
  const qplus = document.getElementById("qplus");
  const qtyEl = document.getElementById("qty");
  const subtEl = document.getElementById("subtot");
  const addBtn = document.getElementById("addcart");
  const loading = document.getElementById("loading");

  function rupiah(n) {
    return "Rp" + (n || 0).toLocaleString("id-ID");
  }
  function clamp() {
    let v = parseInt(qtyEl.value || "1", 10);
    if (!Number.isFinite(v) || v < 1) v = 1;
    if (v > stock) v = stock;
    qtyEl.value = v;
    subtEl.textContent = rupiah(v * price);
  }

  qminus?.addEventListener("click", () => {
    qtyEl.value = Math.max(1, parseInt(qtyEl.value || "1", 10) - 1);
    clamp();
  });
  qplus?.addEventListener("click", () => {
    qtyEl.value = Math.min(stock, parseInt(qtyEl.value || "1", 10) + 1);
    clamp();
  });
  qtyEl?.addEventListener("input", clamp);
  clamp();

  addBtn?.addEventListener("click", () => {
    const qty = parseInt(qtyEl.value || "1", 10);
    if (!qty || qty < 1) return Toaster.warn("Jumlah tidak valid");
    if (qty > stock) return Toaster.warn("Melebihi stok tersedia");

    addBtn.disabled = true;
    loading.style.display = "block";

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/cart/add_to_cart.php", true);
    xhr.setRequestHeader("Content-Type", "application/x-www-form-urlencoded");
    xhr.onload = function () {
      addBtn.disabled = false;
      loading.style.display = "none";
      try {
        const res = JSON.parse(this.responseText);
        if (this.status === 200 && res.success) {
          Toaster.success("Berhasil ditambahkan ke keranjang");
          const link = document.querySelector(".nb-cart");
          let badge = link?.querySelector(".nb-cart-badge");
          if (link) {
            if (!badge) {
              badge = document.createElement("span");
              badge.className = "nb-cart-badge";
              link.appendChild(badge);
            }
            badge.textContent = res.cart_count;
            badge.style.display = res.cart_count > 0 ? "inline-block" : "none";
          }
        } else {
          Toaster.error(res.message || "Gagal menambahkan ke keranjang");
        }
      } catch {
        Toaster.error("Respon server tidak valid");
      }
    };
    xhr.onerror = () => {
      addBtn.disabled = false;
      loading.style.display = "none";
      Toaster.error("Jaringan bermasalah");
    };
    xhr.send(
      "product_id=" +
        encodeURIComponent(productId) +
        "&qty=" +
        encodeURIComponent(qty)
    );
  });

  document.addEventListener("click", (e) => {
    if (e.target.matches(".detailproduk-store-name")) {
      e.preventDefault();
      const storeId = e.target.getAttribute("data-store-id");
      if (storeId) {
        window.location.href = `/pages/buyer/detailstore.php?id=${storeId}`;
      }
    }
  });
})();
