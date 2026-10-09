/**
 * MEN'S CHOICE — Navbar Component
 * Reusable main header with responsive drawer navigation, route awareness, and reactive cart/wishlist badges
 */

import { getIcon } from '../icons.js';
import { onCartChange } from '../services/cart-service.js';
import { onWishlistChange } from '../services/wishlist-service.js';
import { getCurrentUser } from '../services/auth-service.js';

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
        <a href="/shop.html" class="mc-nav-icon-btn" id="mc-nav-search-btn" aria-label="Search products">
          ${getIcon('search', { size: 20 })}
        </a>

        <a href="/wishlist.html" class="mc-nav-icon-btn ${isWishlist ? 'is-active' : ''}" aria-label="Wishlist">
          ${getIcon('heart', { size: 20 })}
          <span class="mc-icon-badge" id="mc-wishlist-count">0</span>
        </a>

        <a href="/cart.html" class="mc-nav-icon-btn ${isCart ? 'is-active' : ''}" aria-label="Shopping Cart">
          ${getIcon('shopping-bag', { size: 20 })}
          <span class="mc-icon-badge mc-icon-badge-sale" id="mc-cart-count">0</span>
        </a>

        <a href="${accountHref}" class="mc-nav-icon-btn ${isAccount ? 'is-active' : ''}" aria-label="My Account" title="${currentUser ? currentUser.name : 'Account'}">
          ${getIcon('user', { size: 20 })}
        </a>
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

  // Attach drawer toggle interactivity
  const toggleBtn = header.querySelector('#mc-nav-toggle-btn');
  const closeBtn = header.querySelector('#mc-drawer-close-btn');
  const overlay = header.querySelector('#mc-mobile-drawer-overlay');

  const openDrawer = () => {
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  };

  const closeDrawer = () => {
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  };

  toggleBtn.addEventListener('click', openDrawer);
  closeBtn.addEventListener('click', closeDrawer);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeDrawer();
  });

  // Subscribe to Cart and Wishlist count updates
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

  return header;
}
