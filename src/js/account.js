/**
 * MEN'S CHOICE — Account Dashboard Controller
 */

import { createNavbar } from './components/navbar.js';
import { createFooter } from './components/footer.js';
import { getCurrentUser, isAuthenticated, updateProfile, changePassword, logoutUser, checkAuthStatus } from './services/auth-service.js';
import { getWishlist } from './services/wishlist-service.js';
import { getCustomerOrders, getSavedAddresses, cancelOrder, deleteAddress } from './services/order-service.js';
import { showToast } from './components/toast.js';

document.addEventListener('DOMContentLoaded', async () => {
  // Mount Header and Footer
  const navbarRoot = document.getElementById('navbar-root');
  if (navbarRoot) navbarRoot.replaceWith(createNavbar());

  const footerRoot = document.getElementById('footer-root');
  if (footerRoot) footerRoot.replaceWith(createFooter());

  // Await verified session status before checking auth
  await checkAuthStatus();

  // Protect Account Route
  if (!isAuthenticated()) {
    showToast('Please sign in to access your account.', 'error');
    const returnUrl = encodeURIComponent(window.location.pathname + window.location.search + window.location.hash);
    window.location.href = `/login.html?redirect=${returnUrl}`;
    return;
  }

  const currentUser = getCurrentUser();

  // Elements
  const avatarEl = document.getElementById('account-avatar');
  const userNameEl = document.getElementById('account-user-name');
  const userEmailEl = document.getElementById('account-user-email');

  const profNameInput = document.getElementById('prof-name');
  const profEmailInput = document.getElementById('prof-email');
  const profPhoneInput = document.getElementById('prof-phone');
  const profCategoryInput = document.getElementById('prof-category');

  // Populate User Information
  function renderUserData(user) {
    if (!user) return;

    // Initials avatar
    const initials = user.name
      ? user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
      : 'MC';
    
    if (avatarEl) avatarEl.textContent = initials;
    if (userNameEl) userNameEl.textContent = user.name || 'Valued Customer';
    if (userEmailEl) userEmailEl.textContent = user.email || 'customer@example.com';

    if (profNameInput) profNameInput.value = user.name || '';
    if (profEmailInput) profEmailInput.value = user.email || '';
    if (profPhoneInput) profPhoneInput.value = user.phone || '';
    if (profCategoryInput && user.category) profCategoryInput.value = user.category;

    // Staff admin shortcuts in Account page
    if (user.is_staff || user.is_superuser) {
      const headerLogoutBtn = document.getElementById('header-logout-btn');
      if (headerLogoutBtn && !document.getElementById('account-header-admin-btn')) {
        const adminBtn = document.createElement('a');
        adminBtn.href = '/admin-dashboard.html';
        adminBtn.id = 'account-header-admin-btn';
        adminBtn.className = 'mc-btn mc-btn-primary';
        adminBtn.style.backgroundColor = '#000000';
        adminBtn.style.color = '#FFFFFF';
        adminBtn.style.gap = '0.5rem';
        adminBtn.innerHTML = `
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="7" height="9" x="3" y="3" rx="1.5"/><rect width="7" height="5" x="14" y="3" rx="1.5"/><rect width="7" height="9" x="14" y="12" rx="1.5"/><rect width="7" height="5" x="3" y="16" rx="1.5"/></svg>
          <span>Admin Dashboard</span>
        `;
        headerLogoutBtn.parentElement.insertBefore(adminBtn, headerLogoutBtn);
      }

      const sidebarLogoutBtn = document.getElementById('sidebar-logout-btn');
      if (sidebarLogoutBtn && !document.getElementById('account-sidebar-admin-link')) {
        const adminTab = document.createElement('a');
        adminTab.href = '/admin-dashboard.html';
        adminTab.id = 'account-sidebar-admin-link';
        adminTab.className = 'mc-account-tab-btn';
        adminTab.style.fontWeight = '600';
        adminTab.style.color = '#000000';
        adminTab.style.textDecoration = 'none';
        adminTab.innerHTML = `
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="7" height="9" x="3" y="3" rx="1.5"/><rect width="7" height="5" x="14" y="3" rx="1.5"/><rect width="7" height="9" x="14" y="12" rx="1.5"/><rect width="7" height="5" x="3" y="16" rx="1.5"/></svg>
          <span>Admin Dashboard</span>
          <span class="mc-badge mc-badge-new" style="margin-left: auto; font-size: 0.65rem;">STAFF</span>
        `;
        sidebarLogoutBtn.parentElement.insertBefore(adminTab, sidebarLogoutBtn);
      }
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

    // Update URL hash without scroll jumping
    window.history.replaceState(null, '', `#${tabId}`);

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
    const badgeCount = document.getElementById('orders-badge-count');
    if (!container) return;

    container.innerHTML = `<div style="text-align: center; color: var(--color-text-secondary); padding: 1.5rem;">Loading orders...</div>`;

    const result = await getCustomerOrders();
    if (result.unauthorized) {
      showToast('Your session has expired. Please sign in to view your orders.', 'error');
      const returnUrl = encodeURIComponent('/account.html?tab=orders');
      window.location.href = `/login.html?redirect=${returnUrl}`;
      return;
    }

    const orders = result.orders || [];
    if (badgeCount) badgeCount.textContent = orders.length;

    if (orders.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: var(--space-8) var(--space-4);">
          <div style="font-size: 2rem; margin-bottom: 0.5rem; color: var(--color-text-muted);">📦</div>
          <h3 style="font-size: 1.1rem; font-weight: 600; margin-bottom: 0.25rem;">No Orders Placed Yet</h3>
          <p style="color: var(--color-text-secondary); font-size: 0.875rem; margin-bottom: var(--space-4);">Your order history will appear here once you make your first purchase.</p>
          <a href="/shop.html" class="mc-btn mc-btn-primary mc-btn-sm">Start Shopping</a>
        </div>
      `;
      return;
    }

    container.innerHTML = orders.map(order => `
      <div class="mc-order-card" style="border: 1px solid var(--color-border); border-radius: var(--radius-sm); padding: var(--space-4); margin-bottom: var(--space-4); background: var(--color-bg);">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.75rem; border-bottom: 1px solid var(--color-bg-soft); padding-bottom: 0.5rem;">
          <div>
            <div style="font-weight: 700; font-family: monospace; font-size: 0.95rem;">Order #${order.order_number}</div>
            <div style="font-size: 0.8125rem; color: var(--color-text-secondary);">Placed: ${order.created_at_formatted || new Date(order.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
          </div>
          <div style="display: flex; gap: 0.4rem; align-items: center;">
            <span class="mc-badge ${order.status === 'CANCELLED' ? 'mc-badge-sale' : 'mc-badge-new'}">${order.status}</span>
          </div>
        </div>

        <!-- Expected Delivery Highlight -->
        <div style="margin-bottom: 0.75rem; padding: 0.6rem 0.75rem; background: var(--color-bg-soft); border-radius: var(--radius-xs); border-left: 3px solid var(--color-primary); font-size: 0.8125rem;">
          <div style="font-weight: 600; color: var(--color-text-primary); display: flex; align-items: center; gap: 0.4rem;">
            <span>🚚</span>
            <span>Estimated Delivery: <strong>${order.expected_delivery_range || '3–5 Business Days'}</strong></span>
          </div>
          <div style="color: var(--color-text-secondary); font-size: 0.75rem; margin-top: 0.2rem;">
            ${order.delivery_estimate_text ? order.delivery_estimate_text + ' • ' : ''}Time Window: ${order.delivery_time_window || '10:00 AM – 7:00 PM'}
          </div>
        </div>

        <div style="display: flex; flex-direction: column; gap: 0.5rem; margin-bottom: 0.75rem;">
          ${order.items.map(item => `
            <div style="display: flex; align-items: center; gap: 0.75rem;">
              <div style="width: 44px; height: 52px; border-radius: var(--radius-xs); overflow: hidden; background: var(--color-bg-soft); flex-shrink: 0;">
                <img src="${item.product_image || '/src/assets/products/jeans-1.jpg'}" alt="${item.product_name}" style="width: 100%; height: 100%; object-fit: cover;" />
              </div>
              <div style="flex: 1;">
                <div style="font-size: 0.8125rem; font-weight: 600;">${item.product_name}</div>
                <div style="font-size: 0.75rem; color: var(--color-text-secondary);">Size: ${item.size} | Color: ${item.color || 'Standard'} | Qty: ${item.quantity} | ₹${parseFloat(item.unit_price).toLocaleString('en-IN')} each</div>
              </div>
            </div>
          `).join('')}
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--color-border); padding-top: 0.5rem; flex-wrap: wrap; gap: 0.5rem;">
          <div style="font-size: 0.875rem; color: var(--color-text-secondary);">
            Total: <strong style="color: var(--color-primary); font-weight: 700;">₹${parseFloat(order.total_amount).toLocaleString('en-IN')}</strong> (${order.payment_method} - ${order.payment_status})
          </div>
          <div style="display: flex; gap: 0.5rem;">
            <a href="/order-confirmation.html?order_number=${order.order_number}" class="mc-btn mc-btn-secondary mc-btn-sm">View Receipt</a>
            ${order.is_cancellable ? `<button type="button" class="mc-btn mc-btn-secondary mc-btn-sm cancel-order-btn" data-ordernumber="${order.order_number}" style="color: #DC2626; border-color: #FECACA;">Cancel Order</button>` : ''}
          </div>
        </div>
      </div>
    `).join('');

    // Attach cancel listeners
    container.querySelectorAll('.cancel-order-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const num = e.target.getAttribute('data-ordernumber');
        if (!confirm(`Are you sure you want to cancel Order #${num}?`)) return;

        btn.disabled = true;
        btn.textContent = 'Cancelling...';

        const res = await cancelOrder(num);
        if (res.success) {
          showToast(`Order #${num} has been cancelled.`, 'info');
          renderOrderHistory();
        } else {
          showToast(res.message || 'Failed to cancel order.', 'error');
          btn.disabled = false;
          btn.textContent = 'Cancel Order';
        }
      });
    });
  }

  // Render Saved Addresses
  async function renderAddressesList() {
    const container = document.querySelector('.mc-address-grid');
    if (!container) return;

    const addresses = await getSavedAddresses();

    if (addresses.length === 0) {
      container.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: var(--space-6); color: var(--color-text-secondary);">
          No saved addresses found. Add a new address during checkout or from your profile.
        </div>
      `;
      return;
    }

    container.innerHTML = addresses.map(addr => `
      <div class="mc-address-card ${addr.is_default ? 'is-default' : ''}">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.5rem;">
          <div class="mc-address-type">${addr.full_name} (${addr.address_type})</div>
          ${addr.is_default ? '<span class="mc-badge mc-badge-sale">DEFAULT</span>' : ''}
        </div>
        <div class="mc-address-text">
          ${addr.address_line1}${addr.landmark ? ', ' + addr.landmark : ''}<br />
          ${addr.city}, ${addr.state} - ${addr.pincode}
        </div>
        <div class="mc-address-phone">Phone: ${addr.phone}</div>
        <div style="margin-top: var(--space-4); display: flex; gap: 0.5rem;">
          <button type="button" class="mc-btn mc-btn-secondary mc-btn-sm delete-addr-btn" data-id="${addr.id}" style="padding: 0.25rem 0.6rem; font-size: 0.75rem; color: #DC2626;">Delete</button>
        </div>
      </div>
    `).join('');

    container.querySelectorAll('.delete-addr-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const id = e.target.getAttribute('data-id');
        if (confirm('Delete this address?')) {
          await deleteAddress(id);
          showToast('Address deleted.', 'info');
          renderAddressesList();
        }
      });
    });
  }

  // Change Password Form
  const pwdForm = document.getElementById('password-change-form');
  const pwdCurrentInput = document.getElementById('pwd-current');
  const pwdNewInput = document.getElementById('pwd-new');
  const pwdConfirmInput = document.getElementById('pwd-confirm');
  const pwdSubmitBtn = document.getElementById('pwd-submit-btn');
  const pwdAlert = document.getElementById('pwd-change-alert');

  const pwdCurrentError = document.getElementById('pwd-current-error');
  const pwdNewError = document.getElementById('pwd-new-error');
  const pwdConfirmError = document.getElementById('pwd-confirm-error');

  [pwdCurrentInput, pwdNewInput, pwdConfirmInput].forEach(inp => {
    if (inp) {
      inp.addEventListener('input', () => {
        if (pwdAlert) pwdAlert.style.display = 'none';
        [pwdCurrentError, pwdNewError, pwdConfirmError].forEach(e => { if (e) e.textContent = ''; });
      });
    }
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
    pwdSubmitBtn.innerHTML = `<span class="mc-spinner"></span> Updating...`;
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

  // Render Wishlist Summary in Account Tab 4
  function renderWishlistSummary() {
    const container = document.getElementById('account-wishlist-container');
    if (!container) return;

    const wishlistItems = getWishlist();
    if (wishlistItems.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: var(--space-8) var(--space-4);">
          <div style="font-size: 2.5rem; margin-bottom: 0.5rem; color: var(--color-text-muted);">♡</div>
          <h3 style="font-size: 1.1rem; font-weight: var(--font-weight-semibold); margin-bottom: 0.25rem;">Your Wishlist is Empty</h3>
          <p style="color: var(--color-text-secondary); font-size: 0.875rem; margin-bottom: var(--space-4);">Explore our collection and click the heart icon to save favorite items.</p>
          <a href="/shop.html" class="mc-btn mc-btn-primary mc-btn-sm">Explore Shop</a>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: var(--space-4);">
        ${wishlistItems.map(item => `
          <div class="mc-card" style="padding: var(--space-3); text-align: center; display: flex; flex-direction: column; justify-content: space-between;">
            <div style="aspect-ratio: 4/5; overflow: hidden; border-radius: var(--radius-xs); margin-bottom: 0.5rem; background: var(--color-bg-soft);">
              <img src="${item.image}" alt="${item.name}" style="width: 100%; height: 100%; object-fit: cover;" />
            </div>
            <div>
              <div style="font-size: 0.8125rem; font-weight: var(--font-weight-semibold); margin-bottom: 0.25rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                ${item.name}
              </div>
              <div style="font-size: 0.875rem; font-weight: var(--font-weight-bold); color: var(--color-primary); margin-bottom: 0.5rem;">
                ₹${item.price.toLocaleString('en-IN')}
              </div>
            </div>
            <a href="/product.html?id=${item.id}" class="mc-btn mc-btn-secondary mc-btn-sm" style="width: 100%; padding: 0.35rem 0.5rem; font-size: 0.75rem;">
              View Details
            </a>
          </div>
        `).join('')}
      </div>
    `;
  }

  // Logout Handlers
  const headerLogoutBtn = document.getElementById('header-logout-btn');
  const sidebarLogoutBtn = document.getElementById('sidebar-logout-btn');

  const handleLogout = () => {
    logoutUser();
    showToast('Signed out successfully.', 'info');
    setTimeout(() => {
      window.location.href = '/login.html';
    }, 400);
  };

  if (headerLogoutBtn) headerLogoutBtn.addEventListener('click', handleLogout);
  if (sidebarLogoutBtn) sidebarLogoutBtn.addEventListener('click', handleLogout);
});
