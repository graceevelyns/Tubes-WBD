import { escapeHtml } from '../utils/sanitize.js';

const API_BASE = '/api/orders.php';

const urlParams = new URLSearchParams(window.location.search);
const orderId = urlParams.get('id');

async function loadOrderData() {
    if (!orderId) {
        showToast("ID pesanan tidak ditemukan");
        return;
    }

    try {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', `${API_BASE}?action=detail&id=${orderId}`, true);
        const response = await new Promise((resolve, reject) => {
            xhr.onload = () => resolve({ json: () => JSON.parse(xhr.responseText) });
            xhr.onerror = () => reject(new Error('Network error'));
            xhr.send();
        });
        const result = await response.json();

        if (!result.success) throw new Error(result.message);

        const order = result.data;
        renderOrderDetail(order);
    } catch (err) {
        console.error(err);
        showToast("Gagal memuat detail pesanan");
        setTimeout(() => {
            window.location.href = "../../pages/buyer/orderhistory.php";
        }, 2000);
    }
}

function renderOrderDetail(order) {
    document.getElementById("storeName").textContent = order.store_name;
    document.getElementById("orderDate").textContent = new Date(order.created_at).toLocaleDateString("id-ID");
    document.getElementById("orderId").textContent = "#" + order.order_id;
    document.getElementById("totalAmount").textContent = "Rp" + order.total_price.toLocaleString("id-ID");
    document.getElementById("address").textContent = order.shipping_address;
    document.getElementById("estimation").textContent = order.delivery_time
        ? new Date(order.delivery_time).toLocaleDateString("id-ID")
        : "Menunggu konfirmasi";

    const statusBadge = document.getElementById("statusBadge");
    statusBadge.textContent = order.status.replace("_", " ");
    
    statusBadge.className = "status-badge " + order.status;

    const productList = document.getElementById("productList");
    const qty = order && Number(order.unit_price) > 0
      ? Math.max(1, Math.round(Number(order.total_price) / Number(order.unit_price)))
      : 1;
    productList.innerHTML = `
        <div class="product-item">
            <img src="${escapeHtml(order.image || '/assets/placeholder.png')}" alt="${escapeHtml(order.product_name)}" class="product-image">
            <div class="product-details">
                <div class="product-name">${escapeHtml(order.product_name)}</div>
                <div class="product-meta">
                    <div class="product-price">${formatCurrency(order.unit_price)}</div>
                    <div class="product-quantity">${qty} barang</div>
                </div>
            </div>
        </div>
    `;

    const timeline = document.getElementById("orderTimeline");
    
    function formatDateTime(dateString) {
        if (!dateString) return null;
        const date = new Date(dateString);
        return `${date.toLocaleDateString("id-ID")}, ${date.toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit"
        })}`;
    }

    const timelineItems = [
        {
            title: "Pesanan Dibuat",
            time: formatDateTime(order.created_at),
            isCompleted: true,  
            description: null
        },
        {
            title: "Diproses Penjual",
            time: formatDateTime(order.confirmed_at),
            isCompleted: ['approved', 'on_delivery', 'received'].includes(order.status),
            description: order.status === 'rejected' ? `Ditolak: ${order.reject_reason || 'Tidak ada alasan'}` : null
        },
        {
            title: "Dikirim",
            time: formatDateTime(order.delivery_time),
            isCompleted: ['on_delivery', 'received'].includes(order.status),
            description: order.delivery_time ? 'Dalam pengiriman' : null
        },
        {
            title: "Selesai",
            time: formatDateTime(order.received_at),
            isCompleted: order.status === 'received',
            description: null
        }
    ];

    timeline.innerHTML = timelineItems.map(item => `
        <div class="timeline-item ${item.isCompleted ? 'completed' : 'pending'}">
            <div class="timeline-marker"></div>
            <div class="timeline-content">
                <div class="timeline-title">${item.title}</div>
                <div class="timeline-time">
                    ${item.time || 'Menunggu'}
                    ${item.description ? `<br><small class="timeline-description">${item.description}</small>` : ''}
                </div>
            </div>
        </div>
    `).join('');

    const actionButtonsContainer = document.querySelector('.action-buttons');
    if (actionButtonsContainer) {
        let buttonsHTML = '';

        if (order.status === 'waiting_approval') {
            buttonsHTML = `
                <button class="btn btn-primary" onclick="viewDetail()">Lihat Detail</button>
                <button class="btn btn-secondary" onclick="cancelOrder()">Batalkan</button>
            `;
        } else if (order.status === 'on_delivery') {
            const now = Date.now();
            const eta = order.delivery_time ? new Date(order.delivery_time).getTime() : null;
            const canConfirm = eta !== null && now >= eta;
            buttonsHTML = `
                <button class="btn btn-primary" onclick="viewDetail()">Lihat Detail</button>
                ${canConfirm ? '<button class="btn btn-success" onclick="confirmReceipt()">Konfirmasi Penerimaan</button>' : ''}
            `;
        } else {
            buttonsHTML = `
                <button class="btn btn-primary" onclick="viewDetail()">Lihat Detail</button>
            `;
        }

        actionButtonsContainer.innerHTML = buttonsHTML;
    }
}

function showToast(message) {
    const toast = document.getElementById("toast");
    toast.textContent = message;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 3000);
}

function formatCurrency(amount) {
    return "Rp" + Number(amount).toLocaleString("id-ID");
}

async function viewDetail() {
    try {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', `${API_BASE}?action=detail&id=${orderId}`, true);
        const response = await new Promise((resolve, reject) => {
            xhr.onload = () => resolve({ json: () => JSON.parse(xhr.responseText) });
            xhr.onerror = () => reject(new Error('Network error'));
            xhr.send();
        });
        const result = await response.json();

        if (!result.success) throw new Error(result.message);

        const order = result.data;
        window.location.href = `/pages/buyer/detailproduk.php?id=${order.product_id}`;
    } catch (err) {
        console.error(err);
        showToast("Gagal membuka detail produk");
    }
}

async function cancelOrder() {
    try {
        if (!confirm('Apakah Anda yakin ingin membatalkan pesanan ini?')) {
            return;
        }

        const xhr = new XMLHttpRequest();
        xhr.open('POST', `${API_BASE}?action=cancel`, true);
        xhr.setRequestHeader('Content-Type', 'application/json');
        const response = await new Promise((resolve, reject) => {
            xhr.onload = () => resolve({ json: () => JSON.parse(xhr.responseText) });
            xhr.onerror = () => reject(new Error('Network error'));
            xhr.send(JSON.stringify({
            order_id: orderId
            }));
        });

        const result = await response.json();

        if (!result.success) {
            throw new Error(result.error || 'Gagal membatalkan pesanan');
        }

        showToast("Pesanan berhasil dibatalkan");
        setTimeout(() => {
            window.location.href = "/pages/buyer/orderhistory.php";
        }, 2000);
    } catch (err) {
        console.error(err);
        showToast(err.message || "Gagal membatalkan pesanan");
    }
}

let CONFIRM_OPEN = false;
function openConfirmModal() {
    const m = document.getElementById('confirmModal');
    m?.classList.add('show');
    CONFIRM_OPEN = true;
}
function closeConfirmModal() {
    document.getElementById('confirmModal')?.classList.remove('show');
    CONFIRM_OPEN = false;
}
async function confirmReceipt() {
    if (!CONFIRM_OPEN) {
        openConfirmModal();
        return;
    }
    try {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', `${API_BASE}?action=update_status`, true);
        xhr.setRequestHeader('Content-Type', 'application/json');
        const response = await new Promise((resolve, reject) => {
            xhr.onload = () => resolve({ json: () => JSON.parse(xhr.responseText) });
            xhr.onerror = () => reject(new Error('Network error'));
            xhr.send(JSON.stringify({
            order_id: orderId,
            status: 'received'
            }));
        });

        const result = await response.json();

        if (!result.success) {
            throw new Error(result.error || 'Gagal mengkonfirmasi penerimaan');
        }

        showToast("Pesanan berhasil dikonfirmasi");
        closeConfirmModal();
        setTimeout(() => { location.reload(); }, 1500);
    } catch (err) {
        console.error(err);
        showToast(err.message || "Gagal mengkonfirmasi penerimaan");
    }
}

document.addEventListener('DOMContentLoaded', () => {
  const m = document.getElementById('confirmModal');
  if (m) {
    m.addEventListener('click', (e) => {
      if (e.target.id === 'confirmModal') closeConfirmModal();
    });
  }
});

loadOrderData();
