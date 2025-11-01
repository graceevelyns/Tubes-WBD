const API_BASE = '/api/cart.php';

let cartData = { vendors: [] };

function formatCurrency(amount) {
  return `Rp${amount.toLocaleString('id-ID')}`;
}

function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast ${type} show`;
  setTimeout(() => toast.classList.remove('show'), 3000);
}

async function fetchCart() {
  try {
    const res = await fetch(`${API_BASE}?action=getCart`);
    const data = await res.json();

    if (data.success) {
      cartData.vendors = data.cart;
      renderCart();
    } else {
      showToast(data.error || 'Gagal memuat keranjang', 'error');
    }
  } catch (err) {
    console.error(err);
    showToast('Terjadi kesalahan saat memuat keranjang', 'error');
  }
}

async function updateCartQuantity(productId, quantity) {
  try {
    const res = await fetch(`${API_BASE}?action=updateQuantity`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ product_id: productId, quantity })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
  } catch (err) {
    console.error(err);
    showToast('Gagal memperbarui jumlah', 'error');
  }
}

async function removeCartItem(productId) {
  try {
    const res = await fetch(`${API_BASE}?action=removeItem`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ product_id: productId })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
  } catch (err) {
    console.error(err);
    showToast('Gagal menghapus item', 'error');
  }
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
    await removeCartItem(item.id);
    removeItem(vendorId, item.id);
  });

  itemDiv.querySelector('[data-action="decrease"]').addEventListener('click', async () => {
    const newQty = Math.max(1, item.quantity - 1);
    await updateCartQuantity(item.id, newQty);
    updateQuantity(vendorId, item.id, newQty);
  });

  itemDiv.querySelector('[data-action="increase"]').addEventListener('click', async () => {
    const newQty = item.quantity + 1;
    await updateCartQuantity(item.id, newQty);
    updateQuantity(vendorId, item.id, newQty);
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
  cartData.vendors.forEach(v => {
    if (v.items.length > 0) container.appendChild(createVendorSection(v));
  });
  updateSummary();
}

function updateSummary() {
  const totalItems = cartData.vendors.reduce((sum, v) =>
    sum + v.items.filter(i => i.selected).reduce((s, i) => s + i.quantity, 0), 0);
  const totalPrice = cartData.vendors.reduce((sum, v) =>
    sum + v.items.filter(i => i.selected).reduce((s, i) => s + i.price * i.quantity, 0), 0);
  document.getElementById('total-items').textContent = totalItems;
  document.getElementById('total-price').textContent = formatCurrency(totalPrice);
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
  showToast('Item dihapus dari keranjang', 'success');
  renderCart();
}


async function handleCheckout() {
  const shippingAddress = 'ini dummy alamat';

  const selectedItems = [];
  cartData.vendors.forEach(vendor => {
    vendor.items
      .filter(item => item.selected)
      .forEach(item => selectedItems.push({
        vendor_id: vendor.id,
        cart_item_id: item.cart_item_id
      }));
  });

  if (selectedItems.length === 0) {
    return showToast('Pilih item yang ingin di-checkout', 'error');
  }

  try {
    const res = await fetch(`${API_BASE}?action=checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        shipping_address: shippingAddress,
        items: selectedItems
      })
    });

    const data = await res.json();
    if (data.success) {
      showToast('Checkout berhasil!', 'success');
      fetchCart();
    } else {
      showToast('Gagal checkout: ' + data.error, 'error');
    }
  } catch (err) {
    console.error(err);
    showToast('Terjadi kesalahan saat checkout', 'error');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  fetchCart(); 
  document.getElementById('checkout-btn').addEventListener('click', handleCheckout);
});
