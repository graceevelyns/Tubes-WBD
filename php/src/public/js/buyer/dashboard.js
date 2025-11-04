document.addEventListener("DOMContentLoaded", () => {
  const productList = document.getElementById("product-list");
  const errorMsg = document.getElementById("error-msg");
  const searchInput = document.getElementById("search-input");
  const categoryMsRoot = document.getElementById("category-ms");
  const minPrice = document.getElementById("min-price");
  const maxPrice = document.getElementById("max-price");
  const sortSelect = document.getElementById("sort-select");
  const paginationContainer = document.querySelector(".pg-wrap");

  const urlParams = new URLSearchParams(window.location.search);
  let page = parseInt(urlParams.get("page")) || 1;
  const limit = parseInt(urlParams.get("limit")) || 8;

  let filters = {
    search: urlParams.get("search") || "",
    category_ids:
      urlParams.get("category_ids") ||
      (urlParams.get("category_id") ? String(urlParams.get("category_id")) : ""),
    min_price: urlParams.get("min_price") || "",
    max_price: urlParams.get("max_price") || "",
    sort: urlParams.get("sort") || "stock_desc",
  };

  function initMultiSelect(root) {
    if (!root) return null;
    const btn = root.querySelector('.ms-btn');
    const getChecks = () => Array.from(root.querySelectorAll('input[type="checkbox"]'));
    const placeholder = root.getAttribute('data-placeholder') || 'Pilih';

    const updateLabel = () => {
      const checks = getChecks();
      const selected = checks.filter(c => c.checked);
      if (selected.length === 0) {
        btn.textContent = placeholder;
      } else if (selected.length <= 2) {
        const names = selected.map(c => (c.parentElement?.querySelector('span')?.textContent || '').trim()).filter(Boolean);
        btn.textContent = names.join(', ');
      } else {
        btn.textContent = `${selected.length} kategori`;
      }
    };

    const get = () => getChecks().filter(c => c.checked).map(c => c.value);
    const set = (csv) => {
      const setVals = new Set((csv || '').split(',').map(v => v.trim()).filter(Boolean));
      getChecks().forEach(c => c.checked = setVals.has(c.value));
      updateLabel();
    };

    btn?.addEventListener('click', () => {
      const isOpen = root.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(isOpen));
    });
    document.addEventListener('click', (e) => {
      if (!root.contains(e.target)) {
        root.classList.remove('open');
        btn?.setAttribute('aria-expanded', 'false');
      }
    });
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        root.classList.remove('open');
        btn?.setAttribute('aria-expanded', 'false');
      }
    });

    updateLabel();
    return { root, btn, get, set, updateLabel };
  }

  searchInput.value = filters.search;
  const categoryMs = initMultiSelect(categoryMsRoot);
  if (categoryMs) categoryMs.set(filters.category_ids);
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
      action: "getAllProducts",
      page,
      limit,
      search: params.search || filters.search || "",
      category_ids: params.category_ids || filters.category_ids || "",
      min_price: params.min_price || filters.min_price || "",
      max_price: params.max_price || filters.max_price || "",
      sort: params.sort || filters.sort || "stock_desc",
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
            errorMsg.style.display = "none";

            if (!products || products.length === 0) {
              productList.innerHTML = `
                <div class="empty-state" style="grid-column: 1 / -1;">
                  <p>Tidak ada produk tersedia.</p>
                </div>
              `;
              return;
            }

            const seen = new Set();
            const uniqueProducts = [];
            for (const p of products) {
              if (!seen.has(p.product_id)) {
                seen.add(p.product_id);
                uniqueProducts.push(p);
              }
            }

            const inStock = [];
            const outOfStock = [];
            uniqueProducts.forEach((p) => {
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

  if (categoryMs) {
    categoryMs.root.addEventListener('change', (e) => {
      if (e.target && e.target.type === 'checkbox') {
        filters.category_ids = categoryMs.get().join(',');
        categoryMs.updateLabel();
        fetchProducts(filters, true);
      }
    });
  }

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
      const storeId = e.target.getAttribute("data-store-id");
      if (storeId) {
        window.location.href = `/pages/buyer/detailstore.php?id=${storeId}`;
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
        window.location.href = `${window.location.pathname}?${params.toString()}`;
      });
    }
  }

  const filterToggleBtn = document.getElementById('filter-toggle-btn');
  const filterModal = document.getElementById('filter-modal');
  const filterModalClose = document.getElementById('filter-modal-close');
  const filterApplyBtn = document.getElementById('filter-apply-btn');
  const filterResetBtn = document.getElementById('filter-reset-btn');

  const searchInputMobile = document.getElementById('search-input-mobile');
  const categoryMsMobileRoot = document.getElementById('category-ms-mobile');
  const categoryMsMobile = initMultiSelect(categoryMsMobileRoot);
  const minPriceMobile = document.getElementById('min-price-mobile');
  const maxPriceMobile = document.getElementById('max-price-mobile');
  const sortSelectMobile = document.getElementById('sort-select-mobile');

  if (filterToggleBtn && filterModal) {
    searchInputMobile.value = filters.search;
    categoryMsMobile && categoryMsMobile.set(filters.category_ids);
    minPriceMobile.value = filters.min_price;
    maxPriceMobile.value = filters.max_price;
    sortSelectMobile.value = filters.sort;

    filterToggleBtn.addEventListener('click', () => {
      filterModal.classList.add('active');
      document.body.style.overflow = 'hidden';
    });

    const closeModal = () => {
      filterModal.classList.remove('active');
      document.body.style.overflow = '';
    };

    filterModalClose.addEventListener('click', closeModal);

    filterModal.addEventListener('click', (e) => {
      if (e.target === filterModal) {
        closeModal();
      }
    });

    filterApplyBtn.addEventListener('click', () => {
      filters.search = searchInputMobile.value;
      filters.category_ids = (categoryMsMobile ? categoryMsMobile.get() : []).join(',');
      filters.min_price = minPriceMobile.value;
      filters.max_price = maxPriceMobile.value;
      filters.sort = sortSelectMobile.value;

      searchInput.value = filters.search;
      categoryMs && categoryMs.set(filters.category_ids);
      minPrice.value = filters.min_price;
      maxPrice.value = filters.max_price;
      sortSelect.value = filters.sort;

      fetchProducts(filters, true);
      closeModal();
    });

    filterResetBtn.addEventListener('click', () => {
      searchInputMobile.value = '';
      categoryMsMobile && categoryMsMobile.set('');
      minPriceMobile.value = '';
      maxPriceMobile.value = '';
      sortSelectMobile.value = 'stock_desc';

      filters.search = '';
      filters.category_ids = '';
      filters.min_price = '';
      filters.max_price = '';
      filters.sort = 'stock_desc';

      searchInput.value = '';
      categoryMs && categoryMs.set('');
      minPrice.value = '';
      maxPrice.value = '';
      sortSelect.value = 'stock_desc';

      fetchProducts(filters, true);
    });
  }

  fetchProducts(filters);
});