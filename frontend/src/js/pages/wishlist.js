/**
 * MEN'S CHOICE — Wishlist Page Controller
 */

import { getIcon, initIcons } from '../utils/icons.js';
import { createAnnouncementBar } from '../components/announcement-bar.js';
import { createNavbar } from '../components/navbar.js';
import { createFooter } from '../components/footer.js';
import { createProductCard } from '../components/product-card.js';
import { 
  getWishlistItems, 
  removeFromWishlist, 
  onWishlistChange 
} from '../services/wishlist-service.js';
import { addToCart } from '../services/cart-service.js';
import { openQuickViewModal } from '../components/quickview-modal.js';
import { showToast } from '../components/toast.js';
import { showAddedToCartBar } from '../components/added-to-cart-bar.js';

document.addEventListener('DOMContentLoaded', () => {
  // 1. Mount Top Announcement Bar, Navbar & Footer
  const announcementMount = document.getElementById('announcement-mount');
  if (announcementMount) announcementMount.appendChild(createAnnouncementBar());

  const navbarMount = document.getElementById('navbar-mount');
  if (navbarMount) navbarMount.appendChild(createNavbar());

  const footerMount = document.getElementById('footer-mount');
  if (footerMount) footerMount.appendChild(createFooter());

  const wishlistMount = document.getElementById('wishlist-main-mount');
  const wishlistSubtitleCount = document.getElementById('wishlist-subtitle-count');

  const renderWishlist = () => {
    const items = getWishlistItems();
    const count = items.length;

    if (wishlistSubtitleCount) {
      wishlistSubtitleCount.textContent = count > 0 
        ? `You have ${count} ${count === 1 ? 'item' : 'items'} saved in your wishlist.`
        : 'Your wishlist is waiting.';
    }

    if (!wishlistMount) return;

    if (items.length === 0) {
      // Empty Wishlist State
      wishlistMount.innerHTML = `
        <div class="mc-empty-state" style="margin-top: 2rem; margin-bottom: 2rem;">
          <div style="font-size: 3.5rem; margin-bottom: 0.5rem;">🖤</div>
          <h2 class="text-h2">Your wishlist is waiting</h2>
          <p class="text-body" style="max-width: 420px; color: var(--color-text-secondary);">
            Save your favorite denim & menswear items to view them later or move them to your bag.
          </p>
          <a href="/shop.html" class="mc-btn mc-btn-primary mc-btn-lg" style="margin-top: 1rem;">
            Explore Collection
          </a>
        </div>
      `;
      return;
    }

    wishlistMount.innerHTML = `<div class="mc-wishlist-grid" id="wishlist-cards-grid"></div>`;
    const grid = document.getElementById('wishlist-cards-grid');

    items.forEach(product => {
      const card = createProductCard(product);

      // Add "Move to Cart" button action overriding default card actions
      const actionsWrap = card.querySelector('.mc-card-actions');
      if (actionsWrap && product.inStock) {
        actionsWrap.innerHTML = `
          <button type="button" class="mc-btn mc-btn-primary mc-btn-sm mc-btn-full move-to-cart-btn" data-product-id="${product.id}">
            ${getIcon('shopping-bag', { size: 16 })}
            Move to Cart
          </button>
        `;

        const moveBtn = actionsWrap.querySelector('.move-to-cart-btn');
        moveBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const defaultSize = product.sizes ? product.sizes[0] : '32';
          const defaultColor = product.colors ? product.colors[0] : 'Default';

          const added = addToCart(product.id, defaultSize, defaultColor, 1);
          if (!added) {
            showToast('Could not add this product to cart. Please try again.', 'error');
            return;
          }
          removeFromWishlist(product.id);
          showAddedToCartBar(product, { price: product.currentPrice });
        });
      }

      // Quick View handler
      const quickViewBtn = card.querySelector('[data-action="quickview"]');
      if (quickViewBtn) {
        quickViewBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openQuickViewModal(product);
        });
      }

      grid.appendChild(card);
    });

    initIcons(document);
  };

  // Subscribe to Wishlist Changes
  onWishlistChange(() => renderWishlist());

  // Initial render
  renderWishlist();
});
