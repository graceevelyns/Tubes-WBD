import { escapeHtml } from '../utils/sanitize.js';

document.addEventListener("DOMContentLoaded", () => {
  const productList = document.getElementById("product-list");
  const errorMsg = document.getElementById("error-msg");
  const searchInput = document.getElementById("search-input");
  const categorySelect = document.getElementById("category-select");
  const minPrice = document.getElementById("min-price");
  const maxPrice = document.getElementById("max-price");
  const sortSelect = document.getElementById("sort-select");
  const paginationContainer = document.querySelector(".pg-wrap");

  const urlParams = new URLSearchParams(window.location.search);
  let page = parseInt(urlParams.get("page")) || 1;
  const limit = parseInt(urlParams.get("limit")) || 8;
  const storeId = window.CURRENT_STORE_ID || 0;

  let filters = {
    search: urlParams.get("search") || "",
    category_id: urlParams.get("category_id") || "",
    min_price: urlParams.get("min_price") || "",
    max_price: urlParams.get("max_price") || "",
    sort: urlParams.get("sort") || "stock_desc",
  };

  searchInput.value = filters.search;
  categorySelect.value = filters.category_id;
  minPrice.value = filters.min_price;
  maxPrice.value = filters.max_price;
  sortSelect.value = filters.sort;

  let debounceTimer;

  function showSkeleton() {
    errorMsg.textContent = "";
    errorMsg.style.display = "none";

    productList.innerHTML = "";
    for (let i = 0; i < 8; i++) {
      const skeleton = document.createElement("div");
      skeleton.className = "product-card skeleton";
      skeleton.innerHTML = `
        <div class="product-image-wrapper">
          <div class="skeleton-box"></div>
        </div>
        <div class="product-content">
          <div class="skeleton-line short"></div>
          <div class="skeleton-line medium"></div>
          <div class="skeleton-line long"></div>
        </div>
      `;
      productList.appendChild(skeleton);
    }
  }

  function updatePagination(currentPage, totalPages) {
    if (!paginationContainer) return;

    const pgBtns = paginationContainer.querySelectorAll('.pg-btn');
    pgBtns.forEach(btn => {
      if (btn.classList.contains('pg-prev')) {
        if (currentPage > 1) {
          const params = new URLSearchParams(filters);
          params.set('page', currentPage - 1);
          params.set('limit', limit);
          params.set('id', storeId);
          btn.href = `?${params.toString()}`;
          btn.classList.remove('disabled');
        } else {
          btn.href = '#';
          btn.classList.add('disabled');
        }
      } else if (btn.classList.contains('pg-next')) {
        if (currentPage < totalPages) {
          const params = new URLSearchParams(filters);
          params.set('page', currentPage + 1);
          params.set('limit', limit);
          params.set('id', storeId);
          btn.href = `?${params.toString()}`;
          btn.classList.remove('disabled');
        } else {
          btn.href = '#';
          btn.classList.add('disabled');
        }
      } else if (!isNaN(parseInt(btn.textContent))) {
        const pageNum = parseInt(btn.textContent);
        const params = new URLSearchParams(filters);
        params.set('page', pageNum);
        params.set('limit', limit);
        params.set('id', storeId);
        btn.href = `?${params.toString()}`;
        if (pageNum === currentPage) {
          btn.classList.add('active');
        } else {
          btn.classList.remove('active');
        }
      }
    });
  }

  function fetchProducts(params = {}, resetPage = false) {
    if (resetPage) page = 1;

    const query = new URLSearchParams({
      action: "getProductsByStore",
      store_id: storeId,
      page,
      limit,
      search: params.search || filters.search || "",
      category_id: params.category_id || filters.category_id || "",
      min_price: params.min_price || filters.min_price || "",
      max_price: params.max_price || filters.max_price || "",
      sort: params.sort || filters.sort || "stock_desc",
    });

    const newUrlParams = new URLSearchParams(query);
    newUrlParams.set('id', storeId);
    const newUrl = `${window.location.pathname}?${newUrlParams.toString()}`;
    window.history.replaceState({}, "", newUrl);

    showSkeleton();

    const xhr = new XMLHttpRequest();
    xhr.open("GET", `/api/products.php?${query.toString()}`, true);
    xhr.withCredentials = true;

    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4) {
        try {
          if (xhr.status === 200) {
            const data = JSON.parse(xhr.responseText);
            const products = data.products;

            productList.innerHTML = "";
            errorMsg.textContent = "";
            errorMsg.style.display = "none";

            if (!products || products.length === 0) {
              productList.innerHTML = `
                <div class="empty-state" style="grid-column: 1 / -1;">
                  <p>Tidak ada produk tersedia.</p>
                </div>
              `;
              if (paginationContainer) {
                paginationContainer.innerHTML = "";
              }
              return;
            }

            const inStock = [];
            const outOfStock = [];
            products.forEach((p) => {
              if (p.stock > 0) inStock.push(p);
              else outOfStock.push(p);
            });
            const sortedProducts = [...inStock, ...outOfStock];

            sortedProducts.forEach((p) => {
              const card = document.createElement("div");
              card.className = "product-card";
              if (p.stock === 0) card.classList.add("out-of-stock");

              card.innerHTML = `
                <div class="product-image-wrapper">
                  <img
                    src="${escapeHtml(p.main_image_path)}"
                    alt="${escapeHtml(p.product_name)}"
                    class="product-image"
                    loading="lazy"
                  />
                  ${p.stock === 0 ? '<div class="stock-overlay">Stok Habis</div>' : ''}
                </div>
                <div class="product-content">
                  <div class="product-name">${escapeHtml(p.product_name)}</div>
                  <div class="product-price">Rp${Number(p.price).toLocaleString("id-ID")}</div>
                  <div class="product-store" data-store-id="${p.store_id}">${escapeHtml(p.store_name)}</div>
                  <button class="detail-button" data-product-id="${p.product_id}" ${p.stock === 0 ? "disabled" : ""}>
                    ${p.stock === 0 ? 'Stok Habis' : 'Lihat Detail'}
                  </button>
                </div>
              `;
              productList.appendChild(card);
            });

            updatePagination(data.page, data.total_pages);
          } else {
            errorMsg.textContent = "Gagal memuat produk. Server error.";
            errorMsg.style.display = "block";
          }
        } catch (err) {
          console.error("Error parsing JSON:", err);
          errorMsg.textContent = "Respon server tidak valid.";
          errorMsg.style.display = "block";
        }
      }
    };

    xhr.onerror = function () {
      errorMsg.textContent = "Terjadi kesalahan koneksi ke server.";
      errorMsg.style.display = "block";
    };

    xhr.send();
  }

  searchInput.addEventListener("input", () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      filters.search = searchInput.value;
      fetchProducts(filters, true);
    }, 500);
  });

  categorySelect.addEventListener("change", () => {
    filters.category_id = categorySelect.value;
    fetchProducts(filters, true);
  });

  minPrice.addEventListener("change", () => {
    filters.min_price = minPrice.value;
    fetchProducts(filters, true);
  });

  maxPrice.addEventListener("change", () => {
    filters.max_price = maxPrice.value;
    fetchProducts(filters, true);
  });

  sortSelect.addEventListener("change", () => {
    filters.sort = sortSelect.value;
    fetchProducts(filters, true);
  });

  document.addEventListener("click", (e) => {
    if (e.target.matches(".pg-btn") && e.target.href && !e.target.classList.contains('disabled')) {
      e.preventDefault();
      const targetUrl = new URL(e.target.href, window.location.origin);
      page = parseInt(targetUrl.searchParams.get("page")) || 1;
      fetchProducts(filters);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    if (e.target.matches(".detail-button")) {
      e.preventDefault();
      const productId = e.target.getAttribute("data-product-id");
      if (productId && !e.target.disabled) {
        window.location.href = `/pages/buyer/detailproduk.php?id=${productId}`;
      }
    }

    if (e.target.matches(".product-store")) {
      e.preventDefault();
      const storeIdAttr = e.target.getAttribute("data-store-id");
      if (storeIdAttr) {
        window.location.href = `/pages/buyer/detailstore.php?id=${storeIdAttr}`;
      }
    }
  });

  if (paginationContainer) {
    const selectElement = paginationContainer.querySelector('.pg-select');
    if (selectElement) {
      selectElement.addEventListener('change', (e) => {
        const newLimit = e.target.value;
        const params = new URLSearchParams(filters);
        params.set('limit', newLimit);
        params.set('page', 1);
        params.set('id', storeId);
        window.location.href = `${window.location.pathname}?${params.toString()}`;
      });
    }
  }

  fetchProducts(filters);
});
