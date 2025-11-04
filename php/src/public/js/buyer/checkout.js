import { escapeHtml } from '../utils/sanitize.js';

let checkoutItems = [];
let cartData = null;
let totalAmountGlobal = 0;
let currentBalanceGlobal = 0;

function formatCurrency(amount) {
    return `Rp${amount.toLocaleString('id-ID')}`;
}

function showModal() {
    const modal = document.getElementById('modal');
    modal.classList.add('show');
}

function hideModal() {
    const modal = document.getElementById('modal');
    modal.classList.remove('show');
}

async function fetchCartItems() {
    try {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', '/api/cart.php?action=getCart', false);
        xhr.send();
        const response = {
            json: () => JSON.parse(xhr.responseText)
        };
        
        const data = await response.json();
        
        if (data.success) {
            return data.cart;
        } else {
            throw new Error(data.error || 'Failed to fetch cart items');
        }
    } catch (error) {
        Toaster.error(error.message);
        return [];
    }
}

function calculateTotal(stores) {
    return stores.reduce((total, store) => {
        return total + store.items.reduce((storeTotal, item) => {
            return storeTotal + (item.price * item.quantity);
        }, 0);
    }, 0);
}

function createStoreCard(store) {
    const card = document.createElement('div');
    card.className = 'order-card';
    
    const itemsHTML = store.items.map(item => {
        const totalPrice = item.price * item.quantity;
        return `
            <div class="order-item">
                <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" class="item-image">
                <div class="item-info">
                    <div>
                        <p class="item-name">${escapeHtml(item.name)}</p>
                    </div>
                    <div class="item-quantity-price">
                        <span class="item-quantity">${item.quantity} x ${formatCurrency(item.price)}</span>
                        <span class="item-price">${formatCurrency(totalPrice)}</span>
                    </div>
                </div>
            </div>
        `;
    }).join('');

    card.innerHTML = `
        <p class="vendor-name">${escapeHtml(store.name)}</p>
        ${itemsHTML}
    `;
    
    return card;
}

function renderStores(stores, checkoutItems) {
    const container = document.getElementById('orders-container');
    container.innerHTML = '';

    const filteredStores = stores.map(store => {
        const filteredItems = store.items.filter(item => {
            const checkoutItem = checkoutItems.find(ci => ci.product_id === item.id);
            if (checkoutItem) {
                item.quantity = checkoutItem.quantity;
                item.selected = true;
                item.cart_item_id = checkoutItem.cart_item_id;
                return true;
            }
            return false;
        });

        return {
            ...store,
            items: filteredItems
        };
    }).filter(store => store.items.length > 0);

    filteredStores.forEach(store => {
        container.appendChild(createStoreCard(store));
    });

    const total = calculateTotal(filteredStores);
    const balance = document.getElementById('current-balance').value;
    document.getElementById('total-amount').textContent = formatCurrency(total);
    document.getElementById('remaining-balance').textContent = formatCurrency(balance - total);
    totalAmountGlobal = total;
    currentBalanceGlobal = balance;

    const hiddenTopup = document.getElementById('hidden-topup');
    const confirmButton = document.getElementById('confirm-button');
    if (total > balance) {
        hiddenTopup.style.display = 'flex';
        confirmButton.disabled = true;
    } else {
        hiddenTopup.style.display = 'none';
        confirmButton.disabled = false;
    }
    return filteredStores;
}

async function processCheckout(shippingAddress, cartData) {
    try {
        const items = cartData.reduce((acc, store) => {
            store.items.forEach(item => {
                if (item.selected) {
                    acc.push({
                        cart_item_id: item.cart_item_id
                    });
                }
            });
            return acc;
        }, []);

        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/cart.php?action=checkout', false);
        xhr.setRequestHeader('Content-Type', 'application/json');
        xhr.send(JSON.stringify({
            shipping_address: shippingAddress,
            items: items
        }));
        const response = {
            json: () => JSON.parse(xhr.responseText)
        };

        const data = await response.json();
        if (!data.success) {
            throw new Error(data.error || 'Checkout failed');
        }
        
        return data;
    } catch (error) {
        throw error;
    }
}

async function handleConfirmPayment() {
    const shippingAddress = document.getElementById('shipping-address').textContent;

    if (totalAmountGlobal > currentBalanceGlobal) {
        Toaster.error('Saldo tidak mencukupi untuk melakukan checkout');
        return;
    }

    if (!cartData || cartData.length === 0) {
        cartData = [];
        Toaster.error('Tidak ada item untuk checkout');
        return;
    }

    if (!shippingAddress || shippingAddress.trim() === '') {
        Toaster.error('Alamat pengiriman tidak boleh kosong');
        return;
    }

    // Show confirmation modal
    const confirmModal = document.getElementById('confirm-checkout-modal');
    confirmModal.classList.add('show');
}

async function proceedCheckout() {
    const button = document.getElementById('confirm-button');
    const shippingAddress = document.getElementById('shipping-address').textContent;
    const confirmModal = document.getElementById('confirm-checkout-modal');

    try {
        confirmModal.classList.remove('show');
        button.disabled = true;
        button.textContent = 'Memproses...';

        const result = await processCheckout(shippingAddress, cartData);

        cartData = [];
        sessionStorage.removeItem('checkoutItems');
        const container = document.getElementById('orders-container');
        container.innerHTML = '';
        document.getElementById('total-amount').textContent = formatCurrency(0);

        showModal();
        Toaster.success('Pesanan berhasil dibuat');

        setTimeout(() => {
            window.location.href = '/pages/buyer/orderhistory.php';
        }, 2000);

    } catch (error) {
        Toaster.error(error.message);
    } finally {
        button.disabled = false;
        button.textContent = 'Konfirmasi Pembayaran';
    }
}

function handleChangeAddress() {
    const addressModal = document.getElementById('address-modal');
    const currentAddress = document.getElementById('shipping-address').textContent;
    document.getElementById('new-address').value = currentAddress;
    addressModal.classList.add('show');
}

function handleSaveAddress() {
    const newAddress = document.getElementById('new-address').value.trim();

    if (!newAddress) {
        Toaster.error('Alamat tidak boleh kosong');
        return;
    }

    document.getElementById('shipping-address').textContent = newAddress;
    document.getElementById('address-modal').classList.remove('show');
    Toaster.success('Alamat pengiriman berhasil diubah');
}

function handleCancelAddress() {
    document.getElementById('address-modal').classList.remove('show');
}

function handleModalClose() {
    hideModal();
    Toaster.success('Pesanan berhasil dibuat');
}

function openTopupModal() {
    const topupModal = document.getElementById('topup-modal');
    const topupError = document.getElementById('topup-error');
    const topupAmount = document.getElementById('topup-amount');

    topupError.textContent = '';
    topupAmount.value = '';
    topupModal.setAttribute('aria-hidden', 'false');
    setTimeout(() => topupAmount.focus(), 0);
}

function closeTopupModal() {
    const topupModal = document.getElementById('topup-modal');
    topupModal.setAttribute('aria-hidden', 'true');
}


document.addEventListener('DOMContentLoaded', async () => {
    try {
        const stores = await fetchCartItems();
        const checkoutItems = JSON.parse(sessionStorage.getItem('checkoutItems') || '[]');

        if (stores && stores.length > 0 && checkoutItems.length > 0) {
            cartData = renderStores(stores, checkoutItems);

        } else {
            Toaster.error('Tidak ada item untuk checkout');
            setTimeout(() => {
                window.location.href = '/pages/buyer/cart.php';
            }, 2000);
        }
    } catch (error) {
        Toaster.error(error.message);
    }

    document.getElementById('confirm-button').addEventListener('click', handleConfirmPayment);
    document.getElementById('close-modal').addEventListener('click', handleModalClose);

    document.getElementById('modal').addEventListener('click', (e) => {
        if (e.target.id === 'modal') {
            handleModalClose();
        }
    });

    document.getElementById('save-address').addEventListener('click', handleSaveAddress);
    document.getElementById('cancel-address').addEventListener('click', handleCancelAddress);

    document.getElementById('address-modal').addEventListener('click', (e) => {
        if (e.target.id === 'address-modal') {
            handleCancelAddress();
        }
    });

    // Top-up modal event listeners
    document.getElementById('open-topup-btn').addEventListener('click', openTopupModal);
    document.getElementById('cancel-topup').addEventListener('click', closeTopupModal);
    // Form submission is handled by basic HTML form, no AJAX interception

    const topupBackdrop = document.querySelector('#topup-modal .nb-modal-backdrop');
    if (topupBackdrop) {
        topupBackdrop.addEventListener('click', closeTopupModal);
    }

    document.addEventListener('keydown', (e) => {
        const topupModal = document.getElementById('topup-modal');
        if (e.key === 'Escape' && topupModal.getAttribute('aria-hidden') === 'false') {
            closeTopupModal();
        }
    });

    // Confirmation modal event listeners
    document.getElementById('proceed-checkout').addEventListener('click', proceedCheckout);
    document.getElementById('cancel-checkout').addEventListener('click', () => {
        document.getElementById('confirm-checkout-modal').classList.remove('show');
    });

    document.getElementById('confirm-checkout-modal').addEventListener('click', (e) => {
        if (e.target.id === 'confirm-checkout-modal') {
            document.getElementById('confirm-checkout-modal').classList.remove('show');
        }
    });
});
