const API_BASE = '/api/orders.php';
let orders = [];
let currentPage = 1;
let limit = 7;
let currentStatus = 'all';
let currentOrderId = null;

function formatCurrency(amount) {
  return `Rp${Number(amount).toLocaleString('id-ID')}`;
}

function formatDate(dateString) {
  return new Date(dateString).toLocaleDateString('id-ID');
}

async function fetchOrders(page = 1, search = '', status = 'all') {
  try {
    let url = `${API_BASE}?action=list&view=seller&page=${page}&limit=${limit}&search=${search}`;
    if (status !== 'all') {
      url += `&status=${status}`;
    }

    const xhr = new XMLHttpRequest();
    xhr.open('GET', url, false);
    xhr.send();
    const response = {
      json: () => JSON.parse(xhr.responseText)
    };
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
    Toaster.error(error.message);
    return null;
  }
}

function renderTable(orders) {
  const tableBody = document.getElementById('tableBody');
  if (!tableBody) return;

  if (!orders || orders.length === 0) {
    const statusText = currentStatus === 'all' ? '' : ` dengan status ${currentStatus.replace('_', ' ')}`;
    tableBody.innerHTML = `
      <tr><td colspan="7" class="empty-state">
        <div class="empty-title">Tidak ada pesanan${statusText}</div>
        <div class="empty-text">Pesanan akan muncul di sini ketika ada yang masuk</div>
      </td></tr>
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
      <td><span class="status-badge status-${order.status.toLowerCase().replace('_', '-')}">${order.status.replace(/_/g, " ").toUpperCase()}</span></td>
      <td>
        <div class="action-buttons">
          ${order.status === 'waiting_approval' ? `
            <button class="btn btn-approve" onclick="openApproveModal(${order.order_id})">Approve</button>
            <button class="btn btn-reject" onclick="openRejectModal(${order.order_id})">Reject</button>
          ` : ''}
          ${order.status === 'approved' ? `
            <button class="btn btn-approve" onclick="openDeliveryModal(${order.order_id})">Kirim Barang</button>
          ` : ''}
          <button class="btn btn-detail" onclick="showDetail(${order.order_id})">Lihat Detail</button>
        </div>
      </td>
    </tr>
  `).join('');
}

function openApproveModal(orderId) {
  currentOrderId = orderId;
  const el = document.getElementById('approveModal');
  const span = document.getElementById('approveOrderId');
  if (span) span.textContent = String(orderId);
  el?.classList.add('show');
}

function closeApproveModal() {
  document.getElementById('approveModal')?.classList.remove('show');
  currentOrderId = null;
}

async function approveOrder(orderId) {
  try {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', `${API_BASE}?action=update_status`, false);
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.send(JSON.stringify({ order_id: orderId, status: 'approved' }));
    const response = {
      json: () => JSON.parse(xhr.responseText)
    };
    const data = await response.json();

    if (data.success) {
      Toaster.success('Pesanan berhasil disetujui');
      refreshOrders(currentPage);
      closeApproveModal();
    } else {
      throw new Error(data.error || 'Gagal menyetujui pesanan');
    }
  } catch (error) {
    console.error('Error approving order:', error);
    Toaster.error(error.message);
  }
}

function openRejectModal(orderId) {
  currentOrderId = orderId;
  document.getElementById('rejectReason').value = '';
  document.getElementById('rejectError').style.display = 'none';
  document.getElementById('rejectModal').classList.add('show');
}

function closeRejectModal() {
  document.getElementById('rejectModal').classList.remove('show');
  currentOrderId = null;
}

async function confirmReject() {
  const reason = document.getElementById('rejectReason').value.trim();
  const errorMsg = document.getElementById('rejectError');

  if (!reason) {
    errorMsg.style.display = 'block';
    return;
  }

  try {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', `${API_BASE}?action=reject`, false);
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.send(JSON.stringify({ order_id: currentOrderId, reject_reason: reason }));
    const response = {
      json: () => JSON.parse(xhr.responseText)
    };
    const data = await response.json();

    if (data.success) {
      Toaster.success('Pesanan ditolak dan balance buyer dikembalikan');
      closeRejectModal();
      refreshOrders(currentPage);
    } else {
      throw new Error(data.error || 'Gagal menolak pesanan');
    }
  } catch (error) {
    console.error('Error rejecting order:', error);
    Toaster.error(error.message);
  }
}

function openDeliveryModal(orderId) {
  currentOrderId = orderId;

  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  document.getElementById('deliveryTime').min = now.toISOString().slice(0, 16);
  document.getElementById('deliveryTime').value = '';
  document.getElementById('deliveryError').style.display = 'none';
  document.getElementById('deliveryModal').classList.add('show');
}

function closeDeliveryModal() {
  document.getElementById('deliveryModal').classList.remove('show');
  currentOrderId = null;
}

async function confirmDelivery() {
  const deliveryTime = document.getElementById('deliveryTime').value;
  const errorMsg = document.getElementById('deliveryError');

  if (!deliveryTime) {
    errorMsg.style.display = 'block';
    return;
  }
  const selected = new Date(deliveryTime);
  const now = new Date();
  if (isNaN(selected.getTime()) || selected.getTime() < now.getTime()) {
    errorMsg.textContent = 'Waktu pengiriman harus setelah waktu saat ini';
    errorMsg.style.display = 'block';
    return;
  } else {
    errorMsg.style.display = 'none';
    errorMsg.textContent = 'Waktu pengiriman wajib diisi';
  }

  try {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', `${API_BASE}?action=set_delivery`, false);
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.send(JSON.stringify({
      order_id: currentOrderId,
      delivery_time: deliveryTime
    }));
    const response = {
      json: () => JSON.parse(xhr.responseText)
    };
    const data = await response.json();

    if (data.success) {
      Toaster.success('Barang berhasil dikirim');
      closeDeliveryModal();
      refreshOrders(currentPage);
    } else {
      throw new Error(data.error || 'Gagal mengirim barang');
    }
  } catch (error) {
    console.error('Error setting delivery:', error);
    Toaster.error(error.message);
  }
}

function showDetail(orderId) {
  const order = orders.find(o => o.order_id == orderId);
  if (!order) return;

  const modalBody = document.getElementById('modalBody');
  if (!modalBody) return;

  const quantity = order.unit_price > 0 ? Math.round(order.total_price / order.unit_price) : 1;

  const statusHistory = buildStatusHistory(order);

  modalBody.innerHTML = `
    <div class="detail-section">
      <h3 class="section-title">Informasi Buyer</h3>
      <div class="detail-row">
        <div class="detail-label">Nama:</div>
        <div class="detail-value">${order.buyer_name}</div>
      </div>
      <div class="detail-row">
        <div class="detail-label">Alamat Pengiriman:</div>
        <div class="detail-value">${order.shipping_address}</div>
      </div>
    </div>

    <div class="detail-section">
      <h3 class="section-title">Detail Produk</h3>
      <div class="product-detail">
        ${order.image ? `<img src="${order.image}" alt="${order.product_name}" class="product-image">` : ''}
        <div class="product-info">
          <div class="detail-row">
            <div class="detail-label">Nama Produk:</div>
            <div class="detail-value">${order.product_name}</div>
          </div>
          <div class="detail-row">
            <div class="detail-label">Harga Satuan:</div>
            <div class="detail-value">${formatCurrency(order.unit_price)}</div>
          </div>
          <div class="detail-row">
            <div class="detail-label">Quantity:</div>
            <div class="detail-value">${quantity}</div>
          </div>
          <div class="detail-row">
            <div class="detail-label">Total Harga:</div>
            <div class="detail-value"><strong>${formatCurrency(order.total_price)}</strong></div>
          </div>
        </div>
      </div>
    </div>

    <div class="detail-section">
      <h3 class="section-title">Status History</h3>
      <div class="status-timeline">
        ${statusHistory}
      </div>
    </div>

    ${order.reject_reason ? `
      <div class="detail-section">
        <h3 class="section-title">Alasan Penolakan</h3>
        <div class="reject-reason-box">${order.reject_reason}</div>
      </div>
    ` : ''}
  `;

  document.getElementById('detailModal').classList.add('show');
}

function buildStatusHistory(order) {
  const statuses = [];

  statuses.push({
    status: 'Waiting Approval',
    timestamp: order.created_at,
    active: true
  });

  if (order.status === 'rejected') {
    statuses.push({
      status: 'Rejected',
      timestamp: order.created_at,
      active: true
    });
  } else if (order.confirmed_at || ['approved', 'on_delivery', 'received'].includes(order.status)) {
    statuses.push({
      status: 'Approved',
      timestamp: order.confirmed_at,
      active: true
    });

    if (order.delivery_time || ['on_delivery', 'received'].includes(order.status)) {
      statuses.push({
        status: 'On Delivery',
        timestamp: order.delivery_time,
        active: true
      });

      if (order.received_at || order.status === 'received') {
        statuses.push({
          status: 'Received',
          timestamp: order.received_at,
          active: true
        });
      } else {
        statuses.push({
          status: 'Received',
          timestamp: null,
          active: false
        });
      }
    } else if (order.status === 'approved') {
      statuses.push({
        status: 'On Delivery',
        timestamp: null,
        active: false
      });
      statuses.push({
        status: 'Received',
        timestamp: null,
        active: false
      });
    }
  }

  return statuses.map((s, index) => `
    <div class="timeline-item ${s.active ? 'active' : 'inactive'}">
      <div class="timeline-content">
        <div class="timeline-status">${s.status}</div>
        ${s.timestamp ? `<div class="timeline-time">${formatDate(s.timestamp)}</div>` : '<div class="timeline-time">-</div>'}
      </div>
      ${index < statuses.length - 1 ? '<div class="timeline-line"></div>' : ''}
    </div>
  `).join('');
}

function closeModal() {
  document.getElementById('detailModal').classList.remove('show');
}

async function refreshOrders(page = 1) {
  const searchInput = document.getElementById('searchInput');
  const searchValue = searchInput ? searchInput.value : '';
  const data = await fetchOrders(page, searchValue, currentStatus);
  if (data) renderTable(data.data);
}

function updatePagination(currentPage, totalPages) {
  const paginationContainer = document.querySelector('.pg-wrap');
  if (!paginationContainer) return;

  const selectElement = paginationContainer.querySelector('.pg-select');
  const selectValue = selectElement ? selectElement.value : limit;

  const selectWrapper = paginationContainer.querySelector('.pg-select-wrap');
  paginationContainer.innerHTML = '';

  const prevBtn = document.createElement('a');
  prevBtn.className = 'pg-btn pg-prev' + (currentPage === 1 ? ' disabled' : '');
  prevBtn.href = '#';
  prevBtn.innerHTML = '<img src="/assets/dropdown.svg" alt="prev">';
  prevBtn.onclick = (e) => {
    e.preventDefault();
    if (currentPage > 1) refreshOrders(currentPage - 1);
  };
  paginationContainer.appendChild(prevBtn);

  if (totalPages <= 5) {
    for (let i = 1; i <= totalPages; i++) {
      const pageBtn = document.createElement('a');
      pageBtn.className = 'pg-btn' + (i === currentPage ? ' active' : '');
      pageBtn.href = '#';
      pageBtn.textContent = i;
      pageBtn.onclick = (e) => {
        e.preventDefault();
        refreshOrders(i);
      };
      paginationContainer.appendChild(pageBtn);
    }
  } else {
    const firstBtn = document.createElement('a');
    firstBtn.className = 'pg-btn' + (currentPage === 1 ? ' active' : '');
    firstBtn.href = '#';
    firstBtn.textContent = '1';
    firstBtn.onclick = (e) => {
      e.preventDefault();
      refreshOrders(1);
    };
    paginationContainer.appendChild(firstBtn);

    if (currentPage > 3) {
      const dots = document.createElement('span');
      dots.className = 'pg-dots';
      dots.textContent = '...';
      paginationContainer.appendChild(dots);
    }

    let start, end;
    if (currentPage <= 2) {
      start = 2;
      end = 3;
    } else if (currentPage >= totalPages - 1) {
      start = totalPages - 2;
      end = totalPages - 1;
    } else {
      start = currentPage - 1;
      end = currentPage + 1;
    }

    for (let i = start; i <= end; i++) {
      if (i > 1 && i < totalPages) {
        const pageBtn = document.createElement('a');
        pageBtn.className = 'pg-btn' + (i === currentPage ? ' active' : '');
        pageBtn.href = '#';
        pageBtn.textContent = i;
        pageBtn.onclick = (e) => {
          e.preventDefault();
          refreshOrders(i);
        };
        paginationContainer.appendChild(pageBtn);
      }
    }

    if (currentPage < totalPages - 2) {
      const dots = document.createElement('span');
      dots.className = 'pg-dots';
      dots.textContent = '...';
      paginationContainer.appendChild(dots);
    }

    const lastBtn = document.createElement('a');
    lastBtn.className = 'pg-btn' + (currentPage === totalPages ? ' active' : '');
    lastBtn.href = '#';
    lastBtn.textContent = totalPages;
    lastBtn.onclick = (e) => {
      e.preventDefault();
      refreshOrders(totalPages);
    };
    paginationContainer.appendChild(lastBtn);
  }

  const nextBtn = document.createElement('a');
  nextBtn.className = 'pg-btn pg-next' + (currentPage === totalPages ? ' disabled' : '');
  nextBtn.href = '#';
  nextBtn.innerHTML = '<img src="/assets/dropdown.svg" alt="next">';
  nextBtn.onclick = (e) => {
    e.preventDefault();
    if (currentPage < totalPages) refreshOrders(currentPage + 1);
  };
  paginationContainer.appendChild(nextBtn);

  if (selectWrapper) {
    paginationContainer.appendChild(selectWrapper);
  } else {
    const newSelectWrapper = document.createElement('div');
    newSelectWrapper.className = 'pg-select-wrap';
    const newSelect = document.createElement('select');
    newSelect.className = 'pg-select';
    const choices = [4, 7, 10, 15];
    choices.forEach(opt => {
      const option = document.createElement('option');
      option.value = opt;
      option.textContent = opt;
      if (opt === parseInt(selectValue)) {
        option.selected = true;
      }
      newSelect.appendChild(option);
    });
    newSelect.addEventListener('change', (e) => {
      limit = parseInt(e.target.value);
      refreshOrders(1);
    });
    newSelectWrapper.appendChild(newSelect);
    paginationContainer.appendChild(newSelectWrapper);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const tabBtns = document.querySelectorAll('.tab-btn');
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentStatus = btn.getAttribute('data-status');
      refreshOrders(1);
    });
  });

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

  const rejectModal = document.getElementById('rejectModal');
  if (rejectModal) {
    rejectModal.addEventListener('click', e => {
      if (e.target.id === 'rejectModal') closeRejectModal();
    });
  }

  const deliveryModal = document.getElementById('deliveryModal');
  if (deliveryModal) {
    deliveryModal.addEventListener('click', e => {
      if (e.target.id === 'deliveryModal') closeDeliveryModal();
    });
  }

  const approveModal = document.getElementById('approveModal');
  if (approveModal) {
    approveModal.addEventListener('click', e => {
      if (e.target.id === 'approveModal') closeApproveModal();
    });
  }

  const params = new URLSearchParams(window.location.search);
  limit = parseInt(params.get('limit')) || 7;
  currentPage = parseInt(params.get('page')) || 1;
  refreshOrders(currentPage);
});
