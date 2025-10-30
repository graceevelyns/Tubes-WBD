import { getUserFromCookie } from "../utils/userData.js";

document.addEventListener("DOMContentLoaded", () => {
  const productList = document.getElementById("product-list");
  const errorMsg = document.getElementById("error-msg");
  const searchInput = document.getElementById("search-input");
  const categorySelect = document.getElementById("category-select");
  const minPrice = document.getElementById("min-price");
  const maxPrice = document.getElementById("max-price");
  const filterBtn = document.getElementById("filter-btn");
  const paginationContainer = document.querySelector(".pg-wrap");

  const urlParams = new URLSearchParams(window.location.search);
  let page = parseInt(urlParams.get("page")) || 1;
  const limit = parseInt(urlParams.get("limit")) || 4;

  let filters = {
    search: urlParams.get("search") || "",
    category_id: urlParams.get("category_id") || "",
    min_price: urlParams.get("min_price") || "",
    max_price: urlParams.get("max_price") || "",
  };

  searchInput.value = filters.search;
  categorySelect.value = filters.category_id;
  minPrice.value = filters.min_price;
  maxPrice.value = filters.max_price;

  let debounceTimer;

  function showSkeleton() {
    productList.innerHTML = "";
    for (let i = 0; i < 8; i++) {
      const skeleton = document.createElement("div");
      skeleton.className = "product-card skeleton";
      skeleton.innerHTML = `
        <div class="product-image skeleton-box"></div>
        <div class="product-content">
          <div class="skeleton-line short"></div>
          <div class="skeleton-line medium"></div>
          <div class="skeleton-line long"></div>
        </div>
      `;
      productList.appendChild(skeleton);
    }
  }

function renderPagination(currentPage, totalPages) {
    if (!paginationContainer) return;
    paginationContainer.innerHTML = "";

    if (totalPages <= 1) return;

    const prev = document.createElement("a");
    prev.className = "pg-btn pg-prev";
    prev.innerHTML = '<img src="/assets/dropdown.svg" alt="prev">';
    if (currentPage > 1) {
      prev.href = `?page=${currentPage - 1}`;
    } else {
      prev.classList.add("disabled");
    }
    paginationContainer.appendChild(prev);

    const startPage = Math.max(1, currentPage - 2);
    const endPage = Math.min(totalPages, currentPage + 2);

    for (let i = startPage; i <= endPage; i++) {
      const btn = document.createElement("a");
      btn.className = "pg-btn" + (i === currentPage ? " active" : "");
      btn.href = `?page=${i}`;
      btn.textContent = i;
      paginationContainer.appendChild(btn);
    }

    const next = document.createElement("a");
    next.className = "pg-btn pg-next";
    next.innerHTML = '<img src="/assets/dropdown.svg" alt="next">';
    if (currentPage < totalPages) {
      next.href = `?page=${currentPage + 1}`;
    } else {
      next.classList.add("disabled");
    }
    paginationContainer.appendChild(next);

    const selectWrap = document.createElement("div");
    selectWrap.className = "pg-select-wrap";
    
    const select = document.createElement("select");
    select.className = "pg-select";
    
    const choices = [4, 8, 12, 16];
    choices.forEach(opt => {
      const option = document.createElement("option");
      option.value = opt;
      option.textContent = opt;
      if (opt === limit) option.selected = true;
      select.appendChild(option);
    });
    
    select.addEventListener("change", (e) => {
      const newLimit = e.target.value;
      const params = new URLSearchParams(window.location.search);
      params.set("limit", newLimit);
      params.set("page", 1);
      window.location.href = `${window.location.pathname}?${params.toString()}`;
    });
    
    selectWrap.appendChild(select);
    paginationContainer.appendChild(selectWrap);
  }

  function fetchProducts(params = {}, resetPage = false) {
    if (resetPage) page = 1;

    const query = new URLSearchParams({
      action: "getAllProducts",
      page,
      limit,
      search: params.search || filters.search || "",
      category_id: params.category_id || filters.category_id || "",
      min_price: params.min_price || filters.min_price || "",
      max_price: params.max_price || filters.max_price || "",
    });

    const newUrl = `${window.location.pathname}?${query.toString()}`;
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

            if (!products || products.length === 0) {
              productList.innerHTML = "<p>Tidak ada produk tersedia.</p>";
              renderPagination(1, 1);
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
                    src="${p.main_image_path}" 
                    alt="${p.product_name}" 
                    class="product-image" 
                    loading="lazy"
                  />
                  ${p.stock === 0 ? '<div class="stock-overlay">Stok Habis</div>' : ''}
                </div>
                <div class="product-content">
                  <div class="product-name">${p.product_name}</div>
                  <div class="product-price">Rp${Number(p.price).toLocaleString("id-ID")}</div>
                  <div class="product-store" data-store-id="${p.store_id}">${p.store_name}</div>
                  <button class="detail-button" data-product-id="${p.product_id}" ${p.stock === 0 ? "disabled" : ""}>Detail</button>
                </div>
              `;
              productList.appendChild(card);
            });

            renderPagination(data.page, data.total_pages);
          } else {
            errorMsg.textContent = "Gagal memuat produk. Server error.";
          }
        } catch (err) {
          console.error("Error parsing JSON:", err);
          errorMsg.textContent = "Respon server tidak valid.";
        }
      }
    };

    xhr.onerror = function () {
      errorMsg.textContent = "Terjadi kesalahan koneksi ke server.";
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

  filterBtn.addEventListener("click", () => {
    filters = {
      search: searchInput.value,
      category_id: categorySelect.value,
      min_price: minPrice.value,
      max_price: maxPrice.value,
    };
    fetchProducts(filters, true);
  });

  document.addEventListener("click", (e) => {
    if (e.target.matches(".pg-btn") && e.target.href) {
      e.preventDefault();
      const targetUrl = new URL(e.target.href);
      page = parseInt(targetUrl.searchParams.get("page")) || 1;
      fetchProducts(filters);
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
      const storeId = e.target.getAttribute("data-store-id");
      if (storeId) {
        window.location.href = `/pages/buyer/detailstore.php?id=${storeId}`;
      }
    }
  });

  fetchProducts(filters);
});
