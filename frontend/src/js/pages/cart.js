/**
 * MEN'S CHOICE — Shopping Cart Page Controller
 */

import { getIcon, initIcons } from '../utils/icons.js';
import { createAnnouncementBar } from '../components/announcement-bar.js';
import { createNavbar } from '../components/navbar.js';
import { createFooter } from '../components/footer.js';
import { 
  getCartItems, 
  getCartTotals, 
  hydrateCartItems,
  updateCartQuantity, 
  removeFromCart, 
  clearCart, 
  onCartChange 
} from '../services/cart-service.js';
import { showToast } from '../components/toast.js';

document.addEventListener('DOMContentLoaded', async () => {
  // 1. Mount Top Announcement Bar, Navbar & Footer
  const announcementMount = document.getElementById('announcement-mount');
  if (announcementMount) announcementMount.appendChild(createAnnouncementBar());

  const navbarMount = document.getElementById('navbar-mount');
  if (navbarMount) navbarMount.appendChild(createNavbar());

  const footerMount = document.getElementById('footer-mount');
  if (footerMount) footerMount.appendChild(createFooter());

  const cartMount = document.getElementById('cart-main-mount');
  const cartSubtitleCount = document.getElementById('cart-subtitle-count');

  // Coupon state
  let discountAmount = 0;
  let appliedCoupon = '';

  const renderCart = () => {
    const { items, count, subtotal } = getCartTotals();

    if (cartSubtitleCount) {
      cartSubtitleCount.textContent = count > 0 
        ? `You have ${count} ${count === 1 ? 'item' : 'items'} in your shopping bag.`
        : 'Your bag is empty.';
    }

    if (!cartMount) return;

    if (items.length === 0) {
      // Empty Cart State
      cartMount.innerHTML = `
        <div class="mc-empty-state" style="margin-top: 2rem; margin-bottom: 2rem;">
          <div style="font-size: 3.5rem; margin-bottom: 0.5rem;">🛍️</div>
          <h2 class="text-h2">Your bag is empty</h2>
          <p class="text-body" style="max-width: 420px; color: var(--color-text-secondary);">
            Looks like you haven't added any denim or menswear items to your shopping bag yet.
          </p>
          <a href="/shop.html" class="mc-btn mc-btn-primary mc-btn-lg" style="margin-top: 1rem;">
            Explore Collection
          </a>
        </div>
      `;
      return;
    }

    const totalPayable = Math.max(0, subtotal - discountAmount);

    // Cart Layout with Items Table & Order Summary Box
    cartMount.innerHTML = `
      <div class="mc-cart-layout">
        <!-- Left: Items List -->
        <div>
          <div class="mc-cart-table-wrap">
            <div class="mc-cart-table-header">
              <span>Item Details</span>
              <span>Price</span>
              <span>Quantity</span>
              <span>Subtotal</span>
              <span style="text-align: right;">Remove</span>
            </div>

            <div class="mc-cart-items-body">
              ${items.map(item => `
                <div class="mc-cart-item-row" data-cart-id="${item.id}">
                  <!-- Product Info -->
                  <div class="mc-cart-item-info">
                    <a href="/product.html?slug=${encodeURIComponent(item.product?.slug || item.slug || item.productId)}" class="mc-cart-item-img-link">
                      <img src="${item.product.images.front}" alt="${item.product.name}" class="mc-cart-item-img" />
                    </a>
                    <div class="mc-cart-item-details">
                      <a href="/product.html?slug=${encodeURIComponent(item.product?.slug || item.slug || item.productId)}" class="mc-cart-item-title">
                        ${item.product.name}
                      </a>
                      <div class="mc-cart-item-variant">
                        <span>Size: <strong class="mc-variant-chip">${item.size}</strong></span>
                        <span>Color: <strong class="mc-variant-chip">${item.color}</strong></span>
                      </div>
                      ${item.product.badge ? `<span class="mc-badge mc-badge-new" style="align-self: flex-start; font-size: 0.65rem; margin-top: 0.2rem;">${item.product.badge}</span>` : ''}
                    </div>
                  </div>

                  <!-- Unit Price -->
                  <div class="mc-cart-unit-price">
                    ₹${item.product.currentPrice.toLocaleString('en-IN')}
                  </div>

                  <!-- Quantity Selector -->
                  <div class="mc-cart-qty-col">
                    <div class="mc-pdp-qty-wrap">
                      <button type="button" class="mc-pdp-qty-btn cart-qty-minus" data-cart-id="${item.id}" aria-label="Decrease quantity">-</button>
                      <input type="text" class="mc-pdp-qty-input cart-qty-val" value="${item.quantity}" readonly />
                      <button type="button" class="mc-pdp-qty-btn cart-qty-plus" data-cart-id="${item.id}" aria-label="Increase quantity">+</button>
                    </div>
                  </div>

                  <!-- Line Subtotal -->
                  <div class="mc-cart-subtotal-price">
                    ₹${item.subtotal.toLocaleString('en-IN')}
                  </div>

                  <!-- Remove Button -->
                  <div class="mc-cart-remove-col">
                    <button type="button" class="mc-cart-remove-btn cart-remove-item" data-cart-id="${item.id}" title="Remove item" aria-label="Remove ${item.product.name}">
                      ${getIcon('close', { size: 18 })}
                    </button>
                  </div>
                </div>
              `).join('')}
            </div>

            <!-- Bottom Actions Bar -->
            <div class="mc-cart-actions-bar">
              <a href="/shop.html" class="mc-btn mc-btn-outline mc-btn-sm">
                ${getIcon('arrow-left', { size: 14 })} Continue Shopping
              </a>
              <button type="button" class="mc-btn mc-btn-ghost mc-btn-sm" id="cart-clear-all-btn" style="color: var(--color-error);">
                Clear Bag
              </button>
            </div>
          </div>
        </div>

        <!-- Right: Order Summary Sidebar -->
        <aside class="mc-summary-card">
          <h2 class="mc-summary-title">Order Summary</h2>

          <div class="mc-summary-rows">
            <div class="mc-summary-row">
              <span>Bag Subtotal (${count} ${count === 1 ? 'item' : 'items'})</span>
              <span style="font-weight: 600; color: var(--color-text-primary);">₹${subtotal.toLocaleString('en-IN')}</span>
            </div>

            <div class="mc-summary-row">
              <span>Estimated Shipping</span>
              <span style="color: var(--color-success); font-weight: 600;">Calculated at checkout</span>
            </div>

            ${discountAmount > 0 ? `
              <div class="mc-summary-row" style="color: var(--color-success);">
                <span>Promo Discount (${appliedCoupon})</span>
                <span>-₹${discountAmount.toLocaleString('en-IN')}</span>
              </div>
            ` : ''}

            <div class="mc-summary-row">
              <span>Estimated Tax & Duties</span>
              <span>Included in prices</span>
            </div>

            <div class="mc-summary-row is-total">
              <span>Total Amount</span>
              <span>₹${totalPayable.toLocaleString('en-IN')}</span>
            </div>
          </div>

          <!-- Coupon Code Input -->
          <div>
            <label class="text-caption" style="display: block; margin-bottom: 0.35rem; color: var(--color-text-secondary);">Promo Code</label>
            <div class="mc-coupon-wrap">
              <input type="text" id="coupon-code-input" class="mc-coupon-input" placeholder="e.g. MENSCHOICE10" value="${appliedCoupon}" />
              <button type="button" id="coupon-apply-btn" class="mc-btn mc-btn-outline mc-btn-sm">Apply</button>
            </div>
          </div>

          <!-- Checkout CTA -->
          <button type="button" class="mc-btn mc-btn-primary mc-checkout-btn" id="cart-checkout-btn">
            Proceed to Checkout
          </button>

          <!-- Trust Badges -->
          <div style="display: flex; flex-direction: column; gap: 0.4rem; padding-top: 1rem; border-top: 1px solid var(--color-border); font-size: 0.75rem; color: var(--color-text-secondary);">
            <span style="display: flex; align-items: center; gap: 0.4rem;">
              ${getIcon('truck', { size: 14 })} Free Shipping on Orders Above ₹999
            </span>
            <span style="display: flex; align-items: center; gap: 0.4rem;">
              ${getIcon('return', { size: 14 })} 15-Day Easy Doorstep Returns
            </span>
            <span style="display: flex; align-items: center; gap: 0.4rem;">
              ${getIcon('secure-payment', { size: 14 })} 100% Encrypted Checkout
            </span>
          </div>
        </aside>
      </div>
    `;

    // Bind Quantity Modifiers
    document.querySelectorAll('.cart-qty-minus').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.cartId;
        const item = items.find(i => i.id === id);
        if (item) {
          updateCartQuantity(id, item.quantity - 1);
        }
      });
    });

    document.querySelectorAll('.cart-qty-plus').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.cartId;
        const item = items.find(i => i.id === id);
        if (item) {
          updateCartQuantity(id, item.quantity + 1);
        }
      });
    });

    // Bind Remove Buttons
    document.querySelectorAll('.cart-remove-item').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.cartId;
        const item = items.find(i => i.id === id);
        removeFromCart(id);
        if (item) {
          showToast(`${item.product.name} removed from your bag.`, 'info');
        }
      });
    });

    // Bind Clear Bag
    const clearBtn = document.getElementById('cart-clear-all-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        clearCart();
        showToast('Shopping bag cleared.', 'info');
      });
    }

    // Bind Coupon Code
    const couponInput = document.getElementById('coupon-code-input');
    const couponApplyBtn = document.getElementById('coupon-apply-btn');

    if (couponApplyBtn && couponInput) {
      couponApplyBtn.addEventListener('click', () => {
        const code = couponInput.value.trim().toUpperCase();
        if (code === 'MENSCHOICE10') {
          discountAmount = Math.round(subtotal * 0.1);
          appliedCoupon = 'MENSCHOICE10 (10% OFF)';
          showToast('Coupon MENSCHOICE10 applied! 10% instant discount.', 'success');
          renderCart();
        } else if (code) {
          showToast('Invalid promo code. Use "MENSCHOICE10" for 10% OFF.', 'error');
        }
      });
    }

    // Bind Checkout Button
    const checkoutBtn = document.getElementById('cart-checkout-btn');
    if (checkoutBtn) {
      checkoutBtn.addEventListener('click', () => {
        window.location.href = '/checkout.html';
      });
    }

    initIcons(document);
  };

  // Subscribe to Cart Changes
  onCartChange(() => renderCart());

  // Initial render & async hydration for any uncached backend items
  renderCart();
  await hydrateCartItems();
});
