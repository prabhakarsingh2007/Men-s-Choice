/**
 * MEN'S CHOICE — Navbar Component
 * Reusable main header with responsive drawer navigation, route awareness,
 * reactive cart/wishlist badges, and an interactive debounced search modal with live autocomplete.
 */

import { getIcon } from '../icons.js';
import { onCartChange } from '../services/cart-service.js';
import { onWishlistChange } from '../services/wishlist-service.js';
import { getCurrentUser, onAuthChange, logoutUser } from '../services/auth-service.js';
import { searchProducts, debounce } from '../services/product-service.js';

// Keep storefront pages inside the clean '/' shell so page filenames never stay in the URL bar
if (
  typeof window !== 'undefined' &&
  window.top === window.self &&
  window.location.pathname !== '/' &&
  !window.location.pathname.endsWith('/index.html')
) {
  const target = window.location.pathname + window.location.search + window.location.hash;
  try {
    sessionStorage.setItem('mc_shell_target', target);
  } catch (_) {}
  window.location.replace('/');
}

export function createNavbar() {
  const header = document.createElement('header');
  header.className = 'mc-header';

  const currentPath = window.location.pathname;
  const searchParams = new URLSearchParams(window.location.search);
  const activeCategory = searchParams.get('category') || '';
  const activeBadge = searchParams.get('badge') || '';

  const isHome = currentPath.endsWith('home.html') || currentPath === '/' || currentPath.endsWith('index.html');
  const isShop = currentPath.endsWith('shop.html');
  const isCart = currentPath.endsWith('cart.html');
  const isWishlist = currentPath.endsWith('wishlist.html');
  const isAccount = currentPath.endsWith('account.html') || currentPath.endsWith('login.html') || currentPath.endsWith('register.html') || currentPath.endsWith('forgot-password.html');

  const currentUser = getCurrentUser();
  const accountHref = currentUser ? '/account.html' : '/login.html';

  header.innerHTML = `
    <div class="mc-header-inner">
      <!-- Mobile Hamburger Toggle -->
      <button type="button" class="mc-nav-toggle-btn" id="mc-nav-toggle-btn" aria-label="Open mobile navigation">
        ${getIcon('menu', { size: 24 })}
      </button>

      <!-- Brand Logo -->
      <a href="/home.html" class="mc-nav-brand" aria-label="MEN'S CHOICE Home">
        <img src="/src/assets/logo/logo-desktop.svg" alt="MEN'S CHOICE" class="mc-nav-logo-desktop" />
        <img src="/src/assets/logo/logo-mobile.svg" alt="MEN'S CHOICE" class="mc-nav-logo-mobile" />
      </a>

      <!-- Center Navigation Links -->
      <nav class="mc-nav-center" aria-label="Main Navigation">
        <a href="/home.html" class="mc-nav-link ${isHome ? 'is-active' : ''}">Home</a>
        <a href="/shop.html" class="mc-nav-link ${isShop && !activeCategory && !activeBadge ? 'is-active' : ''}">Shop</a>
        <a href="/shop.html?category=Jeans" class="mc-nav-link ${isShop && activeCategory === 'Jeans' ? 'is-active' : ''}">Jeans</a>
        <a href="/shop.html?category=Shirts" class="mc-nav-link ${isShop && activeCategory === 'Shirts' ? 'is-active' : ''}">Shirts</a>
        <a href="/shop.html?category=T-Shirts" class="mc-nav-link ${isShop && activeCategory === 'T-Shirts' ? 'is-active' : ''}">T-Shirts</a>
        <a href="/shop.html?category=Trousers" class="mc-nav-link ${isShop && activeCategory === 'Trousers' ? 'is-active' : ''}">Trousers</a>
        <a href="/shop.html?category=Jackets" class="mc-nav-link ${isShop && activeCategory === 'Jackets' ? 'is-active' : ''}">Jackets</a>
        <a href="/shop.html?sort=newest" class="mc-nav-link">New Arrivals</a>
        <a href="/shop.html?badge=SALE" class="mc-nav-link mc-nav-link-sale ${isShop && activeBadge === 'SALE' ? 'is-active' : ''}">Sale</a>
      </nav>

      <!-- Right Action Icons -->
      <div class="mc-nav-actions">
        <button type="button" class="mc-nav-icon-btn" id="mc-nav-search-btn" aria-label="Search products" title="Search (SKU, brand, style)">
          ${getIcon('search', { size: 20 })}
        </button>

        <a href="/wishlist.html" class="mc-nav-icon-btn ${isWishlist ? 'is-active' : ''}" aria-label="Wishlist">
          ${getIcon('heart', { size: 20 })}
          <span class="mc-icon-badge" id="mc-wishlist-count">0</span>
        </a>

        <a href="/cart.html" class="mc-nav-icon-btn ${isCart ? 'is-active' : ''}" aria-label="Shopping Cart">
          ${getIcon('shopping-bag', { size: 20 })}
          <span class="mc-icon-badge mc-icon-badge-sale" id="mc-cart-count">0</span>
        </a>

        <div class="mc-nav-account-wrapper" id="mc-nav-account-wrapper">
          <button type="button" class="mc-nav-icon-btn ${isAccount ? 'is-active' : ''}" id="mc-nav-account-trigger" aria-label="Account Menu" aria-haspopup="true" aria-expanded="false" title="Account">
            ${getIcon('user', { size: 20 })}
            <span class="mc-admin-dot-indicator" id="mc-nav-admin-dot" style="display: none;" title="Staff Administrator"></span>
          </button>
          <div class="mc-account-dropdown" id="mc-account-dropdown" role="menu"></div>
        </div>
      </div>
    </div>

    <!-- Interactive Live Search Modal Overlay -->
    <div class="mc-search-modal-overlay" id="mc-search-modal-overlay" aria-hidden="true" role="dialog" aria-modal="true" aria-label="Product Search">
      <div class="mc-search-modal">
        <div class="mc-search-modal-header">
          <div class="mc-search-modal-input-wrap">
            ${getIcon('search', { size: 20, className: 'mc-search-modal-icon' })}
            <input 
              type="search" 
              id="mc-nav-search-input" 
              class="mc-search-modal-input" 
              placeholder="Search jeans, shirts, jackets, SKUs (e.g. MC-JNS-001)..." 
              autocomplete="off"
              spellcheck="false"
            />
            <button type="button" id="mc-nav-search-clear" class="mc-search-modal-clear-btn" aria-label="Clear search input">
              ${getIcon('close', { size: 16 })}
            </button>
          </div>
          <button type="button" id="mc-nav-search-close" class="mc-search-modal-close-btn" aria-label="Close search">
            ${getIcon('close', { size: 20 })}
          </button>
        </div>

        <div class="mc-search-modal-body" id="mc-search-modal-body">
          <!-- Quick Tags (Initial State) -->
          <div class="mc-search-quick-tags" id="mc-search-quick-tags">
            <span class="mc-search-quick-title">Popular Searches & Categories</span>
            <div class="mc-search-tag-chips">
              <a href="/shop.html?category=Jeans" class="mc-search-tag-chip">Slim Fit Jeans</a>
              <a href="/shop.html?category=Jackets" class="mc-search-tag-chip">Denim Jackets</a>
              <a href="/shop.html?category=Shirts" class="mc-search-tag-chip">Oxford Shirts</a>
              <a href="/shop.html?category=T-Shirts" class="mc-search-tag-chip">Crewneck T-Shirts</a>
              <a href="/shop.html?category=Trousers" class="mc-search-tag-chip">Chino Trousers</a>
              <a href="/shop.html?sort=newest" class="mc-search-tag-chip">New Arrivals</a>
              <a href="/shop.html?badge=SALE" class="mc-search-tag-chip">Sale & Offers</a>
            </div>
          </div>

          <!-- Live Search Results (Populated dynamically) -->
          <div class="mc-search-results-list" id="mc-search-results-list" style="display: none;"></div>
        </div>

        <div class="mc-search-modal-footer">
          <span>Tip: Search by product name, category, or SKU</span>
          <span>ESC to close • ENTER to view all</span>
        </div>
      </div>
    </div>

    <!-- Mobile Slide-In Navigation Drawer -->
    <div class="mc-mobile-drawer-overlay" id="mc-mobile-drawer-overlay" aria-hidden="true">
      <div class="mc-mobile-drawer" role="dialog" aria-modal="true" aria-label="Mobile Navigation">
        <div class="mc-drawer-header">
          <img src="/src/assets/logo/logo-mobile.svg" alt="MEN'S CHOICE" style="height: 28px;" />
          <button type="button" class="mc-nav-icon-btn" id="mc-drawer-close-btn" aria-label="Close navigation">
            ${getIcon('close', { size: 20 })}
          </button>
        </div>

        <div class="mc-drawer-body">
          <div style="padding: 0 0.5rem 0.75rem 0.5rem;">
            <button type="button" id="mc-drawer-search-trigger" class="mc-btn mc-btn-outline" style="width: 100%; justify-content: flex-start; gap: 0.6rem; font-size: 0.875rem; color: var(--color-text-secondary);">
              ${getIcon('search', { size: 16 })}
              <span>Search products & SKUs...</span>
            </button>
          </div>

          <a href="/home.html" class="mc-drawer-link">
            <span>Home</span>
            ${getIcon('arrow-right', { size: 16 })}
          </a>
          <a href="/shop.html" class="mc-drawer-link">
            <span>Shop All</span>
            ${getIcon('arrow-right', { size: 16 })}
          </a>
          <a href="/shop.html?category=Jeans" class="mc-drawer-link">
            <span>Jeans</span>
            ${getIcon('arrow-right', { size: 16 })}
          </a>
          <a href="/shop.html?category=Shirts" class="mc-drawer-link">
            <span>Shirts</span>
            ${getIcon('arrow-right', { size: 16 })}
          </a>
          <a href="/shop.html?category=T-Shirts" class="mc-drawer-link">
            <span>T-Shirts</span>
            ${getIcon('arrow-right', { size: 16 })}
          </a>
          <a href="/shop.html?category=Trousers" class="mc-drawer-link">
            <span>Trousers</span>
            ${getIcon('arrow-right', { size: 16 })}
          </a>
          <a href="/shop.html?category=Jackets" class="mc-drawer-link">
            <span>Jackets</span>
            ${getIcon('arrow-right', { size: 16 })}
          </a>
          <a href="/cart.html" class="mc-drawer-link">
            <span>Shopping Cart</span>
            ${getIcon('shopping-bag', { size: 16 })}
          </a>
          <a href="/wishlist.html" class="mc-drawer-link">
            <span>Wishlist</span>
            ${getIcon('heart', { size: 16 })}
          </a>
          <a href="/shop.html?sort=newest" class="mc-drawer-link">
            <span>New Arrivals</span>
            <span class="mc-badge mc-badge-new">NEW</span>
          </a>
          <a href="/shop.html?badge=SALE" class="mc-drawer-link mc-drawer-link-sale">
            <span>Sale & Offers</span>
            <span class="mc-badge mc-badge-sale">HOT</span>
          </a>

          <div id="mc-drawer-auth-container" style="border-top: 1px solid var(--color-border); margin-top: 0.75rem; padding-top: 0.75rem;"></div>
        </div>

        <div class="mc-drawer-footer">
          <div style="font-size: 0.8125rem; color: var(--color-text-secondary); margin-bottom: 0.25rem;">
            Quick Assurances
          </div>
          <div style="display: flex; flex-direction: column; gap: 0.4rem; font-size: 0.75rem;">
            <span style="display: flex; align-items: center; gap: 0.4rem;">
              ${getIcon('truck', { size: 14 })} Free Shipping Above ₹999
            </span>
            <span style="display: flex; align-items: center; gap: 0.4rem;">
              ${getIcon('return', { size: 14 })} Easy 15-Day Free Returns
            </span>
            <span style="display: flex; align-items: center; gap: 0.4rem;">
              ${getIcon('secure-payment', { size: 14 })} 100% Encrypted Checkout
            </span>
          </div>
        </div>
      </div>
    </div>
  `;

  // 1. Mobile Drawer Logic
  const toggleBtn = header.querySelector('#mc-nav-toggle-btn');
  const closeBtn = header.querySelector('#mc-drawer-close-btn');
  const drawerOverlay = header.querySelector('#mc-mobile-drawer-overlay');

  const openDrawer = () => {
    drawerOverlay.classList.add('is-open');
    drawerOverlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  };

  const closeDrawer = () => {
    drawerOverlay.classList.remove('is-open');
    drawerOverlay.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  };

  toggleBtn.addEventListener('click', openDrawer);
  closeBtn.addEventListener('click', closeDrawer);
  drawerOverlay.addEventListener('click', (e) => {
    if (e.target === drawerOverlay) closeDrawer();
  });

  // 2. Search Modal Logic
  const searchBtn = header.querySelector('#mc-nav-search-btn');
  const searchModalOverlay = header.querySelector('#mc-search-modal-overlay');
  const searchCloseBtn = header.querySelector('#mc-nav-search-close');
  const searchInput = header.querySelector('#mc-nav-search-input');
  const searchClearBtn = header.querySelector('#mc-nav-search-clear');
  const quickTags = header.querySelector('#mc-search-quick-tags');
  const resultsList = header.querySelector('#mc-search-results-list');
  const drawerSearchTrigger = header.querySelector('#mc-drawer-search-trigger');

  const openSearch = () => {
    closeDrawer();
    searchModalOverlay.classList.add('is-open');
    searchModalOverlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    setTimeout(() => searchInput.focus(), 80);
  };

  const closeSearch = () => {
    searchModalOverlay.classList.remove('is-open');
    searchModalOverlay.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  };

  searchBtn.addEventListener('click', (e) => {
    e.preventDefault();
    openSearch();
  });

  if (drawerSearchTrigger) {
    drawerSearchTrigger.addEventListener('click', (e) => {
      e.preventDefault();
      openSearch();
    });
  }

  searchCloseBtn.addEventListener('click', closeSearch);
  searchModalOverlay.addEventListener('click', (e) => {
    if (e.target === searchModalOverlay) closeSearch();
  });

  searchClearBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchClearBtn.classList.remove('is-visible');
    quickTags.style.display = 'flex';
    resultsList.style.display = 'none';
    resultsList.innerHTML = '';
    searchInput.focus();
  });

  // Debounced live search autocomplete
  const handleSearchInput = debounce(async (term) => {
    const q = term.trim();
    if (!q) {
      quickTags.style.display = 'flex';
      resultsList.style.display = 'none';
      resultsList.innerHTML = '';
      return;
    }

    quickTags.style.display = 'none';
    resultsList.style.display = 'flex';
    resultsList.innerHTML = `
      <div style="padding: 1.5rem; text-align: center; color: var(--color-text-secondary); font-size: 0.875rem;">
        Searching collection...
      </div>
    `;

    try {
      const matches = await searchProducts(q, 6);
      if (matches.length === 0) {
        resultsList.innerHTML = `
          <div class="mc-search-empty-state">
            <div class="mc-search-empty-icon">${getIcon('search', { size: 36 })}</div>
            <div class="mc-search-empty-title">No products found for "${q}"</div>
            <div class="mc-search-empty-desc">
              We couldn't find any items matching your search. Try checking your spelling, searching by category, or using a SKU code.
            </div>
            <a href="/shop.html" class="mc-btn mc-btn-outline" style="margin-top: 0.5rem;">
              Browse Full Catalog
            </a>
          </div>
        `;
        return;
      }

      // Render product items
      let html = matches.map(p => {
        const thumb = p.images?.front || (p.gallery && p.gallery[0]?.url) || '/src/assets/products/jeans-1.jpg';
        const origPriceHtml = p.originalPrice && p.originalPrice > p.currentPrice 
          ? `<span class="mc-search-result-orig-price">₹${Math.round(p.originalPrice).toLocaleString('en-IN')}</span>` 
          : '';

        return `
          <a href="/product.html?slug=${encodeURIComponent(p.slug || p.id)}" class="mc-search-result-item">
            <img src="${thumb}" alt="${p.name}" class="mc-search-result-thumb" loading="lazy" />
            <div class="mc-search-result-info">
              <span class="mc-search-result-name">${p.name}</span>
              <div class="mc-search-result-meta">
                <span>${p.category}</span>
                ${p.sku ? `<span class="mc-search-result-sku">${p.sku}</span>` : ''}
                ${p.fit ? `<span>• ${p.fit}</span>` : ''}
              </div>
            </div>
            <div class="mc-search-result-price">
              <span>₹${Math.round(p.currentPrice).toLocaleString('en-IN')}</span>
              ${origPriceHtml}
            </div>
          </a>
        `;
      }).join('');

      // Add "View all results" link
      html += `
        <a href="/shop.html?search=${encodeURIComponent(q)}" class="mc-search-view-all-btn">
          <span>View all results for "${q}"</span>
          ${getIcon('arrow-right', { size: 16 })}
        </a>
      `;

      resultsList.innerHTML = html;
    } catch (err) {
      console.error('Navbar search error:', err);
      resultsList.innerHTML = `
        <div style="padding: 1.5rem; text-align: center; color: var(--color-error); font-size: 0.875rem;">
          An error occurred while searching. Please try again.
        </div>
      `;
    }
  }, 220);

  searchInput.addEventListener('input', (e) => {
    const val = e.target.value;
    if (val.trim()) {
      searchClearBtn.classList.add('is-visible');
    } else {
      searchClearBtn.classList.remove('is-visible');
    }
    handleSearchInput(val);
  });

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const q = searchInput.value.trim();
      if (q) {
        window.location.href = `/shop.html?search=${encodeURIComponent(q)}`;
      }
    } else if (e.key === 'Escape') {
      closeSearch();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && searchModalOverlay.classList.contains('is-open')) {
      closeSearch();
    }
  });

  // 3. Subscribe to Cart and Wishlist count updates
  const cartBadge = header.querySelector('#mc-cart-count');
  const wishlistBadge = header.querySelector('#mc-wishlist-count');

  onCartChange((totals) => {
    if (cartBadge) {
      cartBadge.textContent = totals.count;
      cartBadge.style.display = totals.count > 0 ? 'inline-flex' : 'none';
    }
  });

  onWishlistChange((totals) => {
    if (wishlistBadge) {
      wishlistBadge.textContent = totals.count;
      wishlistBadge.style.display = totals.count > 0 ? 'inline-flex' : 'none';
    }
  });

  // 4. Reactive Account Dropdown & Mobile Drawer Logic
  const accountWrapper = header.querySelector('#mc-nav-account-wrapper');
  const accountTrigger = header.querySelector('#mc-nav-account-trigger');
  const accountDropdown = header.querySelector('#mc-account-dropdown');
  const adminDot = header.querySelector('#mc-nav-admin-dot');
  const drawerAuthContainer = header.querySelector('#mc-drawer-auth-container');

  const toggleDropdown = (open) => {
    if (!accountDropdown || !accountTrigger) return;
    const shouldOpen = open !== undefined ? open : !accountDropdown.classList.contains('is-open');
    accountDropdown.classList.toggle('is-open', shouldOpen);
    accountTrigger.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
  };

  if (accountTrigger) {
    accountTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleDropdown();
    });
  }

  document.addEventListener('click', (e) => {
    if (accountWrapper && !accountWrapper.contains(e.target)) {
      toggleDropdown(false);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && accountDropdown && accountDropdown.classList.contains('is-open')) {
      toggleDropdown(false);
    }
  });

  const updateAccountUI = (user) => {
    const isStaff = Boolean(user && (user.is_staff || user.is_superuser));

    if (adminDot) {
      adminDot.style.display = isStaff ? 'block' : 'none';
    }

    if (accountDropdown) {
      if (user) {
        accountDropdown.innerHTML = `
          <div class="mc-account-dropdown-header">
            <span class="mc-account-dropdown-name">${escapeHtml(user.name || user.email)}</span>
            <span class="mc-account-dropdown-email">${escapeHtml(user.email)}</span>
            ${isStaff ? `<span class="mc-account-dropdown-role">Staff Administrator</span>` : ''}
          </div>
          <ul class="mc-account-dropdown-menu">
            ${isStaff ? `
              <li>
                <a href="/admin-dashboard.html" class="mc-account-dropdown-item is-admin-highlight" id="dropdown-admin-link">
                  ${getIcon('dashboard', { size: 18 })}
                  <span>Admin Dashboard</span>
                </a>
              </li>
            ` : ''}
            <li>
              <a href="/account.html" class="mc-account-dropdown-item">
                ${getIcon('user', { size: 18 })}
                <span>My Account</span>
              </a>
            </li>
            <li>
              <a href="/account.html?tab=orders" class="mc-account-dropdown-item">
                ${getIcon('shopping-bag', { size: 18 })}
                <span>My Orders</span>
              </a>
            </li>
            <li>
              <a href="/wishlist.html" class="mc-account-dropdown-item">
                ${getIcon('heart', { size: 18 })}
                <span>Wishlist</span>
              </a>
            </li>
            <li class="mc-account-dropdown-divider"></li>
            <li>
              <button type="button" class="mc-account-dropdown-item" id="dropdown-logout-btn" style="color: #ef4444;">
                ${getIcon('log-out', { size: 18 })}
                <span>Logout</span>
              </button>
            </li>
          </ul>
        `;

        accountDropdown.querySelector('#dropdown-logout-btn')?.addEventListener('click', async () => {
          await logoutUser();
          window.location.reload();
        });
      } else {
        accountDropdown.innerHTML = `
          <div class="mc-account-dropdown-header">
            <span class="mc-account-dropdown-name">Welcome</span>
            <span class="mc-account-dropdown-email">Sign in to manage orders & profile</span>
          </div>
          <ul class="mc-account-dropdown-menu">
            <li>
              <a href="/login.html" class="mc-account-dropdown-item" style="font-weight: 600;">
                ${getIcon('user', { size: 18 })}
                <span>Sign In</span>
              </a>
            </li>
            <li>
              <a href="/register.html" class="mc-account-dropdown-item">
                ${getIcon('plus', { size: 18 })}
                <span>Create Account</span>
              </a>
            </li>
          </ul>
        `;
      }
    }

    if (drawerAuthContainer) {
      if (user) {
        drawerAuthContainer.innerHTML = `
          <div style="padding: 0 0.5rem 0.5rem; font-size: 0.8125rem; font-weight: 600; color: var(--color-text-primary); display: flex; align-items: center; justify-content: space-between;">
            <span>Hi, ${escapeHtml(user.name || user.email)}</span>
            ${isStaff ? `<span class="mc-badge mc-badge-new" style="font-size: 0.65rem;">STAFF</span>` : ''}
          </div>
          ${isStaff ? `
            <a href="/admin-dashboard.html" class="mc-drawer-link" style="font-weight: 600; background: rgba(0,0,0,0.04); border-left: 3px solid #000000;">
              <span style="display: flex; align-items: center; gap: 0.5rem;">
                ${getIcon('dashboard', { size: 16 })} Admin Dashboard
              </span>
              ${getIcon('arrow-right', { size: 16 })}
            </a>
          ` : ''}
          <a href="/account.html" class="mc-drawer-link">
            <span>My Account</span>
            ${getIcon('user', { size: 16 })}
          </a>
          <a href="/account.html?tab=orders" class="mc-drawer-link">
            <span>My Orders</span>
            ${getIcon('shopping-bag', { size: 16 })}
          </a>
          <button type="button" class="mc-drawer-link" id="drawer-logout-btn" style="width: 100%; border: none; background: transparent; color: #ef4444; cursor: pointer; text-align: left;">
            <span>Logout</span>
            ${getIcon('log-out', { size: 16 })}
          </button>
        `;

        drawerAuthContainer.querySelector('#drawer-logout-btn')?.addEventListener('click', async () => {
          await logoutUser();
          window.location.reload();
        });
      } else {
        drawerAuthContainer.innerHTML = `
          <a href="/login.html" class="mc-drawer-link">
            <span>Sign In / Register</span>
            ${getIcon('user', { size: 16 })}
          </a>
        `;
      }
    }
  };

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Subscribe to reactive auth state
  onAuthChange((user) => {
    updateAccountUI(user);
  });

  return header;
}

