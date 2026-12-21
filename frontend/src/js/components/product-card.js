/**
 * MEN'S CHOICE — Product Card Component Renderer
 * Supports multi-image switching, wishlist toggling, quickview, and cart operations
 */

import { getIcon } from '../icons.js';
import { addToCart } from '../services/cart-service.js';
import { toggleWishlist, isWishlisted } from '../services/wishlist-service.js';
import { showToast } from './toast.js';
import { showAddedToCartBar } from './added-to-cart-bar.js';

export function createProductCard(product) {
  const card = document.createElement('article');
  card.className = 'mc-product-card';
  card.dataset.productId = product.id;

  // Primary image
  const primaryImg = product.images.front;

  // Star Rating SVG string
  const fullStars = Math.floor(product.rating);
  let starsHtml = '';
  for (let i = 0; i < 5; i++) {
    if (i < fullStars) {
      starsHtml += getIcon('star', { size: 13, className: 'mc-star-filled' });
    } else {
      starsHtml += getIcon('star-outline', { size: 13, className: 'mc-star-empty' });
    }
  }

  // Badges Html
  let badgeHtml = '';
  if (product.badge) {
    let badgeClass = 'mc-badge-new';
    if (product.badge === 'SALE') badgeClass = 'mc-badge-sale';
    if (product.badge === 'BEST SELLER') badgeClass = 'mc-badge-bestseller';
    if (product.badge === 'OUT OF STOCK') badgeClass = 'mc-badge-out-of-stock';
    badgeHtml += `<span class="mc-badge ${badgeClass}">${product.badge}</span>`;
  }
  if (product.secondaryBadge && product.badge !== product.secondaryBadge) {
    badgeHtml += `<span class="mc-badge mc-badge-sale">${product.secondaryBadge}</span>`;
  }

  // Multi-angle switcher dots
  const galleryItems = product.gallery || [
    { type: 'front', label: 'Front', url: product.images.front },
    { type: 'back', label: 'Back', url: product.images.back },
    { type: 'side', label: 'Side', url: product.images.side },
    { type: 'detail', label: 'Detail', url: product.images.detail }
  ];

  const dotsHtml = galleryItems.map((item, idx) => `
    <button type="button" class="mc-image-dot ${idx === 0 ? 'is-active' : ''}" 
      data-img-url="${item.url}" 
      data-img-type="${item.type}"
      title="${item.label}"
      aria-label="${item.label}">
    </button>
  `).join('');

  const productUrl = `/product.html?slug=${encodeURIComponent(product.slug || product.id)}`;
  const wishlistedState = isWishlisted(product);

  card.innerHTML = `
    <div class="mc-card-media">
      <div class="mc-card-badges">
        ${badgeHtml}
      </div>

      <button type="button" class="mc-card-wishlist-btn ${wishlistedState ? 'is-active' : ''}" 
        aria-label="Save ${product.name} to wishlist">
        ${wishlistedState ? getIcon('heart-filled', { size: 18 }) : getIcon('heart', { size: 18 })}
      </button>

      <a href="${productUrl}" class="mc-card-image-link" aria-label="View ${product.name} details">
        <img src="${primaryImg}" alt="${product.name} - Front View" class="mc-card-image" loading="lazy" onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1542272604-780c96856592?auto=format&fit=crop&w=800&q=80';" />
      </a>

      <div class="mc-image-switcher-dots" role="tablist" aria-label="Product angles">
        ${dotsHtml}
      </div>

      <div class="mc-card-quickview">
        <button type="button" class="mc-btn mc-btn-secondary mc-btn-sm mc-btn-full" data-action="quickview">
          ${getIcon('eye', { size: 16 })}
          Quick View
        </button>
      </div>
    </div>

    <div class="mc-card-body">
      <span class="mc-card-category">${product.category}</span>
      <h3 class="mc-card-title">
        <a href="${productUrl}" class="mc-product-title-link">${product.name}</a>
      </h3>

      <div class="mc-card-rating">
        <div class="mc-stars">${starsHtml}</div>
        <span class="mc-rating-val">${product.rating.toFixed(1)}</span>
        <span class="mc-rating-count">(${product.reviewCount})</span>
      </div>

      <div class="mc-card-pricing">
        <span class="mc-price-current">₹${product.currentPrice.toLocaleString('en-IN')}</span>
        ${product.originalPrice ? `<span class="mc-price-original">₹${product.originalPrice.toLocaleString('en-IN')}</span>` : ''}
        ${product.discountPercentage ? `<span class="mc-discount-tag">${product.discountPercentage}% OFF</span>` : ''}
      </div>

      <div class="mc-card-actions">
        ${product.inStock ? `
          <button type="button" class="mc-btn mc-btn-primary mc-btn-sm mc-btn-full" data-action="add-cart">
            ${getIcon('shopping-bag', { size: 16 })}
            Add to Cart
          </button>
        ` : `
          <button type="button" class="mc-btn mc-btn-primary mc-btn-sm mc-btn-full" disabled>
            Out of Stock
          </button>
        `}
      </div>
    </div>
  `;

  // Attach interactive multi-angle image switching
  const imgEl = card.querySelector('.mc-card-image');
  const dots = card.querySelectorAll('.mc-image-dot');
  
  dots.forEach(dot => {
    dot.addEventListener('mouseenter', () => {
      const url = dot.dataset.imgUrl;
      const type = dot.dataset.imgType;
      imgEl.src = url;
      imgEl.alt = `${product.name} - ${type} view`;
      dots.forEach(d => d.classList.remove('is-active'));
      dot.classList.add('is-active');
    });

    dot.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const url = dot.dataset.imgUrl;
      const type = dot.dataset.imgType;
      imgEl.src = url;
      imgEl.alt = `${product.name} - ${type} view`;
      dots.forEach(d => d.classList.remove('is-active'));
      dot.classList.add('is-active');
    });
  });

  // Attach interactive wishlist toggle
  const wishlistBtn = card.querySelector('.mc-card-wishlist-btn');
  wishlistBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const isNowWishlisted = toggleWishlist(product);
    wishlistBtn.classList.toggle('is-active', isNowWishlisted);
    wishlistBtn.innerHTML = isNowWishlisted 
      ? getIcon('heart-filled', { size: 18 }) 
      : getIcon('heart', { size: 18 });
    showToast(isNowWishlisted ? `${product.name} saved to Wishlist!` : 'Removed from Wishlist', 'info');
  });

  // Add to Cart handler
  const addCartBtn = card.querySelector('[data-action="add-cart"]');
  if (addCartBtn) {
    addCartBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      
      const defaultSize = product.sizes ? product.sizes[0] : '32';
      const defaultColor = product.colors ? product.colors[0] : 'Default';
      
      const added = addToCart(product, defaultSize, defaultColor, 1);
      if (!added) {
        showToast('Could not add this product to cart. Please try again.', 'error');
        return;
      }
      showAddedToCartBar(product, { price: product.currentPrice });

      const originalText = addCartBtn.innerHTML;
      addCartBtn.innerHTML = `${getIcon('check', { size: 16 })} Added!`;
      addCartBtn.classList.add('mc-btn-secondary');
      addCartBtn.classList.remove('mc-btn-primary');
      setTimeout(() => {
        addCartBtn.innerHTML = originalText;
        addCartBtn.classList.add('mc-btn-primary');
        addCartBtn.classList.remove('mc-btn-secondary');
      }, 1500);
    });
  }

  return card;
}
