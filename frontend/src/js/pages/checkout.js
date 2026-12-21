/**
 * MEN'S CHOICE — Checkout Page Controller
 * Handles customer contact details, saved address selector, new address entry,
 * authoritative order summary calculation, server validation, and order placement.
 */

import { createNavbar } from '../components/navbar.js';
import { createFooter } from '../components/footer.js';
import { getCurrentUser, isAuthenticated, checkAuthStatus } from '../services/auth-service.js';
import { getCartItems, hydrateCartItems, clearCart } from '../services/cart-service.js';
import { resolveCanonicalSlug } from '../services/product-service.js';
import { getSavedAddresses, createOrder, createRazorpayOrder, verifyRazorpayPayment } from '../services/order-service.js';
import { showToast } from '../components/toast.js';

document.addEventListener('DOMContentLoaded', async () => {
  // 1. Mount Header & Footer
  const navbarRoot = document.getElementById('navbar-root');
  if (navbarRoot) navbarRoot.replaceWith(createNavbar());

  const footerRoot = document.getElementById('footer-root');
  if (footerRoot) footerRoot.replaceWith(createFooter());

  // Await verified backend session status before rendering checkout
  const verifiedUser = await checkAuthStatus(true);
  if (!verifiedUser || !isAuthenticated()) {
    const returnUrl = encodeURIComponent('/checkout.html');
    window.location.replace(`/login.html?redirect=${returnUrl}`);
    return;
  }

  // 2. DOM Elements
  const emptyNotice = document.getElementById('checkout-empty-notice');
  const mainGrid = document.getElementById('checkout-main-grid');

  const authBadge = document.getElementById('auth-status-badge');

  const nameInput = document.getElementById('chk-name');
  const emailInput = document.getElementById('chk-email');
  const phoneInput = document.getElementById('chk-phone');

  const savedWrapper = document.getElementById('saved-addresses-wrapper');
  const savedContainer = document.getElementById('saved-addresses-container');
  const toggleNewAddrBtn = document.getElementById('toggle-new-address-btn');
  const newAddrWrapper = document.getElementById('new-address-form-wrapper');
  const newAddrHeading = document.getElementById('new-address-heading-row');

  const line1Input = document.getElementById('chk-line1');
  const landmarkInput = document.getElementById('chk-landmark');
  const pincodeInput = document.getElementById('chk-pincode');
  const cityInput = document.getElementById('chk-city');
  const stateInput = document.getElementById('chk-state');
  const saveAddrCheckbox = document.getElementById('chk-save-address');
  const saveAddrWrap = document.getElementById('save-address-checkbox-wrap');

  const itemsListContainer = document.getElementById('checkout-items-list');
  const summaryCountEl = document.getElementById('chk-summary-count');
  const subtotalEl = document.getElementById('chk-summary-subtotal');
  const deliveryEl = document.getElementById('chk-summary-delivery');
  const totalEl = document.getElementById('chk-summary-total');

  const labelCod = document.getElementById('label-payment-cod');
  const labelUpi = document.getElementById('label-payment-upi');
  const placeOrderBtn = document.getElementById('place-order-btn');
  const retryPaymentBtn = document.getElementById('retry-payment-btn');
  const paymentStatusEl = document.getElementById('checkout-payment-status');
  const checkoutAlert = document.getElementById('checkout-alert');

  // State
  let currentUser = getCurrentUser();
  let savedAddresses = [];
  let selectedAddressId = null;
  let isNewAddressActive = true;
  let pendingOnlineOrder = null;

  // 3. Hydrate & Check Cart Items
  await hydrateCartItems();
  const cartItems = getCartItems();
  if (!cartItems || cartItems.length === 0) {
    if (emptyNotice && mainGrid) {
      emptyNotice.style.display = 'block';
      mainGrid.style.display = 'none';
    }
    return;
  }

  // Auth confirmed and cart non-empty: reveal checkout layout
  if (mainGrid) {
    mainGrid.style.display = '';
  }

  // 4. Render Cart Order Summary
  renderOrderSummary(cartItems);

  // 5. Setup Customer Identity & Address State
  await initCustomerAndAddresses();

  // 6. Payment Method Toggle Listeners
  initPaymentSelection();

  // 7. Place Order & Retry Payment Click Listeners
  if (placeOrderBtn) {
    placeOrderBtn.addEventListener('click', handlePlaceOrder);
  }
  if (retryPaymentBtn) {
    retryPaymentBtn.addEventListener('click', () => {
      if (pendingOnlineOrder) {
        launchRazorpayPayment(pendingOnlineOrder);
      } else {
        handlePlaceOrder();
      }
    });
  }

  /**
   * Render Order Summary Items & Price Breakdown
   */
  function renderOrderSummary(items) {
    const totalCount = items.reduce((acc, item) => acc + (item.quantity || 1), 0);
    if (summaryCountEl) {
      summaryCountEl.textContent = `${totalCount} ${totalCount === 1 ? 'item' : 'items'}`;
    }

    if (itemsListContainer) {
      itemsListContainer.innerHTML = items.map(item => {
        const prod = item.product || {};
        const imgUrl = prod.images?.front || prod.primary_image || (prod.images && prod.images[0]?.image_url) || 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80';
        const itemPrice = prod.currentPrice || prod.price || 0;
        const lineTotal = itemPrice * (item.quantity || 1);

        return `
          <div style="display: flex; gap: 0.75rem; align-items: center; padding-bottom: 0.5rem; border-bottom: 1px solid var(--color-border-light, #f0f0f0);">
            <div style="width: 52px; height: 64px; border-radius: var(--radius-xs); overflow: hidden; background: var(--color-bg-soft); flex-shrink: 0; border: 1px solid var(--color-border);">
              <img src="${imgUrl}" alt="${prod.name || 'Product'}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80';" />
            </div>
            <div style="flex: 1; min-width: 0;">
              <div style="font-size: 0.8125rem; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--color-primary);">${prod.name || 'Men\'s Denim'}</div>
              <div style="font-size: 0.75rem; color: var(--color-text-secondary); margin-top: 0.15rem;">
                Size: <strong style="color: var(--color-text);">${item.size || '32'}</strong> | Qty: <strong style="color: var(--color-text);">${item.quantity || 1}</strong>
                ${item.color ? ` | <span style="text-transform: capitalize;">${item.color}</span>` : ''}
              </div>
              <div style="font-size: 0.8125rem; font-weight: 800; color: var(--color-primary); margin-top: 0.2rem;">
                ₹${Number(lineTotal).toLocaleString('en-IN')}
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    const subtotal = items.reduce((acc, item) => {
      const price = item.product?.currentPrice || item.product?.price || 0;
      return acc + (price * (item.quantity || 1));
    }, 0);

    const delivery = subtotal >= 999 ? 0 : 99;
    const finalTotal = subtotal + delivery;

    if (subtotalEl) subtotalEl.textContent = `₹${subtotal.toLocaleString('en-IN')}`;
    if (deliveryEl) {
      if (delivery === 0) {
        deliveryEl.textContent = 'FREE';
        deliveryEl.style.color = 'var(--color-success)';
      } else {
        deliveryEl.textContent = `₹${delivery}`;
        deliveryEl.style.color = 'var(--color-text)';
      }
    }
    if (totalEl) totalEl.textContent = `₹${finalTotal.toLocaleString('en-IN')}`;
  }

  /**
   * Initialize Customer Information & Saved Addresses
   */
  async function initCustomerAndAddresses() {
    currentUser = getCurrentUser();

    if (currentUser) {
      // Authenticated User
      if (authBadge) {
        authBadge.innerHTML = `
          <span class="mc-badge mc-badge-success" style="font-size: 0.75rem;">
            ✓ Signed in as ${currentUser.email || currentUser.username}
          </span>
        `;
      }

      // Pre-fill profile fields
      if (emailInput && !emailInput.value) emailInput.value = currentUser.email || '';
      if (nameInput && !nameInput.value) {
        nameInput.value = currentUser.first_name ? `${currentUser.first_name} ${currentUser.last_name || ''}`.trim() : (currentUser.name || '');
      }
      if (phoneInput && !phoneInput.value && currentUser.phone) phoneInput.value = currentUser.phone;

      // Fetch Saved Addresses
      try {
        savedAddresses = await getSavedAddresses();
      } catch (e) {
        savedAddresses = [];
      }

      if (savedAddresses && savedAddresses.length > 0) {
        isNewAddressActive = false;
        if (savedWrapper) savedWrapper.style.display = 'block';
        if (toggleNewAddrBtn) {
          toggleNewAddrBtn.style.display = 'inline-flex';
          toggleNewAddrBtn.textContent = '+ Add New Address';
        }
        if (newAddrWrapper) newAddrWrapper.style.display = 'none';

        // Select default address or first
        const defaultAddr = savedAddresses.find(a => a.is_default) || savedAddresses[0];
        selectedAddressId = defaultAddr.id;

        renderSavedAddresses();
      } else {
        // Logged in but has no saved addresses
        isNewAddressActive = true;
        if (savedWrapper) savedWrapper.style.display = 'none';
        if (toggleNewAddrBtn) toggleNewAddrBtn.style.display = 'none';
        if (newAddrWrapper) newAddrWrapper.style.display = 'block';
      }
    } else {
      window.location.replace(`/login.html?redirect=${encodeURIComponent('/checkout.html')}`);
      return;
    }

    // Toggle button listener
    if (toggleNewAddrBtn) {
      toggleNewAddrBtn.addEventListener('click', () => {
        isNewAddressActive = !isNewAddressActive;
        if (newAddrWrapper) {
          newAddrWrapper.style.display = isNewAddressActive ? 'block' : 'none';
        }
        if (newAddrHeading) {
          newAddrHeading.style.display = isNewAddressActive ? 'block' : 'none';
        }
        toggleNewAddrBtn.textContent = isNewAddressActive ? 'Cancel' : '+ Add New Address';

        // Update border highlights on saved addresses
        if (savedContainer) {
          const cards = savedContainer.querySelectorAll('.mc-saved-addr-card');
          cards.forEach(card => {
            card.style.opacity = isNewAddressActive ? '0.6' : '1';
          });
        }
      });
    }
  }

  /**
   * Render Saved Addresses Radio Cards
   */
  function renderSavedAddresses() {
    if (!savedContainer) return;

    savedContainer.innerHTML = savedAddresses.map(addr => {
      const isSelected = addr.id === selectedAddressId && !isNewAddressActive;
      return `
        <label class="mc-card mc-saved-addr-card" style="padding: var(--space-4); display: flex; align-items: flex-start; gap: 0.75rem; cursor: pointer; border-color: ${isSelected ? 'var(--color-primary)' : 'var(--color-border)'}; background-color: ${isSelected ? 'var(--color-bg-soft)' : 'var(--color-bg)'}; transition: all 0.2s;">
          <input type="radio" name="selected-address" value="${addr.id}" ${isSelected ? 'checked' : ''} style="margin-top: 0.25rem; accent-color: var(--color-primary);" />
          <div style="flex: 1;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.35rem;">
              <span style="font-weight: 700; font-size: 0.9375rem; color: var(--color-primary);">${addr.full_name}</span>
              <div style="display: flex; gap: 0.35rem; align-items: center;">
                <span class="mc-badge" style="font-size: 0.7rem; background: var(--color-bg-soft); border: 1px solid var(--color-border);">${addr.address_type || 'HOME'}</span>
                ${addr.is_default ? '<span class="mc-badge mc-badge-sale" style="font-size: 0.7rem;">DEFAULT</span>' : ''}
              </div>
            </div>
            <div style="font-size: 0.8125rem; color: var(--color-text-secondary); line-height: 1.45;">
              ${addr.address_line1}${addr.landmark ? `, Landmark: ${addr.landmark}` : ''}<br />
              ${addr.city}, ${addr.state} — <strong>${addr.pincode}</strong><br />
              <span style="color: var(--color-text); font-weight: 500;">Phone: +91 ${addr.phone}</span>
            </div>
          </div>
        </label>
      `;
    }).join('');

    // Attach Change Listeners
    const radios = savedContainer.querySelectorAll('input[name="selected-address"]');
    radios.forEach(radio => {
      radio.addEventListener('change', (e) => {
        selectedAddressId = parseInt(e.target.value, 10);
        isNewAddressActive = false;
        if (newAddrWrapper) newAddrWrapper.style.display = 'none';
        if (newAddrHeading) newAddrHeading.style.display = 'none';
        if (toggleNewAddrBtn) toggleNewAddrBtn.textContent = '+ Add New Address';
        renderSavedAddresses();
      });
    });
  }

  /**
   * Payment Method Selection Visual Feedback
   */
  function initPaymentSelection() {
    const radios = document.querySelectorAll('input[name="payment-method"]');
    radios.forEach(radio => {
      radio.addEventListener('change', (e) => {
        const val = e.target.value;
        if (val === 'COD') {
          if (labelCod) {
            labelCod.style.borderColor = 'var(--color-primary)';
            labelCod.style.backgroundColor = 'var(--color-bg-soft)';
          }
          if (labelUpi) {
            labelUpi.style.borderColor = 'var(--color-border)';
            labelUpi.style.backgroundColor = 'var(--color-bg)';
          }
          if (placeOrderBtn && !placeOrderBtn.disabled) {
            placeOrderBtn.textContent = 'Place Order';
          }
        } else {
          if (labelUpi) {
            labelUpi.style.borderColor = 'var(--color-primary)';
            labelUpi.style.backgroundColor = 'var(--color-bg-soft)';
          }
          if (labelCod) {
            labelCod.style.borderColor = 'var(--color-border)';
            labelCod.style.backgroundColor = 'var(--color-bg)';
          }
          if (placeOrderBtn && !placeOrderBtn.disabled) {
            placeOrderBtn.textContent = 'Pay Online using Razorpay';
          }
        }
      });
    });
  }

  /**
   * Validate Customer Contact and Address Fields
   */
  function validateForm() {
    let hasError = false;

    // Reset error texts
    const errorIds = [
      'chk-name-error', 'chk-email-error', 'chk-phone-error',
      'chk-line1-error', 'chk-pincode-error', 'chk-city-error', 'chk-state-error'
    ];
    errorIds.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.textContent = '';
    });

    // 1. Customer Name
    const nameVal = nameInput ? nameInput.value.trim() : '';
    if (!nameVal || nameVal.length < 2) {
      document.getElementById('chk-name-error').textContent = 'Please enter customer full name (min 2 characters).';
      hasError = true;
    }

    // 2. Customer Email
    const emailVal = emailInput ? emailInput.value.trim() : '';
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailVal) {
      document.getElementById('chk-email-error').textContent = 'Email address is required for order confirmation.';
      hasError = true;
    } else if (!emailPattern.test(emailVal)) {
      document.getElementById('chk-email-error').textContent = 'Please enter a valid email address.';
      hasError = true;
    }

    // 3. Customer Mobile Phone
    const rawPhone = phoneInput ? phoneInput.value.trim().replace(/[\s+-]/g, '') : '';
    const cleanPhone = rawPhone.length > 10 && rawPhone.startsWith('91') ? rawPhone.slice(2) : rawPhone;
    if (!cleanPhone) {
      document.getElementById('chk-phone-error').textContent = 'Mobile number is required.';
      hasError = true;
    } else if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      document.getElementById('chk-phone-error').textContent = 'Please enter a valid 10-digit Indian mobile number.';
      hasError = true;
    }

    // If using a saved address, return customer details + saved address ID
    if (!isNewAddressActive && selectedAddressId) {
      if (hasError) return null;
      return {
        customer: { name: nameVal, email: emailVal, phone: cleanPhone },
        useSavedAddressId: selectedAddressId,
        newAddressData: null
      };
    }

    // 4. Validate New Address Fields
    const line1Val = line1Input ? line1Input.value.trim() : '';
    if (!line1Val || line1Val.length < 5) {
      document.getElementById('chk-line1-error').textContent = 'Please enter complete building and street address.';
      hasError = true;
    }

    const pinVal = pincodeInput ? pincodeInput.value.trim() : '';
    if (!pinVal) {
      document.getElementById('chk-pincode-error').textContent = 'PIN code is required.';
      hasError = true;
    } else if (!/^\d{6}$/.test(pinVal)) {
      document.getElementById('chk-pincode-error').textContent = 'Enter a valid 6-digit PIN code.';
      hasError = true;
    }

    const cityVal = cityInput ? cityInput.value.trim() : '';
    if (!cityVal) {
      document.getElementById('chk-city-error').textContent = 'City is required.';
      hasError = true;
    }

    const stateVal = stateInput ? stateInput.value.trim() : '';
    if (!stateVal) {
      document.getElementById('chk-state-error').textContent = 'State is required.';
      hasError = true;
    }

    const typeRadio = document.querySelector('input[name="chk-type"]:checked');
    const addrType = typeRadio ? typeRadio.value : 'HOME';

    if (hasError) return null;

    return {
      customer: { name: nameVal, email: emailVal, phone: cleanPhone },
      useSavedAddressId: null,
      newAddressData: {
        full_name: nameVal,
        phone: cleanPhone,
        email: emailVal,
        address_line1: line1Val,
        landmark: landmarkInput ? landmarkInput.value.trim() : '',
        pincode: pinVal,
        city: cityVal,
        state: stateVal,
        address_type: addrType,
        is_default: saveAddrCheckbox ? saveAddrCheckbox.checked : false,
      }
    };
  }

  function setPaymentStatus(state, detail = '', showRetry = false, orderNumber = '') {
    if (paymentStatusEl) {
      if (!state) {
        paymentStatusEl.style.display = 'none';
        paymentStatusEl.innerHTML = '';
      } else {
        const styles = {
          processing: { bg: '#EFF6FF', border: '#BFDBFE', color: '#1E40AF', title: 'Processing Payment' },
          success: { bg: '#F0FDF4', border: '#BBF7D0', color: '#166534', title: 'Payment Successful' },
          failed: { bg: '#FEF2F2', border: '#FECACA', color: '#991B1B', title: 'Payment Failed' },
        };
        const cfg = styles[state] || styles.processing;
        paymentStatusEl.style.display = 'block';
        paymentStatusEl.style.backgroundColor = cfg.bg;
        paymentStatusEl.style.border = `1px solid ${cfg.border}`;
        paymentStatusEl.style.color = cfg.color;
        const receiptLink = orderNumber
          ? `<div style="margin-top: 0.4rem;"><a href="/order-confirmation.html?order_number=${encodeURIComponent(orderNumber)}" style="color: inherit; font-weight: 600; text-decoration: underline;">View Order #${orderNumber}</a></div>`
          : '';
        paymentStatusEl.innerHTML = `
          <div style="font-weight: 700;">${cfg.title}</div>
          ${detail ? `<div style="margin-top: 0.2rem; font-size: 0.8rem;">${detail}</div>` : ''}
          ${receiptLink}
        `;
      }
    }
    if (retryPaymentBtn) {
      retryPaymentBtn.style.display = showRetry ? 'block' : 'none';
    }
  }

  function resetPlaceOrderButton(paymentMethod = 'COD') {
    if (!placeOrderBtn) return;
    placeOrderBtn.disabled = false;
    placeOrderBtn.textContent = paymentMethod === 'RAZORPAY' ? 'Pay Online using Razorpay' : 'Place Order';
  }

  async function launchRazorpayPayment(order, customerDetails = null) {
    const contact = customerDetails || {
      name: (nameInput ? nameInput.value.trim() : '') || order.shipping_name || '',
      email: (emailInput ? emailInput.value.trim() : '') || order.customer_email || '',
      phone: (phoneInput ? phoneInput.value.trim() : '') || order.shipping_phone || '',
    };

    if (retryPaymentBtn) retryPaymentBtn.style.display = 'none';
    if (placeOrderBtn) {
      placeOrderBtn.disabled = true;
      placeOrderBtn.innerHTML = `
        <span style="display: inline-flex; align-items: center; gap: 0.5rem;">
          <svg class="mc-spin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <circle cx="12" cy="12" r="10" stroke-opacity="0.25"></circle>
            <path d="M12 2a10 10 0 0 1 10 10"></path>
          </svg>
          Processing Payment...
        </span>
      `;
    }
    setPaymentStatus('processing', `Connecting to Razorpay Test Mode for Order #${order.order_number}...`, false);

    try {
      const rzpRes = await createRazorpayOrder(order.order_number);

      if (!rzpRes.success || !rzpRes.data) {
        setPaymentStatus('failed', rzpRes.message || 'Could not initialize Razorpay checkout.', true, order.order_number);
        showToast('Payment Failed: ' + (rzpRes.message || 'Could not initialize Razorpay.'), 'error');
        resetPlaceOrderButton('RAZORPAY');
        return;
      }

      const rzpData = rzpRes.data;

      if (typeof window.Razorpay !== 'function') {
        setPaymentStatus('failed', 'Razorpay Checkout SDK could not be loaded.', true, order.order_number);
        showToast('Payment Failed: Razorpay SDK unavailable.', 'error');
        resetPlaceOrderButton('RAZORPAY');
        return;
      }

      const options = {
        key: rzpData.key_id,
        amount: rzpData.amount,
        currency: rzpData.currency || 'INR',
        name: "MEN'S CHOICE",
        description: `Order #${rzpData.order_number} (Test Mode)`,
        order_id: rzpData.razorpay_order_id,
        prefill: {
          name: contact.name,
          email: contact.email,
          contact: contact.phone
        },
        theme: { color: "#111111" },
        handler: async function (response) {
          setPaymentStatus('processing', 'Verifying Razorpay payment signature with server...', false);
          showToast('Processing Payment...', 'info');
          try {
            const verifyRes = await verifyRazorpayPayment({
              orderNumber: rzpData.order_number,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            if (verifyRes && verifyRes.success) {
              clearCart();
              pendingOnlineOrder = null;
              setPaymentStatus('success', 'Your payment is verified. Redirecting to order confirmation...', false);
              showToast('Payment Successful!', 'success');
              setTimeout(() => {
                window.location.href = `/order-confirmation.html?order_number=${encodeURIComponent(rzpData.order_number)}`;
              }, 600);
            } else {
              const errMsg = verifyRes?.message || 'Signature verification failed.';
              setPaymentStatus('failed', errMsg, true, rzpData.order_number);
              showToast(`Payment Failed: ${errMsg}`, 'error');
              resetPlaceOrderButton('RAZORPAY');
            }
          } catch (e) {
            const errMsg = e?.message || 'Unable to verify payment.';
            setPaymentStatus('failed', errMsg, true, rzpData.order_number);
            showToast(`Payment Failed: ${errMsg}`, 'error');
            resetPlaceOrderButton('RAZORPAY');
          }
        },
        modal: {
          ondismiss: function () {
            setPaymentStatus('failed', 'Payment window closed before completion. You can retry payment below.', true, rzpData.order_number);
            showToast('Payment cancelled. Click Retry Payment to continue.', 'info');
            resetPlaceOrderButton('RAZORPAY');
          }
        }
      };

      const rzpInstance = new window.Razorpay(options);
      rzpInstance.on('payment.failed', function (resp) {
        const desc = resp?.error?.description || 'Transaction declined by gateway.';
        setPaymentStatus('failed', desc, true, rzpData.order_number);
        showToast(`Payment Failed: ${desc}`, 'error');
        resetPlaceOrderButton('RAZORPAY');
      });
      rzpInstance.open();
    } catch (err) {
      setPaymentStatus('failed', err?.message || 'Unable to start Razorpay Checkout.', true, order.order_number);
      showToast(err?.message || 'Payment Failed.', 'error');
      resetPlaceOrderButton('RAZORPAY');
    }
  }

  /**
   * Handle Place Order Submission
   */
  async function handlePlaceOrder() {
    if (checkoutAlert) checkoutAlert.style.display = 'none';

    const paymentMethod = document.querySelector('input[name="payment-method"]:checked')?.value || 'COD';

    // Reuse existing unpaid online order instead of creating duplicate orders on retry
    if (paymentMethod === 'RAZORPAY' && pendingOnlineOrder) {
      await launchRazorpayPayment(pendingOnlineOrder);
      return;
    }

    // Validate inputs
    const validated = validateForm();
    if (!validated) {
      if (checkoutAlert) {
        checkoutAlert.textContent = 'Please fix the highlighted fields above before placing order.';
        checkoutAlert.style.display = 'block';
      }
      return;
    }

    // Build payload items from cart (always resolve canonical DB slug and valid single-color default)
    const latestCartItems = getCartItems();
    const payloadItems = (latestCartItems.length ? latestCartItems : cartItems).map(item => {
      const prodColors = item.product?.colors;
      let resolvedColor = item.color || 'Standard';
      if (
        Array.isArray(prodColors) &&
        prodColors.length === 1 &&
        !prodColors.some(c => c.toLowerCase() === String(resolvedColor).toLowerCase())
      ) {
        resolvedColor = prodColors[0];
      }
      return {
        product_id: resolveCanonicalSlug(item.slug || item.product?.slug || item.productId || item.id),
        size: item.size || '32',
        color: resolvedColor,
        quantity: item.quantity || 1
      };
    });

    // Disable button & show spinner
    placeOrderBtn.disabled = true;
    placeOrderBtn.innerHTML = `
      <span style="display: inline-flex; align-items: center; gap: 0.5rem;">
        <svg class="mc-spin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <circle cx="12" cy="12" r="10" stroke-opacity="0.25"></circle>
          <path d="M12 2a10 10 0 0 1 10 10"></path>
        </svg>
        ${paymentMethod === 'RAZORPAY' ? 'Processing Payment...' : 'Processing Order...'}
      </span>
    `;

    try {
      const orderPayload = {
        paymentMethod,
        email: validated.customer.email,
        items: payloadItems
      };

      if (validated.useSavedAddressId) {
        orderPayload.addressId = validated.useSavedAddressId;
      } else {
        orderPayload.addressData = validated.newAddressData;
      }

      // Step A: Create Order on Django Backend
      const orderRes = await createOrder(orderPayload);

      if (!orderRes.success || !orderRes.order) {
        throw new Error(orderRes.message || 'Failed to place order.');
      }

      const order = orderRes.order;

      // Step B1: Cash on Delivery Flow
      if (paymentMethod === 'COD') {
        clearCart();
        showToast('Order placed successfully with Cash on Delivery!', 'success');
        setTimeout(() => {
          window.location.href = `/order-confirmation.html?order_number=${order.order_number}`;
        }, 300);
        return;
      }

      // Step B2: Razorpay Online Payment Flow
      pendingOnlineOrder = order;
      await launchRazorpayPayment(order, validated.customer);

    } catch (err) {
      if (checkoutAlert) {
        checkoutAlert.textContent = err.message || 'An error occurred while creating your order. Please try again.';
        checkoutAlert.style.display = 'block';
      }
      showToast(err.message || 'Could not place order.', 'error');
      resetPlaceOrderButton(paymentMethod);
    }
  }
});
