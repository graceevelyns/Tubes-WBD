function editProduct(productId) {
  window.location.href = `/pages/seller/edit-product.php?id=${productId}`;
}

let PM_DELETE_ID = null;
function openDeleteModal(productId, productName) {
  PM_DELETE_ID = productId;
  const m = document.getElementById('pm-delete-modal');
  const nameEl = document.getElementById('pm-delete-name');
  const idEl = document.getElementById('pm-delete-id');
  if (nameEl) nameEl.textContent = productName || '';
  if (idEl) idEl.textContent = String(productId || '');
  m?.classList.add('show');
}
function closeDeleteModal() {
  document.getElementById('pm-delete-modal')?.classList.remove('show');
  PM_DELETE_ID = null;
}
function deleteProduct(productId) {
  const row = document
    .querySelector(`button.btn-delete[onclick="deleteProduct(${productId})"]`)
    ?.closest('tr');
  const name = row?.querySelector('.product-name')?.getAttribute('title') || '';
  openDeleteModal(productId, name);
}
function confirmDelete() {
  if (!PM_DELETE_ID) return closeDeleteModal();
  const productId = PM_DELETE_ID;
  const btn = document.getElementById('pm-delete-confirm');
  if (btn) { btn.disabled = true; btn.textContent = 'Menghapus...'; }
  try {
    const xhr = new XMLHttpRequest();
    xhr.open('DELETE', `/api/store.php?action=deleteProduct&product_id=${encodeURIComponent(productId)}`, true);
    xhr.onload = function () {
      let res = null;
      try { res = JSON.parse(xhr.responseText || 'null'); } catch {}
      if (btn) { btn.disabled = false; btn.textContent = 'Hapus'; }
      if (xhr.status === 200 && res?.success) {
        try { window.Toaster?.success?.('Produk berhasil dihapus'); } catch {}
        closeDeleteModal();
        window.location.reload();
      } else {
        const msg = res?.error || 'Gagal menghapus produk';
        alert(msg);
      }
    };
    xhr.onerror = function () { if (btn) { btn.disabled = false; btn.textContent = 'Hapus'; } alert('Koneksi gagal. Coba lagi.'); };
    xhr.send();
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = 'Hapus'; }
    console.error('Delete error', e);
    alert('Terjadi kesalahan saat menghapus');
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const productContainer = document.getElementById("product-table-container");
  const errorMsg = document.getElementById("error-msg");
  const searchInput = document.getElementById("search-input");
  const categoryFilter = document.getElementById("category-filter");
  const stockFilter = document.getElementById("stock-filter");
  const sortSelect = document.getElementById("sort-select");
  const paginationContainer = document.querySelector(".pg-wrap");

  const urlParams = new URLSearchParams(window.location.search);
  let page = parseInt(urlParams.get("page")) || 1;
  const limit = parseInt(urlParams.get("limit")) || 10;

  let filters = {
    search: urlParams.get("search") || "",
    category_id: urlParams.get("category_id") || "",
    stock_status: urlParams.get("stock_status") || "",
    sort: urlParams.get("sort") || "newest",
  };

  searchInput.value = filters.search;
  categoryFilter.value = filters.category_id;
  stockFilter.value = filters.stock_status;
  sortSelect.value = filters.sort;

  let debounceTimer;

  function showSkeleton() {
    productContainer.innerHTML = `
      <div class="table-wrapper">
        <table class="products-table">
          <thead>
            <tr>
              <th>Thumbnail</th>
              <th>Nama</th>
              <th>Kategori</th>
              <th>Harga</th>
              <th>Stok</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${Array(5).fill().map(() => `
              <tr class="skeleton-row">
                <td><div class="skeleton-box" style="width: 70px; height: 70px; border-radius: 8px;"></div></td>
                <td><div class="skeleton-box" style="width: 200px;"></div></td>
                <td><div class="skeleton-box" style="width: 100px;"></div></td>
                <td><div class="skeleton-box" style="width: 120px;"></div></td>
                <td><div class="skeleton-box" style="width: 50px; margin: 0 auto;"></div></td>
                <td><div class="skeleton-box" style="width: 80px;"></div></td>
                <td><div class="skeleton-box" style="width: 150px;"></div></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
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
      action: "getSellerProducts",
      page,
      limit,
      search: params.search || filters.search || "",
      category_id: params.category_id || filters.category_id || "",
      stock_status: params.stock_status || filters.stock_status || "",
      sort: params.sort || filters.sort || "newest",
    });

    const newUrl = `${window.location.pathname}?${query.toString()}`;
    window.history.replaceState({}, "", newUrl);

    showSkeleton();

    const xhr = new XMLHttpRequest();
    xhr.open("GET", `/api/store.php?${query.toString()}`, true);
    xhr.withCredentials = true;

    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4) {
        try {
          if (xhr.status === 200) {
            const data = JSON.parse(xhr.responseText);
            const products = data.products;

            productContainer.innerHTML = "";
            errorMsg.textContent = "";

            if (!products || products.length === 0) {
              productContainer.innerHTML = `
                <div class="empty-state">
                  <p>Belum ada produk. Tambahkan produk pertama Anda!</p>
                </div>
              `;
              return;
            }

            let tableHTML = `
              <div class="table-wrapper">
                <table class="products-table">
                  <thead>
                    <tr>
                      <th>Thumbnail</th>
                      <th>Nama</th>
                      <th>Kategori</th>
                      <th>Harga</th>
                      <th>Stok</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
            `;

            products.forEach(p => {
              const stockStatus = p.stock > 10 ? 'Tersedia' : (p.stock > 0 ? 'Menipis' : 'Habis');
              const statusClass = stockStatus.toLowerCase();
              const isInAuction = p.is_in_auction === true || p.is_in_auction === 1 || p.is_in_auction === '1';
              
                tableHTML += `
                <tr>
                  <td>
                  <img 
                    src="${p.main_image_path}" 
                    alt="${p.product_name}"
                    class="product-thumbnail"
                  />
                  </td>
                  <td class="product-name" title="${p.product_name}">
                  ${p.product_name.length > 30 ? p.product_name.substring(0, 30) + '...' : p.product_name}
                  </td>
                  <td title="${p.category_name || '-'}">
                  ${p.category_name && p.category_name.length > 20 ? p.category_name.substring(0, 20) + '...' : (p.category_name || '-')}
                  </td>
                  <td class="product-price">Rp${Number(p.price).toLocaleString('id-ID')}</td>
                  <td class="product-stock">${p.stock}</td>
                  <td>
                  <span class="status-badge status-${statusClass}">
                    ${stockStatus}
                  </span>
                  ${isInAuction ? '<span class="status-badge status-auction">DALAM LELANG</span>' : ''}
                  </td>
                  <td class="action-buttons">
                  <button class="btn-reviews" onclick="window.location.href='/pages/seller/product-reviews.php?product_id=${p.product_id}'">Reviews</button>
                  ${isInAuction ? 
                    `<button class="btn-edit" disabled title="Tidak dapat diubah saat dalam lelang">Ubah</button>
                     <button class="btn-delete" disabled title="Tidak dapat dihapus saat dalam lelang">Hapus</button>
                     ` :
                    `<button class="btn-edit" onclick="editProduct(${p.product_id})">Ubah</button>
                     <button class="btn-delete" onclick="deleteProduct(${p.product_id})">Hapus</button>
                     <button class="btn-auction" onclick="createAuction(${p.product_id})">Jadikan Lelang</button>`
                  }
                  </td>
                </tr>
                `;
            });

            tableHTML += `
                  </tbody>
                </table>
              </div>
            `;

            productContainer.innerHTML = tableHTML;
            updatePagination(data.page, data.total_pages);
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

  categoryFilter.addEventListener("change", () => {
    filters.category_id = categoryFilter.value;
    fetchProducts(filters, true);
  });

  stockFilter.addEventListener("change", () => {
    filters.stock_status = stockFilter.value;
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

  fetchProducts(filters);
  const pmModal = document.getElementById('pm-delete-modal');
  if (pmModal) {
    pmModal.addEventListener('click', (e) => {
      if (e.target.id === 'pm-delete-modal') closeDeleteModal();
    });
  }
}); 