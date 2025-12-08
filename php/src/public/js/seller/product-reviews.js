const API_BASE = '/api';

let currentProductId = null;
let currentPage = 1;
const reviewsPerPage = 10;

function esc(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function showToast(message, type = 'success') {
    if (window.Toaster) {
        window.Toaster[type](message);
    }
}

async function loadReviews(productId, page = 1) {
    if (!productId) return;
    
    currentProductId = productId;
    currentPage = page;

    const reviewsContainer = document.getElementById('reviewsContainer');
    const reviewsPagination = document.getElementById('reviewsPagination');

    try {
        reviewsContainer.innerHTML = '<div class="loading">Memuat reviews...</div>';

        const response = await fetch(`${API_BASE}/reviews.php?action=list&product_id=${productId}&page=${page}&limit=${reviewsPerPage}`);
        const data = await response.json();

        if (!data.success) {
            reviewsContainer.innerHTML = '<div class="error">Gagal memuat reviews</div>';
            return;
        }

        if (data.data.length === 0) {
            reviewsContainer.innerHTML = '<div class="no-reviews">Belum ada review untuk produk ini</div>';
            reviewsPagination.innerHTML = '';
            return;
        }

        reviewsContainer.innerHTML = data.data.map(review => renderReviewCard(review)).join('');

        // Pagination
        const { total_pages, page: currentPage } = data.pagination;
        if (total_pages > 1) {
            let paginationHtml = '<div class="pagination">';
            
            if (currentPage > 1) {
                paginationHtml += `<button onclick="loadReviews(${productId}, ${currentPage - 1})" class="page-btn">‹ Prev</button>`;
            }
            
            for (let i = 1; i <= total_pages; i++) {
                if (i === currentPage) {
                    paginationHtml += `<button class="page-btn active">${i}</button>`;
                } else if (i === 1 || i === total_pages || (i >= currentPage - 2 && i <= currentPage + 2)) {
                    paginationHtml += `<button onclick="loadReviews(${productId}, ${i})" class="page-btn">${i}</button>`;
                } else if (i === currentPage - 3 || i === currentPage + 3) {
                    paginationHtml += `<span class="page-dots">...</span>`;
                }
            }
            
            if (currentPage < total_pages) {
                paginationHtml += `<button onclick="loadReviews(${productId}, ${currentPage + 1})" class="page-btn">Next ›</button>`;
            }
            
            paginationHtml += '</div>';
            reviewsPagination.innerHTML = paginationHtml;
        } else {
            reviewsPagination.innerHTML = '';
        }

    } catch (error) {
        console.error('Error loading reviews:', error);
        reviewsContainer.innerHTML = '<div class="error">Terjadi kesalahan saat memuat reviews</div>';
    }
}

function renderReviewCard(review) {
    const reviewDate = new Date(review.created_at).toLocaleDateString('id-ID', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });

    const stars = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);

    let imagesHtml = '';
    if (review.images && review.images.length > 0) {
        imagesHtml = `
            <div class="review-images">
                ${review.images.map(img => `<img src="${esc(img)}" alt="Review image" class="review-image">`).join('')}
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
            <div class="seller-reply">
                <div class="reply-label">Your Reply</div>
                <div class="reply-text">${esc(review.reply.reply_text)}</div>
                <div class="reply-date">${replyDate}</div>
            </div>
        `;
    } else {
        replyHtml = `
            <div class="reply-form" id="reply-form-${review.review_id}">
                <textarea 
                    id="reply-text-${review.review_id}" 
                    placeholder="Balas review ini (max 500 karakter)..." 
                    maxlength="500"
                    rows="3"
                    class="reply-textarea"></textarea>
                <div class="reply-actions">
                    <button onclick="submitReply(${review.review_id})" class="btn-reply">Kirim Balasan</button>
                </div>
            </div>
        `;
    }

    return `
        <div class="review-card" data-review-id="${review.review_id}">
            <div class="review-header">
                <div class="review-user">
                    <div class="user-name">${esc(review.buyer_name)}</div>
                    <div class="review-rating">${stars}</div>
                </div>
                <div class="review-date">${reviewDate}</div>
            </div>
            ${review.review_text ? `<div class="review-text">${esc(review.review_text)}</div>` : ''}
            ${imagesHtml}
            ${replyHtml}
        </div>
    `;
}

async function submitReply(reviewId) {
    const textarea = document.getElementById(`reply-text-${reviewId}`);
    const replyText = textarea.value.trim();

    if (!replyText) {
        showToast('Balasan tidak boleh kosong', 'error');
        return;
    }

    if (replyText.length > 500) {
        showToast('Balasan maksimal 500 karakter', 'error');
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/reviews.php?action=reply`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                review_id: reviewId,
                reply_text: replyText
            })
        });

        const data = await response.json();

        if (response.ok && data.success) {
            showToast('Balasan berhasil dikirim!', 'success');
            // Reload reviews to show the new reply
            loadReviews(currentProductId, currentPage);
        } else {
            showToast(data.error || 'Gagal mengirim balasan', 'error');
        }
    } catch (error) {
        console.error('Error submitting reply:', error);
        showToast('Terjadi kesalahan saat mengirim balasan', 'error');
    }
}

// Make functions globally available
window.loadReviews = loadReviews;
window.submitReply = submitReply;
