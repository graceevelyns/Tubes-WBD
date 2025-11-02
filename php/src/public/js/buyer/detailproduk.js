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
    xhr.open("POST", "/api/cart.php?action=addToCart", true);
    xhr.setRequestHeader("Content-Type", "application/json");

    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4) {
        addBtn.disabled = false;
        loading.style.display = "none";

        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const res = JSON.parse(xhr.responseText);

            if (res.success) {
              Toaster.success("Berhasil ditambahkan ke keranjang");

              const cartCount = res.cart_count || 0;
              const cartLinks = document.querySelectorAll(".nb-cart");
              cartLinks.forEach(link => {
                let badge = link.querySelector(".nb-cart-badge");
                if (cartCount > 0) {
                  if (!badge) {
                    badge = document.createElement("span");
                    badge.className = "nb-cart-badge";
                    badge.setAttribute("aria-label", "items in cart");
                    link.appendChild(badge);
                  }
                  badge.textContent = cartCount;
                  badge.style.display = "inline-block";
                } else if (badge) {
                  badge.style.display = "none";
                }
              });
            } else {
              Toaster.error(res.error || res.message || "Gagal menambahkan ke keranjang");
            }
          } catch (err) {
            console.error("Parse error:", err);
            Toaster.error("Respon server tidak valid");
          }
        } else {
          Toaster.error("Permintaan gagal (" + xhr.status + ")");
        }
      }
    };

    xhr.onerror = function () {
      addBtn.disabled = false;
      loading.style.display = "none";
      Toaster.error("Jaringan bermasalah");
    };

    xhr.send(JSON.stringify({
      product_id: productId,
      quantity: qty,
    }));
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
