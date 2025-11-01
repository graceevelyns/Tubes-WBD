const API_BASE = '/api/orders.php';
let orders = [];
let currentPage = 1;
let limit = 7;

function formatCurrency(amount) {
  return `Rp${Number(amount).toLocaleString('id-ID')}`;
}

function formatDate(dateString) {
  return new Date(dateString).toLocaleDateString('id-ID');
}

async function fetchOrders(page = 1, search = '') {
  try {
    const response = await fetch(`${API_BASE}?action=list&view=seller&page=${page}&limit=${limit}&search=${search}`);
    const data = await response.json();

    if (data.success) {
      orders = data.data;
      currentPage = data.pagination?.page ?? page;
      updatePagination(currentPage, data.pagination.total_pages);
      return data;
    } else {
      throw new Error(data.error || 'Gagal memuat pesanan');
    }
  } catch (error) {
    console.error('Error fetching orders:', error);
    showToast(error.message, 'error');
    return null;
  }
}

function renderTable(orders) {
  const tableBody = document.getElementById('tableBody');
  if (!tableBody) return;

  if (!orders || orders.length === 0) {
    tableBody.innerHTML = `
      <tr><td colspan="7" style="text-align:center;">Tidak ada pesanan ditemukan.</td></tr>
    `;
    return;
  }

  tableBody.innerHTML = orders.map(order => `
    <tr>
      <td>${order.order_id}</td>
      <td>${formatDate(order.created_at)}</td>
      <td>${order.buyer_name}</td>
      <td>${order.product_name}</td>
      <td>${formatCurrency(order.total_price)}</td>
      <td><span class="status-badge status-${order.status.toLowerCase()}">${order.status.replace("_", " ")}</span></td>
      <td>
        <div class="action-buttons">
          ${order.status === 'waiting_approval' ? `
            <button class="btn btn-approve" onclick="approveOrder('${order.order_id}')">Approve</button>
            <button class="btn btn-reject" onclick="rejectOrder('${order.order_id}')">Reject</button>
          ` : ''}
          <button class="btn btn-detail" onclick="showDetail('${order.order_id}')">Lihat Detail</button>
        </div>
      </td>
    </tr>
  `).join('');
}

async function approveOrder(orderId) {
  if (!confirm(`Apakah Anda yakin ingin menyetujui order ${orderId}?`)) return;

  try {
    const response = await fetch(`${API_BASE}?action=update_status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_id: orderId, status: 'approved' })
    });
    const data = await response.json();

    if (data.success) {
      showToast('Pesanan berhasil disetujui', 'success');
      refreshOrders(currentPage);
    } else {
      throw new Error(data.error || 'Gagal menyetujui pesanan');
    }
  } catch (error) {
    console.error('Error approving order:', error);
    showToast(error.message, 'error');
  }
}

async function rejectOrder(orderId) {
  const reason = prompt('Masukkan alasan penolakan:');
  if (reason === null) return;

  try {
    const response = await fetch(`${API_BASE}?action=update_status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_id: orderId, status: 'rejected', reject_reason: reason })
    });
    const data = await response.json();

    if (data.success) {
      showToast('Pesanan ditolak', 'success');
      refreshOrders(currentPage);
    } else {
      throw new Error(data.error || 'Gagal menolak pesanan');
    }
  } catch (error) {
    console.error('Error rejecting order:', error);
    showToast(error.message, 'error');
  }
}

function showDetail(orderId) {
  const order = orders.find(o => o.order_id == orderId);
  if (!order) return;

  const modalBody = document.getElementById('modalBody');
  if (!modalBody) return;

  modalBody.innerHTML = `
    <div class="detail-row"><div class="detail-label">Order ID:</div><div class="detail-value">${order.order_id}</div></div>
    <div class="detail-row"><div class="detail-label">Tanggal:</div><div class="detail-value">${formatDate(order.created_at)}</div></div>
    <div class="detail-row"><div class="detail-label">Buyer:</div><div class="detail-value">${order.buyer_name}</div></div>
    <div class="detail-row"><div class="detail-label">Produk:</div><div class="detail-value">${order.product_name}</div></div>
    <div class="detail-row"><div class="detail-label">Total:</div><div class="detail-value">${formatCurrency(order.total_price)}</div></div>
    <div class="detail-row"><div class="detail-label">Status:</div><div class="detail-value">${order.status}</div></div>
    <div class="detail-row"><div class="detail-label">Alamat:</div><div class="detail-value">${order.shipping_address}</div></div>
  `;

  document.getElementById('detailModal').classList.add('show');
}

function closeModal() {
  document.getElementById('detailModal').classList.remove('show');
}

async function refreshOrders(page = 1) {
  const searchInput = document.getElementById('searchInput');
  const searchValue = searchInput ? searchInput.value : '';
  const data = await fetchOrders(page, searchValue);
  if (data) renderTable(data.data);
}

function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

function updatePagination(currentPage, totalPages) {
  const paginationContainer = document.querySelector('.pg-wrap');
  if (!paginationContainer) return;

  const pgBtns = paginationContainer.querySelectorAll('.pg-btn');
  pgBtns.forEach(btn => {
    if (btn.classList.contains('pg-prev')) {
      btn.classList.toggle('disabled', currentPage <= 1);
      btn.onclick = () => {
        if (currentPage > 1) refreshOrders(currentPage - 1);
      };
    } else if (btn.classList.contains('pg-next')) {
      btn.classList.toggle('disabled', currentPage >= totalPages);
      btn.onclick = () => {
        if (currentPage < totalPages) refreshOrders(currentPage + 1);
      };
    } else if (!isNaN(parseInt(btn.textContent))) {
      const pageNum = parseInt(btn.textContent);
      btn.classList.toggle('active', pageNum === currentPage);
      btn.onclick = () => refreshOrders(pageNum);
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', () => refreshOrders(1));
  }

  const detailModal = document.getElementById('detailModal');
  if (detailModal) {
    detailModal.addEventListener('click', e => {
      if (e.target.id === 'detailModal') closeModal();
    });
  }

  const params = new URLSearchParams(window.location.search);
  limit = parseInt(params.get('limit')) || 7;
  currentPage =  parseInt(params.get('page')) || 1;
  refreshOrders(currentPage);
});
