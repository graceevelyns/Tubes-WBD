const API_BASE = '/api/orders.php';

let orders = [];
let searchQuery = "";
let statusFilter = "all";

// const statusLabels = {
//     "waiting_approval": "Menunggu Persetujuan",
//     "approved": "Disetujui",
//     "rejected": "Ditolak",
//     "on_delivery": "Sedang Dikirim",
//     "received": "Diterima"
// };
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

async function loadOrders() {
    try {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', `${API_BASE}?action=list`, false);
        xhr.send();
        const res = {
            json: () => JSON.parse(xhr.responseText)
        };
        const data = await res.json();

        if (data.success) {
            orders = data.data;
            renderOrders();
        } else {
            showToast(data.error || "Gagal memuat daftar pesanan", "error");
        }
    } catch (err) {
        console.error(err);
        showToast("Gagal memuat daftar pesanan", "error");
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

    return `
        <div class="order-card">
            <div class="order-header">
                <div class="order-info">
                    <h3><a href="/pages/buyer/detailstore.php?id=${order.store_id}" class="store-link">${esc(order.store_name)}</a></h3>
                    <div class="order-meta">${new Date(order.created_at).toLocaleDateString("id-ID")} | #${order.order_id}</div>
                </div>
                <span class="status-badge status-${order.status}">
                    ${statusLabels[order.status] || order.status}
                </span>
            </div>

            <div class="order-item">
                <img src="${esc(order.image || '/assets/placeholder.png')}" alt="${esc(order.product_name)}" class="item-image">
                <div class="item-details">
                    <div class="item-name">${esc(order.product_name)}</div>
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

document.getElementById("searchInput").addEventListener("input", e => {
    searchQuery = e.target.value;
    renderOrders();
});

document.getElementById("statusFilter").addEventListener("change", e => {
    statusFilter = e.target.value;
    renderOrders();
});

loadOrders();
