/**
 * MEN'S CHOICE — Checkout Controller
 */

import { createNavbar } from './components/navbar.js';
import { createFooter } from './components/footer.js';
import { isAuthenticated } from './services/auth-service.js';
import { getCartItems, clearCart } from './services/cart-service.js';
import { getSavedAddresses, createOrder } from './services/order-service.js';
import { showToast } from './components/toast.js';

document.addEventListener('DOMContentLoaded', async () => {
  // Mount Header & Footer
  const navbarRoot = document.getElementById('navbar-root');
  if (navbarRoot) navbarRoot.replaceWith(createNavbar());

  const footerRoot = document.getElementById('footer-root');
  if (footerRoot) footerRoot.replaceWith(createFooter());

  // Check Authentication
  if (!isAuthenticated()) {
    showToast('Please sign in to proceed with checkout.', 'error');
    window.location.href = '/login.html?redirect=/checkout.html';
    return;
  }

  // Load Cart Items
  const cartItems = getCartItems();
  if (cartItems.length === 0) {
    showToast('Your shopping cart is empty.', 'error');
    window.location.href = '/cart.html';
    return;
  }

  // DOM Elements
  const savedAddressesContainer = document.getElementById('saved-addresses-container');
  const toggleNewAddrBtn = document.getElementById('toggle-new-address-btn');
  const newAddrWrapper = document.getElementById('new-address-form-wrapper');
  const newAddrForm = document.getElementById('new-address-form');

  const itemsListContainer = document.getElementById('checkout-items-list');
  const subtotalEl = document.getElementById('chk-summary-subtotal');
  const deliveryEl = document.getElementById('chk-summary-delivery');
  const discountEl = document.getElementById('chk-summary-discount');
  const totalEl = document.getElementById('chk-summary-total');

  const placeOrderBtn = document.getElementById('place-order-btn');
  const checkoutAlert = document.getElementById('checkout-alert');

  // Address State
  let savedAddresses = [];
  let selectedAddressId = null;
  let isNewAddressActive = false;

  // 1. Fetch & Render Saved Addresses
  async function loadAddresses() {
    savedAddresses = await getSavedAddresses();

    if (savedAddresses.length === 0) {
      // No saved address, show form automatically
      isNewAddressActive = true;
      newAddrWrapper.style.display = 'block';
      toggleNewAddrBtn.style.display = 'none';
      savedAddressesContainer.innerHTML = `
        <div style="font-size: 0.875rem; color: var(--color-text-secondary);">
          No saved addresses found. Please enter your delivery details below.
        </div>
      `;
    } else {
      newAddrWrapper.style.display = 'none';
      toggleNewAddrBtn.style.display = 'inline-block';
      isNewAddressActive = false;

      // Select default or first address
      const defaultAddr = savedAddresses.find(a => a.is_default) || savedAddresses[0];
      selectedAddressId = defaultAddr.id;

      savedAddressesContainer.innerHTML = savedAddresses.map(addr => `
        <label class="mc-card" style="padding: var(--space-4); display: flex; align-items: flex-start; gap: 0.75rem; cursor: pointer; border-color: ${addr.id === selectedAddressId ? 'var(--color-primary)' : 'var(--color-border)'}; background-color: ${addr.id === selectedAddressId ? 'var(--color-bg-soft)' : 'var(--color-bg)'};">
          <input type="radio" name="selected-address" value="${addr.id}" ${addr.id === selectedAddressId ? 'checked' : ''} style="margin-top: 0.2rem;" />
          <div style="flex: 1;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.25rem;">
              <span style="font-weight: 600; font-size: 0.9375rem;">${addr.full_name} (${addr.address_type})</span>
              ${addr.is_default ? '<span class="mc-badge mc-badge-sale">DEFAULT</span>' : ''}
            </div>
            <div style="font-size: 0.8125rem; color: var(--color-text-secondary); line-height: 1.4;">
              ${addr.address_line1}${addr.landmark ? ', ' + addr.landmark : ''}<br />
              ${addr.city}, ${addr.state} - ${addr.pincode}<br />
              <strong>Phone:</strong> ${addr.phone}
            </div>
          </div>
        </label>
      `).join('');

      // Add radio listener
      const radios = savedAddressesContainer.querySelectorAll('input[name="selected-address"]');
      radios.forEach(radio => {
        radio.addEventListener('change', (e) => {
          selectedAddressId = parseInt(e.target.value, 10);
          loadAddresses(); // Refresh border highlighting
        });
      });
    }
  }

  await loadAddresses();

  // Toggle New Address Form
  toggleNewAddrBtn?.addEventListener('click', () => {
    isNewAddressActive = !isNewAddressActive;
    newAddrWrapper.style.display = isNewAddressActive ? 'block' : 'none';
    toggleNewAddrBtn.textContent = isNewAddressActive ? 'Cancel New Address' : '+ Add New Address';
  });

  // 2. Render Order Items & Totals Summary
  function renderOrderSummary() {
    itemsListContainer.innerHTML = cartItems.map(item => `
      <div style="display: flex; gap: 0.75rem; align-items: center;">
        <div style="width: 50px; height: 60px; border-radius: var(--radius-xs); overflow: hidden; background: var(--color-bg-soft); flex-shrink: 0;">
          <img src="${item.product.primary_image || item.product.images[0]?.image_url || '/src/assets/products/jeans-1.jpg'}" alt="${item.product.name}" style="width: 100%; height: 100%; object-fit: cover;" />
        </div>
        <div style="flex: 1; min-width: 0;">
          <div style="font-size: 0.8125rem; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${item.product.name}</div>
          <div style="font-size: 0.75rem; color: var(--color-text-secondary);">Size: ${item.size} | Qty: ${item.quantity}</div>
          <div style="font-size: 0.8125rem; font-weight: 700; color: var(--color-primary);">₹${item.subtotal.toLocaleString('en-IN')}</div>
        </div>
      </div>
    `).join('');

    const subtotal = cartItems.reduce((acc, item) => acc + item.subtotal, 0);
    const delivery = subtotal >= 999 ? 0 : 99;
    const discount = 0;
    const total = subtotal + delivery - discount;

    subtotalEl.textContent = `₹${subtotal.toLocaleString('en-IN')}`;
    deliveryEl.textContent = delivery === 0 ? 'FREE' : `₹${delivery}`;
    discountEl.textContent = `-₹${discount}`;
    totalEl.textContent = `₹${total.toLocaleString('en-IN')}`;
  }

  renderOrderSummary();

  // 3. Form Input Validation Helpers
  function validateNewAddressForm() {
    const nameInput = document.getElementById('chk-name');
    const phoneInput = document.getElementById('chk-phone');
    const line1Input = document.getElementById('chk-line1');
    const landmarkInput = document.getElementById('chk-landmark');
    const pincodeInput = document.getElementById('chk-pincode');
    const cityInput = document.getElementById('chk-city');
    const stateInput = document.getElementById('chk-state');
    const typeInput = document.querySelector('input[name="chk-type"]:checked');

    let hasError = false;

    // Clear errors
    ['chk-name-error', 'chk-phone-error', 'chk-line1-error', 'chk-pincode-error', 'chk-city-error', 'chk-state-error'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.textContent = '';
    });

    if (!nameInput.value.trim()) {
      document.getElementById('chk-name-error').textContent = 'Please enter your full name.';
      hasError = true;
    }

    const cleanPhone = phoneInput.value.trim().replace(/[\s+-]/g, '');
    if (!cleanPhone) {
      document.getElementById('chk-phone-error').textContent = 'Please enter your mobile number.';
      hasError = true;
    } else if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      document.getElementById('chk-phone-error').textContent = 'Please enter a valid 10-digit Indian mobile number (e.g. 9876543210).';
      hasError = true;
    }

    if (!line1Input.value.trim()) {
      document.getElementById('chk-line1-error').textContent = 'Please enter building/street address.';
      hasError = true;
    }

    const cleanPin = pincodeInput.value.trim();
    if (!cleanPin) {
      document.getElementById('chk-pincode-error').textContent = 'Pincode is required.';
      hasError = true;
    } else if (!/^\d{6}$/.test(cleanPin)) {
      document.getElementById('chk-pincode-error').textContent = 'Enter a valid 6-digit pincode.';
      hasError = true;
    }

    if (!cityInput.value.trim()) {
      document.getElementById('chk-city-error').textContent = 'City is required.';
      hasError = true;
    }

    if (!stateInput.value.trim()) {
      document.getElementById('chk-state-error').textContent = 'State is required.';
      hasError = true;
    }

    if (hasError) return null;

    return {
      full_name: nameInput.value.trim(),
      phone: phoneInput.value.trim(),
      address_line1: line1Input.value.trim(),
      landmark: landmarkInput.value.trim(),
      pincode: cleanPin,
      city: cityInput.value.trim(),
      state: stateInput.value.trim(),
      address_type: typeInput ? typeInput.value : 'HOME',
      is_default: document.getElementById('chk-save-address')?.checked || false,
    };
  }

  // 4. Place Order Click Handler
  placeOrderBtn.addEventListener('click', async () => {
    checkoutAlert.style.display = 'none';

    let addressId = null;
    let addressData = null;

    if (isNewAddressActive || savedAddresses.length === 0) {
      addressData = validateNewAddressForm();
      if (!addressData) return;
    } else {
      addressId = selectedAddressId;
      if (!addressId) {
        checkoutAlert.textContent = 'Please select a delivery address.';
        checkoutAlert.style.display = 'block';
        return;
      }
    }

    const paymentMethod = document.querySelector('input[name="payment-method"]:checked')?.value || 'COD';

    // Anti-duplicate click lock
    placeOrderBtn.disabled = true;
    placeOrderBtn.innerHTML = `<span class="mc-spinner"></span> Processing Order...`;

    try {
      const response = await createOrder({ addressId, addressData, paymentMethod });

      if (response.success && response.order) {
        clearCart(); // Clear local guest cart copy
        showToast('Order placed successfully!', 'success');
        setTimeout(() => {
          window.location.href = `/order-confirmation.html?order_number=${response.order.order_number}`;
        }, 500);
      } else {
        checkoutAlert.textContent = response.message || 'Failed to place order. Please check item stock or address.';
        checkoutAlert.style.display = 'block';
        placeOrderBtn.disabled = false;
        placeOrderBtn.innerHTML = `Place Order`;
      }
    } catch (err) {
      checkoutAlert.textContent = err.message || 'An error occurred while placing order.';
      checkoutAlert.style.display = 'block';
      placeOrderBtn.disabled = false;
      placeOrderBtn.innerHTML = `Place Order`;
    }
  });
});
