/**
 * MEN'S CHOICE — Premium Account Dashboard Controller
 * Handles user profile, order history, saved addresses, wishlist, and security.
 */

import { createNavbar } from '../components/navbar.js';
import { createFooter } from '../components/footer.js';
import { getCurrentUser, isAuthenticated, updateProfile, changePassword, logoutUser, checkAuthStatus } from '../services/auth-service.js';
import { getWishlist, removeFromWishlist } from '../services/wishlist-service.js';
import { getCustomerOrders, getSavedAddresses, createAddress, updateAddress, deleteAddress, cancelOrder, downloadOrderInvoice } from '../services/order-service.js';
import { addToCart } from '../services/cart-service.js';
import { fetchProductByIdOrSlug } from '../services/product-service.js';
import { renderOrderTrackingTimeline } from '../components/order-timeline.js';
import { openCancelOrderModal } from '../components/cancel-order-modal.js';
import { showToast } from '../components/toast.js';

document.addEventListener('DOMContentLoaded', async () => {
  // Mount Global Navbar and Footer
  const navbarRoot = document.getElementById('navbar-root');
  if (navbarRoot) navbarRoot.replaceWith(createNavbar());

  const footerRoot = document.getElementById('footer-root');
  if (footerRoot) footerRoot.replaceWith(createFooter());

  // Await verified backend session status before checking auth
  await checkAuthStatus();

  // Protect Account Route: Redirect unauthenticated customers
  if (!isAuthenticated()) {
    showToast('Please sign in to access your account.', 'info');
    const returnUrl = encodeURIComponent(window.location.pathname + window.location.search + window.location.hash);
    window.location.href = `/login.html?redirect=${returnUrl}`;
    return;
  }

  const currentUser = getCurrentUser();

  // Header Elements
  const avatarEl = document.getElementById('account-avatar');
  const userNameEl = document.getElementById('account-user-name');
  const userEmailEl = document.getElementById('account-user-email');
  const roleBadgeEl = document.getElementById('account-role-badge');
  const headerAdminBtnWrap = document.getElementById('header-admin-btn-wrap');
  const sidebarAdminLinkWrap = document.getElementById('sidebar-admin-link-wrap');

  // Profile Form Elements
  const profNameInput = document.getElementById('prof-name');
  const profEmailInput = document.getElementById('prof-email');
  const profPhoneInput = document.getElementById('prof-phone');
  const profCategoryInput = document.getElementById('prof-category');

  // Badge Count Elements
  const ordersBadgeCount = document.getElementById('orders-badge-count');
  const addressesBadgeCount = document.getElementById('addresses-badge-count');
  const wishlistBadgeCount = document.getElementById('wishlist-badge-count');

  /**
   * Populate User Information & Admin Shortcut (Authorized Staff Only)
   */
  function renderUserData(user) {
    if (!user) return;

    // Initials avatar
    const nameStr = user.name || user.username || 'MC';
    const initials = nameStr
      .split(' ')
      .filter(Boolean)
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'MC';

    if (avatarEl) avatarEl.textContent = initials;
    if (userNameEl) userNameEl.textContent = user.name || 'Valued Customer';
    if (userEmailEl) userEmailEl.textContent = user.email || '';

    if (profNameInput) profNameInput.value = user.name || '';
    if (profEmailInput) profEmailInput.value = user.email || '';
    if (profPhoneInput) profPhoneInput.value = user.phone || '';
    if (profCategoryInput && user.category) profCategoryInput.value = user.category;

    // STRICT ADMIN VISIBILITY CHECK:
    // Only users genuinely authorized as staff/superuser on the server receive the admin options.
    const isStaff = Boolean(user.is_staff || user.is_superuser);

    if (isStaff) {
      if (roleBadgeEl) {
        roleBadgeEl.textContent = 'STAFF ADMIN';
        roleBadgeEl.style.background = '#FFFFFF';
        roleBadgeEl.style.color = '#000000';
      }

      if (headerAdminBtnWrap) {
        headerAdminBtnWrap.innerHTML = `
          <a href="/admin-dashboard.html" class="mc-btn" id="account-header-admin-btn" style="background-color: #FFFFFF; color: #000000; font-weight: 600; font-size: 0.8125rem; text-decoration: none; display: inline-flex; align-items: center; gap: 0.5rem; border: none; padding: 0.5rem 1rem; border-radius: var(--radius-xs);">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="7" height="9" x="3" y="3" rx="1.5"/><rect width="7" height="5" x="14" y="3" rx="1.5"/><rect width="7" height="9" x="14" y="12" rx="1.5"/><rect width="7" height="5" x="3" y="16" rx="1.5"/></svg>
            <span>Admin Dashboard</span>
          </a>
        `;
      }

      if (sidebarAdminLinkWrap) {
        sidebarAdminLinkWrap.innerHTML = `
          <a href="/admin-dashboard.html" id="account-sidebar-admin-link" class="mc-account-tab-btn" style="color: #000000; font-weight: 600; text-decoration: none; border-left: 3px solid #000000; background: var(--color-bg-soft);">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="7" height="9" x="3" y="3" rx="1.5"/><rect width="7" height="5" x="14" y="3" rx="1.5"/><rect width="7" height="9" x="14" y="12" rx="1.5"/><rect width="7" height="5" x="3" y="16" rx="1.5"/></svg>
            <span>Admin Dashboard</span>
            <span class="mc-badge mc-badge-new" style="margin-left: auto; font-size: 0.65rem;">STAFF</span>
          </a>
        `;
      }
    } else {
      // Regular customer: completely hide Admin Dashboard and display customer badge
      if (roleBadgeEl) {
        roleBadgeEl.textContent = 'MEMBER';
        roleBadgeEl.style.background = 'rgba(255,255,255,0.15)';
        roleBadgeEl.style.color = '#FFFFFF';
      }
      if (headerAdminBtnWrap) headerAdminBtnWrap.innerHTML = '';
      if (sidebarAdminLinkWrap) sidebarAdminLinkWrap.innerHTML = '';
    }
  }

  renderUserData(currentUser);

  // Tab Navigation Handling
  const tabBtns = document.querySelectorAll('.mc-account-tab-btn[data-tab]');
  const tabPanels = document.querySelectorAll('.mc-tab-panel');

  function switchTab(tabId) {
    tabBtns.forEach(btn => {
      if (btn.getAttribute('data-tab') === tabId) {
        btn.classList.add('is-active');
      } else {
        btn.classList.remove('is-active');
      }
    });

    tabPanels.forEach(panel => {
      if (panel.id === `tab-panel-${tabId}`) {
        panel.classList.add('is-active');
      } else {
        panel.classList.remove('is-active');
      }
    });

    // Keep tab switching out of the URL hash

    // Render active tab content
    if (tabId === 'orders') renderOrderHistory();
    if (tabId === 'addresses') renderAddressesList();
    if (tabId === 'wishlist') renderWishlistSummary();
  }

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabId = btn.getAttribute('data-tab');
      if (tabId) switchTab(tabId);
    });
  });

  // Check URL query parameter (?tab=orders) and hash (#orders) for initial tab selection
  const searchParams = new URLSearchParams(window.location.search);
  const tabParam = searchParams.get('tab');
  const hashParam = window.location.hash.replace('#', '');
  const targetTab = tabParam || hashParam || 'profile';

  if (['profile', 'orders', 'addresses', 'wishlist', 'security'].includes(targetTab)) {
    switchTab(targetTab);
  }

  // Preload badge counts on initialization
  refreshSidebarCounts();

  async function refreshSidebarCounts() {
    try {
      const ordersRes = await getCustomerOrders();
      if (ordersBadgeCount && ordersRes.orders) {
        ordersBadgeCount.textContent = ordersRes.orders.length;
      }
    } catch (e) { }

    try {
      const addrs = await getSavedAddresses();
      if (addressesBadgeCount && Array.isArray(addrs)) {
        addressesBadgeCount.textContent = addrs.length;
      }
    } catch (e) { }

    try {
      const wishlistItems = getWishlist();
      if (wishlistBadgeCount) {
        wishlistBadgeCount.textContent = wishlistItems.length;
      }
    } catch (e) { }
  }

  // Profile Form Submit
  const profileForm = document.getElementById('profile-form');
  const profSaveBtn = document.getElementById('prof-save-btn');

  profileForm?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = profNameInput.value.trim();
    const email = profEmailInput.value.trim();
    const phone = profPhoneInput.value.trim();
    const category = profCategoryInput.value;

    if (!name || !email || !phone) {
      showToast('Please fill in all required profile fields.', 'error');
      return;
    }

    profSaveBtn.disabled = true;
    profSaveBtn.innerHTML = `<span class="mc-spinner"></span> Saving...`;

    try {
      const response = await updateProfile({ name, email, phone, category });
      if (response.success) {
        renderUserData(response.user);
        showToast('Profile details updated successfully!', 'success');
      } else {
        showToast(response.message || 'Failed to update profile.', 'error');
      }
    } catch (err) {
      showToast(err.message || 'Error updating profile.', 'error');
    } finally {
      profSaveBtn.disabled = false;
      profSaveBtn.innerHTML = `Save Changes`;
    }
  });

  // Render Real Orders History
  async function renderOrderHistory() {
    const container = document.getElementById('orders-list-container');
    if (!container) return;

    container.innerHTML = `<div style="text-align: center; color: var(--color-text-secondary); padding: 2rem;">Loading your orders...</div>`;

    const result = await getCustomerOrders();
    if (result.unauthorized) {
      showToast('Your session has expired. Please sign in to view your orders.', 'error');
      const returnUrl = encodeURIComponent('/account.html?tab=orders');
      window.location.href = `/login.html?redirect=${returnUrl}`;
      return;
    }

    const orders = result.orders || [];
    if (ordersBadgeCount) ordersBadgeCount.textContent = orders.length;

    if (orders.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: var(--space-8) var(--space-4);">
          <div style="font-size: 2.5rem; margin-bottom: 0.5rem; color: var(--color-text-muted);">📦</div>
          <h3 style="font-size: 1.15rem; font-weight: 600; margin-bottom: 0.35rem;">No Orders Placed Yet</h3>
          <p style="color: var(--color-text-secondary); font-size: 0.875rem; margin-bottom: var(--space-4);">Your order history will appear here once you make your first purchase.</p>
          <a href="/shop.html" class="mc-btn mc-btn-primary mc-btn-sm">Start Shopping</a>
        </div>
      `;
      return;
    }

    container.innerHTML = orders.map(order => {
      const formattedDate = order.created_at_formatted || new Date(order.created_at).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });

      // Subtle accessible status badge styling
      let statusBadgeClass = 'mc-badge-new';
      if (order.status === 'CANCELLED') statusBadgeClass = 'mc-badge-sale';
      else if (order.status === 'DELIVERED') statusBadgeClass = 'mc-badge-new';

      // Delivery estimate highlight (only if available)
      const hasDeliveryEstimate = Boolean(order.expected_delivery_range || order.delivery_estimate_text);

      return `
        <div class="mc-order-card">
          <!-- Order Card Header -->
          <div class="mc-order-header">
            <div>
              <div class="mc-order-number">Order #${order.order_number}</div>
              <div class="mc-order-date">Placed on ${formattedDate}</div>
            </div>
            <div style="display: flex; gap: 0.5rem; align-items: center;">
              <span class="mc-badge ${statusBadgeClass}">${order.status}</span>
            </div>
          </div>

          <!-- Expected Delivery Date Banner (Shown when available) -->
          ${hasDeliveryEstimate ? `
            <div class="mc-order-delivery-banner">
              <div class="mc-order-delivery-headline">
                <span>🚚</span>
                <span>Expected Delivery: <strong>${order.expected_delivery_range || '3–5 Business Days'}</strong></span>
              </div>
              <div class="mc-order-delivery-details">
                ${order.delivery_estimate_text ? order.delivery_estimate_text + ' • ' : ''}Time Window: ${order.delivery_time_window || '10:00 AM – 7:00 PM'}
              </div>
            </div>
          ` : ''}

          <!-- Order Tracking Pipeline -->
          ${renderOrderTrackingTimeline(order)}

          <!-- Ordered Products List with Compact Sized Thumbnails (60x72px) -->
          <div class="mc-order-items-list">
            ${order.items.map(item => `
              <div class="mc-order-item-row">
                <div class="mc-order-item-thumb">
                  <img src="${item.product_image || '/src/assets/products/jeans-1.jpg'}" alt="${item.product_name}" loading="lazy" />
                </div>
                <div class="mc-order-item-info">
                  <div class="mc-order-item-title">${item.product_name}</div>
                  <div class="mc-order-item-meta">
                    Size: <strong>${item.size}</strong> | Color: <strong>${item.color || 'Standard'}</strong> | Qty: <strong>${item.quantity}</strong>
                  </div>
                </div>
                <div class="mc-order-item-price-col">
                  <div class="mc-order-item-unit-price">₹${parseFloat(item.unit_price).toLocaleString('en-IN')}</div>
                  <button type="button" class="mc-btn mc-btn-secondary mc-btn-sm buy-again-item-btn" 
                    data-product-slug="${item.product_slug || ''}"
                    data-product-id="${item.product || item.product_id || ''}" 
                    data-product-name="${item.product_name}"
                    data-product-price="${item.unit_price}"
                    data-product-image="${item.product_image || ''}"
                    data-size="${item.size}" 
                    data-color="${item.color || 'Standard'}" 
                    style="font-size: 0.725rem; padding: 0.25rem 0.6rem; margin-top: 0.35rem;">
                    Buy Again
                  </button>
                </div>
              </div>
            `).join('')}
          </div>

          <!-- Order Card Footer -->
          <div class="mc-order-footer">
            <div class="mc-order-total-block">
              Total: <span class="mc-order-total-amount">₹${parseFloat(order.total_amount).toLocaleString('en-IN')}</span>
              <span class="mc-order-payment-info">(${order.payment_method} · ${order.payment_status})</span>
            </div>
            <div class="mc-order-actions">
              <button type="button" class="mc-btn mc-btn-primary mc-btn-sm download-invoice-pdf-btn" data-ordernumber="${order.order_number}">
                Download Bill (PDF)
              </button>
              <a href="/order-confirmation.html?order_number=${order.order_number}" class="mc-btn mc-btn-secondary mc-btn-sm">
                View Receipt
              </a>
              ${order.is_cancellable ? `
                <button type="button" class="mc-btn mc-btn-secondary mc-btn-sm cancel-order-btn" data-ordernumber="${order.order_number}" style="color: #DC2626; border-color: #FECACA;">
                  Cancel Order
                </button>
              ` : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');

    // Attach Buy Again listeners
    container.querySelectorAll('.buy-again-item-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const productSlug = btn.getAttribute('data-product-slug');
        const productId = btn.getAttribute('data-product-id');
        const productIdentifier = productSlug || productId;
        const productName = btn.getAttribute('data-product-name');
        const size = btn.getAttribute('data-size');
        const color = btn.getAttribute('data-color');

        if (!productIdentifier) {
          showToast('Product cannot be re-ordered at this moment.', 'error');
          return;
        }

        const resolvedProd = await fetchProductByIdOrSlug(productIdentifier);
        const added = addToCart(resolvedProd || productIdentifier, size, color, 1);
        if (!added) {
          showToast('Product is no longer available to add to bag.', 'error');
          return;
        }
        showToast(`Added ${productName} (${size}) to your bag!`, 'success');
      });
    });

    // Attach Download Bill (PDF) listeners
    container.querySelectorAll('.download-invoice-pdf-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const num = btn.getAttribute('data-ordernumber');
        const origText = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Generating PDF...';
        const dlRes = await downloadOrderInvoice(num);
        if (!dlRes.success) {
          showToast(dlRes.message || 'Could not download PDF bill.', 'error');
        } else {
          showToast(`Invoice PDF downloaded for Order #${num}.`, 'success');
        }
        btn.disabled = false;
        btn.textContent = origText;
      });
    });

    // Attach Cancel Order listeners
    container.querySelectorAll('.cancel-order-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const num = e.currentTarget.getAttribute('data-ordernumber');
        const order = orders.find(o => o.order_number === num);
        if (!order) return;

        openCancelOrderModal(order, () => {
          renderOrderHistory();
        });
      });
    });
  }

  // Render Saved Addresses
  let cachedAddresses = [];

  async function renderAddressesList() {
    const container = document.getElementById('addresses-list-container');
    if (!container) return;

    container.innerHTML = `<div style="grid-column: 1 / -1; text-align: center; padding: 2rem; color: var(--color-text-secondary);">Loading saved addresses...</div>`;

    const addresses = await getSavedAddresses();
    cachedAddresses = addresses || [];

    if (addressesBadgeCount) addressesBadgeCount.textContent = cachedAddresses.length;

    if (cachedAddresses.length === 0) {
      container.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: var(--space-8) var(--space-4);">
          <div style="font-size: 2.5rem; margin-bottom: 0.5rem; color: var(--color-text-muted);">📍</div>
          <h3 style="font-size: 1.15rem; font-weight: 600; margin-bottom: 0.35rem;">No Saved Addresses</h3>
          <p style="color: var(--color-text-secondary); font-size: 0.875rem; margin-bottom: var(--space-4);">Save delivery addresses for faster checkout during purchases.</p>
          <button type="button" class="mc-btn mc-btn-primary mc-btn-sm" id="empty-add-address-btn">
            + Add Your First Address
          </button>
        </div>
      `;
      document.getElementById('empty-add-address-btn')?.addEventListener('click', () => openAddressModal());
      return;
    }

    container.innerHTML = cachedAddresses.map(addr => `
      <div class="mc-address-card ${addr.is_default ? 'is-default' : ''}" data-addr-id="${addr.id}">
        <div class="mc-address-header">
          <div style="display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
            <span class="mc-address-type-tag">${addr.address_type === 'OFFICE' ? 'WORK' : addr.address_type}</span>
            <strong style="font-size: 0.95rem;">${addr.full_name}</strong>
          </div>
          ${addr.is_default ? '<span class="mc-badge mc-badge-new" style="font-size: 0.65rem;">DEFAULT</span>' : ''}
        </div>
        
        <div class="mc-address-text">
          ${addr.address_line1}${addr.landmark ? `, <em>${addr.landmark}</em>` : ''}<br />
          ${addr.city}, ${addr.state} — <strong>${addr.pincode}</strong>
        </div>
        
        <div class="mc-address-phone">
          <span>Phone:</span> <strong>${addr.phone}</strong>
        </div>

        <div class="mc-address-actions">
          <button type="button" class="mc-btn mc-btn-secondary mc-btn-sm edit-addr-btn" data-id="${addr.id}">
            Edit
          </button>
          ${!addr.is_default ? `
            <button type="button" class="mc-btn mc-btn-secondary mc-btn-sm set-default-addr-btn" data-id="${addr.id}">
              Set Default
            </button>
          ` : ''}
          <button type="button" class="mc-btn mc-btn-secondary mc-btn-sm delete-addr-btn" data-id="${addr.id}" style="color: #DC2626; border-color: #FECACA;">
            Delete
          </button>
        </div>
      </div>
    `).join('');

    // Attach Edit Listeners
    container.querySelectorAll('.edit-addr-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = parseInt(btn.getAttribute('data-id'), 10);
        const addr = cachedAddresses.find(a => a.id === id);
        if (addr) openAddressModal(addr);
      });
    });

    // Attach Set Default Listeners
    container.querySelectorAll('.set-default-addr-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = parseInt(btn.getAttribute('data-id'), 10);
        btn.disabled = true;
        btn.textContent = 'Updating...';
        const res = await updateAddress(id, { is_default: true });
        if (res.success) {
          showToast('Default address updated.', 'success');
          renderAddressesList();
        } else {
          showToast(res.message || 'Failed to set default address.', 'error');
          btn.disabled = false;
          btn.textContent = 'Set Default';
        }
      });
    });

    // Attach Delete Listeners
    container.querySelectorAll('.delete-addr-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = parseInt(btn.getAttribute('data-id'), 10);
        if (!confirm('Are you sure you want to delete this address?')) return;
        btn.disabled = true;
        btn.textContent = 'Deleting...';
        const res = await deleteAddress(id);
        if (res.success) {
          showToast('Address deleted successfully.', 'info');
          renderAddressesList();
        } else {
          showToast('Failed to delete address.', 'error');
          btn.disabled = false;
          btn.textContent = 'Delete';
        }
      });
    });
  }

  // Address Modal Logic
  const addressModal = document.getElementById('address-modal');
  const addressForm = document.getElementById('address-form');
  const closeAddrModalBtn = document.getElementById('close-addr-modal-btn');
  const cancelAddrModalBtn = document.getElementById('cancel-addr-modal-btn');
  const addAddressBtn = document.getElementById('add-address-btn');

  const addrIdInput = document.getElementById('addr-id');
  const addrFullnameInput = document.getElementById('addr-fullname');
  const addrPhoneInput = document.getElementById('addr-phone');
  const addrLine1Input = document.getElementById('addr-line1');
  const addrLandmarkInput = document.getElementById('addr-landmark');
  const addrPincodeInput = document.getElementById('addr-pincode');
  const addrCityInput = document.getElementById('addr-city');
  const addrStateInput = document.getElementById('addr-state');
  const addrDefaultCheckbox = document.getElementById('addr-is-default');
  const modalAddrTitle = document.getElementById('modal-addr-title');
  const saveAddrBtn = document.getElementById('save-addr-modal-btn');

  function openAddressModal(addr = null) {
    if (!addressModal) return;

    // Reset error messages
    document.querySelectorAll('#address-modal .mc-field-error').forEach(el => el.textContent = '');

    if (addr) {
      modalAddrTitle.textContent = 'Edit Delivery Address';
      saveAddrBtn.textContent = 'Update Address';
      addrIdInput.value = addr.id;
      addrFullnameInput.value = addr.full_name || '';
      addrPhoneInput.value = addr.phone || '';
      addrLine1Input.value = addr.address_line1 || '';
      addrLandmarkInput.value = addr.landmark || '';
      addrPincodeInput.value = addr.pincode || '';
      addrCityInput.value = addr.city || '';
      addrStateInput.value = addr.state || '';
      addrDefaultCheckbox.checked = Boolean(addr.is_default);

      const typeRadio = document.querySelector(`input[name="addr-type"][value="${addr.address_type}"]`);
      if (typeRadio) typeRadio.checked = true;
    } else {
      modalAddrTitle.textContent = 'Add Delivery Address';
      saveAddrBtn.textContent = 'Save Address';
      addrIdInput.value = '';
      addressForm.reset();
      addrFullnameInput.value = currentUser?.name || '';
      addrPhoneInput.value = currentUser?.phone || '';
      const homeRadio = document.querySelector('input[name="addr-type"][value="HOME"]');
      if (homeRadio) homeRadio.checked = true;
    }

    addressModal.style.display = 'flex';
  }

  function closeAddressModal() {
    if (addressModal) addressModal.style.display = 'none';
  }

  addAddressBtn?.addEventListener('click', () => openAddressModal());
  closeAddrModalBtn?.addEventListener('click', closeAddressModal);
  cancelAddrModalBtn?.addEventListener('click', closeAddressModal);

  // Close modal when clicking outside overlay
  addressModal?.addEventListener('click', (e) => {
    if (e.target === addressModal) closeAddressModal();
  });

  // Handle Address Form Submission
  addressForm?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const fullName = addrFullnameInput.value.trim();
    const phone = addrPhoneInput.value.trim();
    const line1 = addrLine1Input.value.trim();
    const landmark = addrLandmarkInput.value.trim();
    const pincode = addrPincodeInput.value.trim();
    const city = addrCityInput.value.trim();
    const state = addrStateInput.value.trim();
    const selectedTypeEl = document.querySelector('input[name="addr-type"]:checked');
    const addressType = selectedTypeEl ? selectedTypeEl.value : 'HOME';
    const isDefault = addrDefaultCheckbox.checked;

    let hasError = false;

    if (!fullName) {
      document.getElementById('addr-fullname-error').textContent = 'Please enter recipient name.';
      hasError = true;
    } else {
      document.getElementById('addr-fullname-error').textContent = '';
    }

    if (!phone || !/^[6-9]\d{9}$/.test(phone.replace(/[\s+-]/g, ''))) {
      document.getElementById('addr-phone-error').textContent = 'Please enter a valid 10-digit mobile number.';
      hasError = true;
    } else {
      document.getElementById('addr-phone-error').textContent = '';
    }

    if (!line1) {
      document.getElementById('addr-line1-error').textContent = 'Please enter street address / flat details.';
      hasError = true;
    } else {
      document.getElementById('addr-line1-error').textContent = '';
    }

    if (!pincode || !/^\d{6}$/.test(pincode)) {
      document.getElementById('addr-pincode-error').textContent = 'Please enter a valid 6-digit PIN code.';
      hasError = true;
    } else {
      document.getElementById('addr-pincode-error').textContent = '';
    }

    if (!city) {
      document.getElementById('addr-city-error').textContent = 'Please enter city.';
      hasError = true;
    } else {
      document.getElementById('addr-city-error').textContent = '';
    }

    if (!state) {
      document.getElementById('addr-state-error').textContent = 'Please enter state.';
      hasError = true;
    } else {
      document.getElementById('addr-state-error').textContent = '';
    }

    if (hasError) return;

    saveAddrBtn.disabled = true;
    saveAddrBtn.innerHTML = `<span class="mc-spinner"></span> Saving...`;

    const payload = {
      full_name: fullName,
      phone,
      address_line1: line1,
      landmark,
      city,
      state,
      pincode,
      address_type: addressType,
      is_default: isDefault,
    };

    try {
      const editId = addrIdInput.value;
      let res;
      if (editId) {
        res = await updateAddress(editId, payload);
      } else {
        res = await createAddress(payload);
      }

      if (res.success) {
        showToast(editId ? 'Address updated successfully!' : 'Address added successfully!', 'success');
        closeAddressModal();
        renderAddressesList();
      } else {
        showToast(res.message || 'Failed to save address.', 'error');
      }
    } catch (err) {
      showToast('Error saving address: ' + err.message, 'error');
    } finally {
      saveAddrBtn.disabled = false;
      saveAddrBtn.textContent = addrIdInput.value ? 'Update Address' : 'Save Address';
    }
  });

  // Render Wishlist Summary in Account Tab
  function renderWishlistSummary() {
    const container = document.getElementById('account-wishlist-container');
    if (!container) return;

    const wishlistItems = getWishlist();
    if (wishlistBadgeCount) wishlistBadgeCount.textContent = wishlistItems.length;

    if (wishlistItems.length === 0) {
      container.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: var(--space-8) var(--space-4);">
          <div style="font-size: 2.5rem; margin-bottom: 0.5rem; color: var(--color-text-muted);">♡</div>
          <h3 style="font-size: 1.15rem; font-weight: 600; margin-bottom: 0.35rem;">Your Wishlist is Empty</h3>
          <p style="color: var(--color-text-secondary); font-size: 0.875rem; margin-bottom: var(--space-4);">Explore our collection and click the heart icon to save favorite items.</p>
          <a href="/shop.html" class="mc-btn mc-btn-primary mc-btn-sm">Explore Collection</a>
        </div>
      `;
      return;
    }

    container.innerHTML = wishlistItems.map(item => {
      const itemPrice = item.currentPrice !== undefined ? item.currentPrice : (item.price || 0);
      const itemImage = item.images?.front || item.image || (item.primary_image || '/src/assets/products/jeans-1.jpg');
      const itemSize = item.sizes?.[0] || '32';
      const itemColor = item.colors?.[0] || 'Standard';

      return `
        <div class="mc-wishlist-card">
          <div class="mc-wishlist-image-wrap">
            <img src="${itemImage}" alt="${item.name}" loading="lazy" />
          </div>
          <div class="mc-wishlist-card-content">
            <div class="mc-wishlist-card-title">${item.name}</div>
            <div class="mc-wishlist-card-price">₹${Math.round(itemPrice).toLocaleString('en-IN')}</div>
            <div class="mc-wishlist-actions" style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
              <a href="/product.html?slug=${encodeURIComponent(item.slug || item.id)}" class="mc-btn mc-btn-secondary mc-btn-sm" style="flex: 1; text-align: center; text-decoration: none; font-size: 0.75rem; padding: 0.35rem 0.5rem;">
                View
              </a>
              <button type="button" class="mc-btn mc-btn-primary mc-btn-sm add-wishlist-to-cart-btn" 
                data-id="${item.slug || item.id}" 
                data-name="${item.name}"
                data-size="${itemSize}"
                data-color="${itemColor}"
                style="flex: 1; font-size: 0.75rem; padding: 0.35rem 0.5rem;">
                Add to Bag
              </button>
              <button type="button" class="mc-btn mc-btn-secondary mc-btn-sm remove-wishlist-item-btn" data-id="${item.id}" title="Remove from wishlist" style="color: #DC2626; border-color: #FECACA; padding: 0.35rem 0.6rem;">
                &times;
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    // Attach Add to Bag Listeners
    container.querySelectorAll('.add-wishlist-to-cart-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const name = btn.getAttribute('data-name');
        const size = btn.getAttribute('data-size');
        const color = btn.getAttribute('data-color');
        addToCart(id, size, color, 1);
        showToast(`Added ${name} to your bag!`, 'success');
      });
    });

    // Attach Remove Listeners
    container.querySelectorAll('.remove-wishlist-item-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        removeFromWishlist(id);
        showToast('Removed item from your wishlist.', 'info');
        renderWishlistSummary();
      });
    });
  }

  // Change Password Form Handling
  const pwdForm = document.getElementById('password-change-form');
  const pwdCurrentInput = document.getElementById('pwd-current');
  const pwdNewInput = document.getElementById('pwd-new');
  const pwdConfirmInput = document.getElementById('pwd-confirm');
  const pwdSubmitBtn = document.getElementById('pwd-submit-btn');
  const pwdAlert = document.getElementById('pwd-change-alert');

  const pwdCurrentError = document.getElementById('pwd-current-error');
  const pwdNewError = document.getElementById('pwd-new-error');
  const pwdConfirmError = document.getElementById('pwd-confirm-error');

  // Clear errors on input
  [pwdCurrentInput, pwdNewInput, pwdConfirmInput].forEach(inp => {
    if (inp) {
      inp.addEventListener('input', () => {
        if (pwdAlert) pwdAlert.style.display = 'none';
        [pwdCurrentError, pwdNewError, pwdConfirmError].forEach(e => { if (e) e.textContent = ''; });
      });
    }
  });

  // Password Visibility Eye Toggle Buttons
  document.querySelectorAll('.pwd-toggle-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-target');
      const input = document.getElementById(targetId);
      if (!input) return;

      const isPassword = input.type === 'password';
      input.type = isPassword ? 'text' : 'password';

      btn.innerHTML = isPassword
        ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`
        : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
    });
  });

  pwdForm?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const currentPassword = pwdCurrentInput.value;
    const newPassword = pwdNewInput.value;
    const confirmPassword = pwdConfirmInput.value;

    let hasError = false;

    if (!currentPassword) {
      pwdCurrentError.textContent = 'Please enter your current password.';
      hasError = true;
    }

    if (!newPassword) {
      pwdNewError.textContent = 'Please enter a new password.';
      hasError = true;
    } else if (newPassword.length < 8) {
      pwdNewError.textContent = 'New password must be at least 8 characters long.';
      hasError = true;
    }

    if (!confirmPassword) {
      pwdConfirmError.textContent = 'Please confirm your new password.';
      hasError = true;
    } else if (newPassword !== confirmPassword) {
      pwdConfirmError.textContent = 'Passwords do not match.';
      hasError = true;
    }

    if (hasError) return;

    pwdSubmitBtn.disabled = true;
    pwdSubmitBtn.innerHTML = `<span class="mc-spinner"></span> Updating Password...`;
    if (pwdAlert) pwdAlert.style.display = 'none';

    try {
      const response = await changePassword({ currentPassword, newPassword });

      pwdAlert.className = response.success ? 'mc-auth-alert success' : 'mc-auth-alert error';
      pwdAlert.textContent = response.message;
      pwdAlert.style.display = 'block';

      if (response.success) {
        pwdForm.reset();
        showToast('Password changed successfully!', 'success');
      }
    } catch (err) {
      pwdAlert.className = 'mc-auth-alert error';
      pwdAlert.textContent = err.message || 'Failed to update password.';
      pwdAlert.style.display = 'block';
    } finally {
      pwdSubmitBtn.disabled = false;
      pwdSubmitBtn.innerHTML = `Update Password`;
    }
  });

  // Sign Out Handlers
  const headerLogoutBtn = document.getElementById('header-logout-btn');
  const sidebarLogoutBtn = document.getElementById('sidebar-logout-btn');

  const handleLogout = async () => {
    await logoutUser();
    showToast('Signed out successfully.', 'info');
    setTimeout(() => {
      window.location.href = '/login.html';
    }, 400);
  };

  if (headerLogoutBtn) headerLogoutBtn.addEventListener('click', handleLogout);
  if (sidebarLogoutBtn) sidebarLogoutBtn.addEventListener('click', handleLogout);
});
