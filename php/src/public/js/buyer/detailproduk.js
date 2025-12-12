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
          try {
            const res = JSON.parse(xhr.responseText);
            if (res.error) {
              Toaster.error(res.error);
            } else {
              Toaster.error("Permintaan gagal (" + xhr.status + ")");
            }
          } catch (err) {
            Toaster.error("Permintaan gagal (" + xhr.status + ")");
          }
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

  // Load reviews
  let currentReviewPage = 1;
  const reviewsPerPage = 5;

  async function loadReviews(page = 1) {
    const reviewsContainer = document.getElementById('reviewsContainer');
    const reviewsPagination = document.getElementById('reviewsPagination');

    try {
      reviewsContainer.innerHTML = '<div class="loading-reviews">Loading reviews...</div>';

      const response = await fetch(`/api/reviews.php?action=list&product_id=${productId}&page=${page}&limit=${reviewsPerPage}`);
      const data = await response.json();

      if (!data.success) {
        reviewsContainer.innerHTML = '<div class="loading-reviews">Failed to load reviews</div>';
        return;
      }

      if (data.data.length === 0) {
        reviewsContainer.innerHTML = `
          <div class="no-reviews">
            <div class="no-reviews-text">Belum ada review untuk produk ini</div>
          </div>
        `;
        reviewsPagination.innerHTML = '';
        return;
      }

      reviewsContainer.innerHTML = data.data.map(review => {
        const stars = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
        const reviewDate = new Date(review.created_at).toLocaleDateString('id-ID', {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        });

        let imagesHtml = '';
        if (review.images && review.images.length > 0) {
          imagesHtml = `
            <div class="review-images">
              ${review.images.map(img => `<img src="${img}" alt="Review image" class="review-image">`).join('')}
            </div>
          `;
        }

        let replyHtml = '';
        if (review.reply) {
          const replyDate = new Date(review.reply.created_at).toLocaleDateString('id-ID', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          });
          replyHtml = `
            <div class="review-reply">
              <div class="review-reply-header">
                <span class="review-reply-seller">${review.reply.seller_name} (Seller)</span>
                <span class="review-reply-date">${replyDate}</span>
              </div>
              <div class="review-reply-text">${review.reply.reply_text}</div>
            </div>
          `;
        }

        return `
          <div class="review-card">
            <div class="review-header">
              <div class="review-user">
                <div>
                  <div class="review-user-name">${review.buyer_name}</div>
                  <div class="review-rating">
                    ${Array.from({length: review.rating}, () => '<span class="star">★</span>').join('')}
                  </div>
                </div>
              </div>
              <div class="review-date">${reviewDate}</div>
            </div>
            ${review.review_text ? `<div class="review-text">${review.review_text}</div>` : ''}
            ${imagesHtml}
            ${replyHtml}
          </div>
        `;
      }).join('');

      // Pagination
      const { total_pages, page: currentPage } = data.pagination;
      if (total_pages > 1) {
        reviewsPagination.innerHTML = `
          <button class="pagination-btn" ${currentPage <= 1 ? 'disabled' : ''} onclick="loadReviewsPage(${currentPage - 1})">
            Previous
          </button>
          <span class="pagination-info">Page ${currentPage} of ${total_pages}</span>
          <button class="pagination-btn" ${currentPage >= total_pages ? 'disabled' : ''} onclick="loadReviewsPage(${currentPage + 1})">
            Next
          </button>
        `;
      } else {
        reviewsPagination.innerHTML = '';
      }

      currentReviewPage = currentPage;
    } catch (error) {
      console.error('Error loading reviews:', error);
      reviewsContainer.innerHTML = '<div class="loading-reviews">Error loading reviews</div>';
    }
  }

  window.loadReviewsPage = function(page) {
    loadReviews(page);
  };

  // Load reviews on page load
  loadReviews(1);
})();
