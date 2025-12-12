const API_BASE = '/api/cart.php';

let cartData = { vendors: [] };
let deleteItemCallback = null;

function formatCurrency(amount) {
  return `Rp${amount.toLocaleString('id-ID')}`;
}

function showDeleteModal(itemName, onConfirm) {
  const modal = document.getElementById('delete-modal');
  const modalText = modal.querySelector('.modal-text');
  modalText.textContent = `Apakah Anda yakin ingin menghapus "${itemName}" dari keranjang?`;

  deleteItemCallback = onConfirm;
  modal.style.display = 'flex';
}

function hideDeleteModal() {
  const modal = document.getElementById('delete-modal');
  modal.style.display = 'none';
  deleteItemCallback = null;
}

function fetchCart() {
  const xhr = new XMLHttpRequest();
  xhr.open('GET', `${API_BASE}?action=getCart`);
  
  xhr.onload = function() {
    try {
      const data = JSON.parse(xhr.responseText);
      if (data.success) {
        cartData.vendors = data.cart;
        updateCartBadge();
        renderCart();
      } else {
        window.Toaster?.error(data.error || 'Gagal memuat keranjang');
      }
    } catch (err) {
      console.error(err);
      window.Toaster?.error('Terjadi kesalahan saat memuat keranjang');
    }
  };

  xhr.onerror = function() {
    console.error('XHR Error');
    window.Toaster?.error('Terjadi kesalahan saat memuat keranjang');
  };

  xhr.send();
}

function updateCartQuantity(productId, quantity) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', `${API_BASE}?action=updateQuantity`);
    xhr.setRequestHeader('Content-Type', 'application/json');

    xhr.onload = function() {
      try {
        const data = JSON.parse(xhr.responseText);
        if (data.success) {
          resolve(data);
        } else {
          throw new Error(data.error || 'Gagal memperbarui jumlah');
        }
      } catch (err) {
        console.error(err);
        window.Toaster?.error('Gagal memperbarui jumlah');
        reject(err);
      }
    };

    xhr.onerror = function() {
      console.error('XHR Error');
      window.Toaster?.error('Terjadi kesalahan saat memperbarui jumlah');
      reject(new Error('XHR Error'));
    };

    xhr.send(JSON.stringify({ product_id: productId, quantity }));
  });
}

function removeCartItem(productId) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('DELETE', `${API_BASE}?action=removeItem`);
    xhr.setRequestHeader('Content-Type', 'application/json');

    xhr.onload = function() {
      try {
        const data = JSON.parse(xhr.responseText);
        if (data.success) {
          resolve(data);
        } else {
          throw new Error(data.error || 'Gagal menghapus item');
        }
      } catch (err) {
        console.error(err);
        window.Toaster?.error('Gagal menghapus item');
        reject(err);
      }
    };

    xhr.onerror = function() {
      console.error('XHR Error');
      window.Toaster?.error('Terjadi kesalahan saat menghapus item');
      reject(new Error('XHR Error'));
    };

    xhr.send(JSON.stringify({ product_id: productId }));
  });
}

function createCheckbox(checked, onChange) {
  const checkbox = document.createElement('div');
  checkbox.className = `checkbox ${checked ? 'checked' : ''}`;
  checkbox.innerHTML = `
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
      <polyline points="20 6 9 17 4 12"></polyline>
    </svg>
  `;
  checkbox.addEventListener('click', () => {
    checkbox.classList.toggle('checked');
    onChange();
  });
  return checkbox;
}

function createCartItem(item, vendorId) {
  const itemDiv = document.createElement('div');
  itemDiv.className = 'cart-item';
  const subtotal = item.price * item.quantity;

  itemDiv.innerHTML = `
    <div class="item-checkbox"></div>
    <img src="${item.image}" alt="${item.name}" class="item-image">
    <div class="item-details">
      <div>
        <h4 class="item-name">${item.name}</h4>
        ${item.details ? `<p class="item-description">${item.details}</p>` : ''}
      </div>
      <div class="item-price">${formatCurrency(item.price)}</div>
    </div>
    <div class="item-actions">
      <div class="item-subtotal">
        <p class="item-subtotal-label">Subtotal</p>
        <p class="item-subtotal-price">${formatCurrency(subtotal)}</p>
      </div>
      <div class="item-controls">
        <button class="icon-button delete-button" data-action="delete">🗑️</button>
        <button class="icon-button" data-action="decrease">➖</button>
        <span class="quantity-display">${item.quantity}</span>
        <button class="icon-button" data-action="increase">➕</button>
      </div>
    </div>
  `;

  const checkboxContainer = itemDiv.querySelector('.item-checkbox');
  const checkbox = createCheckbox(item.selected, () => toggleItem(vendorId, item.id));
  checkboxContainer.appendChild(checkbox);

  itemDiv.querySelector('[data-action="delete"]').addEventListener('click', async () => {
    showDeleteModal(item.name, async () => {
      const deleteBtn = itemDiv.querySelector('[data-action="delete"]');
      deleteBtn.disabled = true;
      deleteBtn.style.opacity = '0.5';

      await removeCartItem(item.id);
      removeItem(vendorId, item.id);
      hideDeleteModal();
    });
  });

  itemDiv.querySelector('[data-action="decrease"]').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const increaseBtn = itemDiv.querySelector('[data-action="increase"]');

    btn.disabled = true;
    increaseBtn.disabled = true;
    btn.style.opacity = '0.5';
    increaseBtn.style.opacity = '0.5';

    const newQty = Math.max(1, item.quantity - 1);
    await updateCartQuantity(item.id, newQty);
    updateQuantity(vendorId, item.id, newQty);

    btn.disabled = false;
    increaseBtn.disabled = false;
    btn.style.opacity = '1';
    increaseBtn.style.opacity = '1';
  });

  itemDiv.querySelector('[data-action="increase"]').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const decreaseBtn = itemDiv.querySelector('[data-action="decrease"]');

    btn.disabled = true;
    decreaseBtn.disabled = true;
    btn.style.opacity = '0.5';
    decreaseBtn.style.opacity = '0.5';

    const newQty = item.quantity + 1;
    await updateCartQuantity(item.id, newQty);
    updateQuantity(vendorId, item.id, newQty);

    btn.disabled = false;
    decreaseBtn.disabled = false;
    btn.style.opacity = '1';
    decreaseBtn.style.opacity = '1';
  });

  return itemDiv;
}

function createVendorSection(vendor) {
  const vendorDiv = document.createElement('div');
  vendorDiv.className = 'vendor-section';
  vendorDiv.dataset.vendorId = vendor.id;

  const allSelected = vendor.items.every(i => i.selected);
  const subtotal = vendor.items
    .filter(i => i.selected)
    .reduce((s, i) => s + i.price * i.quantity, 0);

  vendorDiv.innerHTML = `
    <div class="vendor-header">
      <div class="vendor-checkbox"></div>
      <h3>${vendor.name}</h3>
    </div>
    <div class="vendor-items"></div>
    ${subtotal > 0 ? `
      <div class="vendor-subtotal">
        <div class="vendor-subtotal-content">
          <p class="vendor-subtotal-label">Subtotal</p>
          <p class="vendor-subtotal-price">${formatCurrency(subtotal)}</p>
        </div>
      </div>` : ''}
  `;

  const checkboxContainer = vendorDiv.querySelector('.vendor-checkbox');
  const checkbox = createCheckbox(allSelected, () => toggleVendor(vendor.id));
  checkboxContainer.appendChild(checkbox);

  const itemsContainer = vendorDiv.querySelector('.vendor-items');
  vendor.items.forEach(item => itemsContainer.appendChild(createCartItem(item, vendor.id)));

  return vendorDiv;
}

function renderCart() {
  const container = document.getElementById('cart-vendors');
  container.innerHTML = '';

  const hasItems = cartData.vendors.some(v => v.items.length > 0);

  if (!hasItems) {
    container.innerHTML = `
      <div class="empty-state">
        <h3 class="empty-title">Keranjang Belanja Kosong</h3>
        <p class="empty-text">Belum ada produk di keranjang Anda. Mulai belanja sekarang!</p>
        <a href="/pages/buyer/dashboard.php" class="empty-button">Mulai Belanja</a>
      </div>
    `;
  } else {
    cartData.vendors.forEach(v => {
      if (v.items.length > 0) container.appendChild(createVendorSection(v));
    });
  }

  updateSummary();
}

function updateSummary() {
  const totalItems = cartData.vendors.reduce((sum, v) =>
    sum + v.items.filter(i => i.selected).reduce((s, i) => s + i.quantity, 0), 0);
  const totalPrice = cartData.vendors.reduce((sum, v) =>
    sum + v.items.filter(i => i.selected).reduce((s, i) => s + i.price * i.quantity, 0), 0);

  document.getElementById('total-items').textContent = totalItems;
  document.getElementById('total-price').textContent = formatCurrency(totalPrice);

  const checkoutBtn = document.getElementById('checkout-btn');
  const hasItems = cartData.vendors.some(v => v.items.length > 0);
  const checkoutEnabled = window.CHECKOUT_ENABLED !== false;

  if (!hasItems || totalItems === 0 || !checkoutEnabled) {
    checkoutBtn.disabled = true;
    checkoutBtn.style.opacity = '0.5';
    checkoutBtn.style.cursor = 'not-allowed';
  } else {
    checkoutBtn.disabled = false;
    checkoutBtn.style.opacity = '1';
    checkoutBtn.style.cursor = 'pointer';
  }
}

function toggleVendor(vendorId) {
  const vendor = cartData.vendors.find(v => v.id === vendorId);
  if (!vendor) return;
  const allSelected = vendor.items.every(i => i.selected);
  vendor.items.forEach(i => i.selected = !allSelected);
  renderCart();
}

function toggleItem(vendorId, itemId) {
  const vendor = cartData.vendors.find(v => v.id === vendorId);
  const item = vendor?.items.find(i => i.id === itemId);
  if (item) item.selected = !item.selected;
  renderCart();
}

function updateQuantity(vendorId, itemId, newQuantity) {
  const vendor = cartData.vendors.find(v => v.id === vendorId);
  const item = vendor?.items.find(i => i.id === itemId);
  if (item) item.quantity = newQuantity;
  renderCart();
}

function removeItem(vendorId, itemId) {
  const vendor = cartData.vendors.find(v => v.id === vendorId);
  if (!vendor) return;
  vendor.items = vendor.items.filter(i => i.id !== itemId);
  cartData.vendors = cartData.vendors.filter(v => v.items.length > 0);
  window.Toaster?.success('Item dihapus dari keranjang');

  updateCartBadge();

  renderCart();
}

function updateCartBadge() {
  const totalItems = cartData.vendors.reduce((sum, v) =>
    sum + v.items.reduce((s, i) => s + 1, 0), 0);

  const cartLinks = document.querySelectorAll('.nb-cart');
  cartLinks.forEach(link => {
    let badge = link.querySelector('.nb-cart-badge');
    if (totalItems > 0) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'nb-cart-badge';
        badge.setAttribute('aria-label', 'items in cart');
        link.appendChild(badge);
      }
      badge.textContent = totalItems;
      badge.style.display = 'inline-block';
    } else if (badge) {
      badge.style.display = 'none';
    }
  });
}


async function handleCheckout() {
  // Check if checkout is enabled
  if (window.CHECKOUT_ENABLED === false) {
    const reason = window.CHECKOUT_REASON || 'Fitur checkout telah dinonaktifkan oleh admin';
    window.Toaster?.error(reason);
    return;
  }

  const selectedItems = [];
  cartData.vendors.forEach(vendor => {
    vendor.items
      .filter(item => item.selected)
      .forEach(item => selectedItems.push({
        cart_item_id: item.cart_item_id,
        product_id: item.id,
        quantity: item.quantity,
        price: item.price
      }));
  });

  if (selectedItems.length === 0) {
    return window.Toaster?.error('Pilih item yang ingin di-checkout');
  }

  sessionStorage.setItem('checkoutItems', JSON.stringify(selectedItems));
  window.location.href = '/pages/buyer/checkout.php';
}

document.addEventListener('DOMContentLoaded', () => {
  fetchCart();
  document.getElementById('checkout-btn').addEventListener('click', handleCheckout);

  document.getElementById('delete-cancel').addEventListener('click', hideDeleteModal);
  document.getElementById('delete-confirm').addEventListener('click', () => {
    if (deleteItemCallback) {
      deleteItemCallback();
    }
  });
});
