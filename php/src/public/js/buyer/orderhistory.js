const API_BASE = '/api/orders.php';

let orders = [];
let searchQuery = "";
let statusFilter = "all";
let nextCursor = null;
let hasMore = true;
let isLoading = false;

const statusLabels = {
    "waiting_approval": "waiting approval",
    "approved": "approved",
    "rejected": "rejected",
    "on_delivery": "on delivery",
    "received": "received"
};

function esc(s) {
    return String(s || "").replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
}

async function loadOrders(reset = false) {
    if (isLoading) {
        console.log('Already loading, skipping...');
        return;
    }
    if (!reset && !hasMore) {
        console.log('No more data, skipping...');
        return;
    }

    console.log('Loading orders, reset:', reset, 'cursor:', nextCursor);
    isLoading = true;
    updateLoadMoreButton();

    try {
        if (reset) {
            orders = [];
            nextCursor = null;
            hasMore = true;
        }

        const cursor = reset ? '' : (nextCursor || '');
        const url = `${API_BASE}?action=list&cursor_limit=2${cursor ? '&cursor=' + encodeURIComponent(cursor) : ''}`;

        console.log('Fetching:', url);

        const response = await fetch(url, {
            method: 'GET',
            credentials: 'include'
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        console.log('Response data:', data);

        if (data.success) {
            orders = reset ? data.data : [...orders, ...data.data];

            if (data.pagination) {
                nextCursor = data.pagination.next_cursor;
                hasMore = data.pagination.has_more;
                console.log('Pagination:', data.pagination);
            } else {
                hasMore = false;
            }

            console.log('Total orders now:', orders.length);
            renderOrders();
        } else {
            showToast(data.error || "Gagal memuat daftar pesanan", "error");
        }
    } catch (err) {
        console.error('Error loading orders:', err);
        showToast("Gagal memuat daftar pesanan: " + err.message, "error");
    } finally {
        isLoading = false;
        updateLoadMoreButton();
    }
}

function updateLoadMoreButton() {
    let loadingIndicator = document.getElementById('loadingIndicator');

    if (!loadingIndicator) {
        loadingIndicator = document.createElement('div');
        loadingIndicator.id = 'loadingIndicator';
        loadingIndicator.className = 'loading-indicator';
        loadingIndicator.innerHTML = `
            <div class="spinner"></div>
            <div class="loading-text">Memuat pesanan...</div>
        `;

        const container = document.getElementById('ordersContainer');
        if (container && container.parentNode) {
            container.parentNode.insertBefore(loadingIndicator, container.nextSibling);
        }
    }

    if (isLoading && hasMore) {
        loadingIndicator.style.display = 'flex';
    } else {
        loadingIndicator.style.display = 'none';
    }
}

function formatCurrency(amount) {
    return "Rp" + Number(amount).toLocaleString("id-ID");
}

function showToast(message, type = "info") {
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}


function createOrderCard(order) {
    const qty = order && Number(order.unit_price) > 0
      ? Math.max(1, Math.round(Number(order.total_price) / Number(order.unit_price)))
      : 1;
    const rejectedInfo = order.status === 'rejected'
      ? `<div class="refund-info">
            <div class="refund-amount">Dana dikembalikan: <b>${formatCurrency(order.total_price)}</b></div>
            ${order.reject_reason ? `<div class=\"reject-reason\">Alasan: ${esc(order.reject_reason)}</div>` : ''}
         </div>`
      : '';

    const reviewButton = (order.status === 'received' && !order.has_review)
      ? `<button class="btn btn-secondary" onclick="handleReviewProduct(${order.order_id})" style="margin-left: 8px;">
            Beri Review
         </button>`
      : '';

    return `
        <div class="order-card">
            <div class="order-header">
                <div class="order-info">
                    <h3><a href="/pages/buyer/detailstore.php?id=${order.store_id}" class="store-link">${order.store_name}</a></h3>
                    <div class="order-meta">${new Date(order.created_at).toLocaleDateString("id-ID")} | #${order.order_id}</div>
                </div>
                <span class="status-badge status-${order.status}">
                    ${statusLabels[order.status] || order.status}
                </span>
            </div>

            <div class="order-item">
                <img src="${order.image || '/assets/placeholder.png'}" alt="${order.product_name}" class="item-image">
                <div class="item-details">
                    <div class="item-name">${order.product_name}</div>
                    <div class="item-quantity">${qty} barang</div>
                </div>
            </div>
            ${rejectedInfo}
            <div class="order-footer">
                <div class="total-section">
                    <span class="total-label">Total</span>
                    <span class="total-amount">${formatCurrency(order.total_price)}</span>
                </div>
                <div class="action-buttons">
                    <button class="btn btn-primary" onclick="handleViewDetail(${order.order_id})">
                        Lihat Detail
                    </button>
                    ${reviewButton}
                </div>
            </div>
        </div>
    `;
}

function filterOrders() {
    return orders.filter(order => {
        console.log('Filtering order:', order);
        const matchesSearch = order.store_name.toLowerCase().includes(searchQuery.toLowerCase()) || order.product_name.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesStatus = statusFilter === "all" || order.status === statusFilter;
        return matchesSearch && matchesStatus;
    });
}

function renderOrders() {
    const container = document.getElementById("ordersContainer");
    const filtered = filterOrders();

    container.innerHTML = filtered.length
        ? filtered.map(order => createOrderCard(order)).join("")
        : `<div class="empty-state">Tidak ada pesanan ditemukan</div>`;
}

function handleViewDetail(orderId) {
    window.location.href = `../../pages/buyer/orderdetail.php?id=${orderId}`;
}

function handleReviewProduct(orderId) {
    window.location.href = `../../pages/buyer/reviewproduct.php?order_id=${orderId}`;
}

document.getElementById("searchInput").addEventListener("input", e => {
    searchQuery = e.target.value;
    renderOrders();
    updateLoadMoreButton();
});

document.getElementById("statusFilter").addEventListener("change", e => {
    statusFilter = e.target.value;
    renderOrders();
    updateLoadMoreButton();
});

// Infinite scroll
function handleScroll() {
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const scrollHeight = document.documentElement.scrollHeight;
    const clientHeight = document.documentElement.clientHeight;

    // Load more when user scrolls to bottom (with 200px threshold)
    if (scrollTop + clientHeight >= scrollHeight - 200) {
        if (!isLoading && hasMore) {
            console.log('Scroll trigger: loading more orders');
            loadOrders(false);
        }
    }
}

// Throttle scroll event
let scrollTimeout;
window.addEventListener('scroll', () => {
    if (scrollTimeout) clearTimeout(scrollTimeout);
    scrollTimeout = setTimeout(handleScroll, 100);
});

// Initial load with cursor-based pagination
loadOrders(true);
