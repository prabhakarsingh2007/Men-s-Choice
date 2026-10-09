/**
 * MEN'S CHOICE — Account Dashboard Controller
 */

import { createNavbar } from './components/navbar.js';
import { createFooter } from './components/footer.js';
import { getCurrentUser, isAuthenticated, updateProfile, changePassword, logoutUser } from './services/auth-service.js';
import { getWishlist } from './services/wishlist-service.js';
import { showToast } from './components/toast.js';

document.addEventListener('DOMContentLoaded', () => {
  // Mount Header and Footer
  const navbarRoot = document.getElementById('navbar-root');
  if (navbarRoot) navbarRoot.replaceWith(createNavbar());

  const footerRoot = document.getElementById('footer-root');
  if (footerRoot) footerRoot.replaceWith(createFooter());

  // Protect Account Route
  if (!isAuthenticated()) {
    showToast('Please sign in to access your account.', 'error');
    window.location.href = '/login.html';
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

    // If wishlist tab is selected, refresh wishlist items summary
    if (tabId === 'wishlist') {
      renderWishlistSummary();
    }
  }

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabId = btn.getAttribute('data-tab');
      if (tabId) switchTab(tabId);
    });
  });

  // Check URL hash for initial tab selection
  const initialHash = window.location.hash.replace('#', '');
  if (initialHash && ['profile', 'orders', 'addresses', 'wishlist', 'security'].includes(initialHash)) {
    switchTab(initialHash);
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
