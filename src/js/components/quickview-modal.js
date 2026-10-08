/**
 * MEN'S CHOICE — Quick View Modal Component
 * Accessible modal displaying product details, multi-angle thumbnails, size/color selectors
 */

import { getIcon } from '../icons.js';
import { showToast } from './toast.js';

export function openQuickViewModal(product) {
  // Remove existing modal if any
  const existing = document.getElementById('mc-quickview-modal');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'mc-quickview-modal';
  modal.className = 'mc-modal-backdrop';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', `Quick View: ${product.name}`);

  // Rating stars
  const fullStars = Math.floor(product.rating);
  let starsHtml = '';
  for (let i = 0; i < 5; i++) {
    starsHtml += getIcon('star', { size: 14, className: i < fullStars ? 'mc-star-filled' : 'mc-star-empty' });
  }

  // Gallery images
  const gallery = product.gallery || [
    { type: 'front', label: 'Front', url: product.images.front },
    { type: 'back', label: 'Back', url: product.images.back },
    { type: 'side', label: 'Side', url: product.images.side },
    { type: 'detail', label: 'Detail', url: product.images.detail }
  ];

  // Color swatches
  const colorSwatchesHtml = (product.colors || ['Blue']).map((col, idx) => {
    const hex = product.colorHexes ? (product.colorHexes[idx] || '#111') : '#111';
    return `
      <button type="button" class="mc-color-swatch ${idx === 0 ? 'is-selected' : ''}" 
        style="background-color: ${hex};" 
        title="${col}" 
        aria-label="Color ${col}">
      </button>
    `;
  }).join('');

  // Size pills
  const sizePillsHtml = (product.sizes || ['30', '32', '34', '36']).map((sz, idx) => `
    <button type="button" class="mc-size-pill ${idx === 1 ? 'is-selected' : ''}" data-size="${sz}">
      ${sz}
    </button>
  `).join('');

  modal.innerHTML = `
    <div class="mc-modal-card">
      <button type="button" class="mc-modal-close-btn" id="mc-modal-close-btn" aria-label="Close modal">
        ${getIcon('close', { size: 20 })}
      </button>

      <div class="mc-modal-grid">
        <!-- Media Gallery -->
        <div class="mc-modal-media">
          <div class="mc-modal-main-img-wrap">
            <img src="${gallery[0].url}" alt="${product.name}" id="mc-modal-main-img" class="mc-modal-main-img" />
            ${product.badge ? `<span class="mc-badge mc-badge-new mc-modal-badge">${product.badge}</span>` : ''}
          </div>
          <div class="mc-modal-thumbs">
            ${gallery.map((item, idx) => `
              <button type="button" class="mc-modal-thumb ${idx === 0 ? 'is-active' : ''}" data-img-url="${item.url}">
                <img src="${item.url}" alt="${item.label}" />
              </button>
            `).join('')}
          </div>
        </div>

        <!-- Content & Selectors -->
        <div class="mc-modal-info">
          <div class="mc-modal-category-wrap">
            <span class="mc-modal-category">${product.category}</span>
            ${product.fit ? `<span class="mc-modal-fit">${product.fit}</span>` : ''}
          </div>

          <h2 class="mc-modal-title">${product.name}</h2>

          <div class="mc-modal-rating">
            <div class="mc-stars">${starsHtml}</div>
            <span class="mc-rating-val">${product.rating.toFixed(1)}</span>
            <span class="mc-rating-count">(${product.reviewCount} customer reviews)</span>
          </div>

          <div class="mc-modal-pricing">
            <span class="mc-price-current text-h2">₹${product.currentPrice.toLocaleString('en-IN')}</span>
            ${product.originalPrice ? `<span class="mc-price-original">₹${product.originalPrice.toLocaleString('en-IN')}</span>` : ''}
            ${product.discountPercentage ? `<span class="mc-discount-tag">${product.discountPercentage}% OFF</span>` : ''}
          </div>

          <p class="mc-modal-desc">${product.description || 'Premium menswear item crafted with meticulous attention to detail and long-lasting quality.'}</p>

          <!-- Color Selector -->
          <div class="mc-modal-option-group">
            <label class="mc-option-label">Color: <span id="selected-color-name">${product.colors ? product.colors[0] : 'Blue'}</span></label>
            <div class="mc-color-swatches-row">
              ${colorSwatchesHtml}
            </div>
          </div>

          <!-- Size Selector -->
          <div class="mc-modal-option-group">
            <div class="mc-option-label-row">
              <label class="mc-option-label">Size: <span id="selected-size-val">${product.sizes ? (product.sizes[1] || product.sizes[0]) : '32'}</span></label>
              <button type="button" class="mc-size-guide-btn">Size Guide</button>
            </div>
            <div class="mc-size-pills-row">
              ${sizePillsHtml}
            </div>
          </div>

          <!-- Actions -->
          <div class="mc-modal-actions">
            ${product.inStock ? `
              <button type="button" class="mc-btn mc-btn-primary mc-btn-lg" id="mc-modal-add-cart-btn" style="flex: 1;">
                ${getIcon('shopping-bag', { size: 18 })}
                Add to Cart
              </button>
            ` : `
              <button type="button" class="mc-btn mc-btn-primary mc-btn-lg" disabled style="flex: 1;">
                Out of Stock
              </button>
            `}

            <button type="button" class="mc-btn mc-btn-outline mc-btn-lg" id="mc-modal-wishlist-btn" title="Add to Wishlist">
              ${product.isWishlisted ? getIcon('heart-filled', { size: 18 }) : getIcon('heart', { size: 18 })}
            </button>
          </div>

          <div style="margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--color-border); display: flex; justify-content: space-between; align-items: center;">
            <button type="button" class="mc-btn mc-btn-ghost mc-btn-sm" id="mc-modal-view-details-btn">
              View Full Product Details
              ${getIcon('arrow-right', { size: 14 })}
            </button>
            <span class="text-caption" style="color: var(--color-success); display: flex; align-items: center; gap: 0.3rem;">
              ${getIcon('truck', { size: 14 })} In Stock • Ships Tomorrow
            </span>
          </div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
  document.body.style.overflow = 'hidden';

  // Animate in
  requestAnimationFrame(() => modal.classList.add('is-open'));

  // Bind close handlers
  const closeModal = () => {
    modal.classList.remove('is-open');
    document.body.style.overflow = '';
    setTimeout(() => modal.remove(), 250);
  };

  modal.querySelector('#mc-modal-close-btn').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      closeModal();
      document.removeEventListener('keydown', onKeyDown);
    }
  };
  document.addEventListener('keydown', onKeyDown);

  // Bind thumbnail switching
  const mainImg = modal.querySelector('#mc-modal-main-img');
  const thumbs = modal.querySelectorAll('.mc-modal-thumb');
  thumbs.forEach(thumb => {
    thumb.addEventListener('click', () => {
      thumbs.forEach(t => t.classList.remove('is-active'));
      thumb.classList.add('is-active');
      mainImg.src = thumb.dataset.imgUrl;
    });
  });

  // Size pill selection
  const sizePills = modal.querySelectorAll('.mc-size-pill');
  const sizeValDisplay = modal.querySelector('#selected-size-val');
  sizePills.forEach(pill => {
    pill.addEventListener('click', () => {
      sizePills.forEach(p => p.classList.remove('is-selected'));
      pill.classList.add('is-selected');
      if (sizeValDisplay) sizeValDisplay.textContent = pill.dataset.size;
    });
  });

  // Color swatch selection
  const swatches = modal.querySelectorAll('.mc-color-swatch');
  const colorNameDisplay = modal.querySelector('#selected-color-name');
  swatches.forEach(swatch => {
    swatch.addEventListener('click', () => {
      swatches.forEach(s => s.classList.remove('is-selected'));
      swatch.classList.add('is-selected');
      if (colorNameDisplay) colorNameDisplay.textContent = swatch.getAttribute('title');
    });
  });

  // Add to Cart handler
  const addCartBtn = modal.querySelector('#mc-modal-add-cart-btn');
  if (addCartBtn) {
    addCartBtn.addEventListener('click', () => {
      showToast(`${product.name} added to your cart!`, 'success');
      closeModal();
    });
  }

  // Wishlist handler
  const wishlistBtn = modal.querySelector('#mc-modal-wishlist-btn');
  if (wishlistBtn) {
    wishlistBtn.addEventListener('click', () => {
      product.isWishlisted = !product.isWishlisted;
      wishlistBtn.innerHTML = product.isWishlisted 
        ? getIcon('heart-filled', { size: 18 }) 
        : getIcon('heart', { size: 18 });
      showToast(product.isWishlisted ? 'Added to Wishlist' : 'Removed from Wishlist', 'info');
    });
  }

  // View Details handler
  const viewDetailsBtn = modal.querySelector('#mc-modal-view-details-btn');
  if (viewDetailsBtn) {
    viewDetailsBtn.addEventListener('click', () => {
      showToast('Product Details Page will be built in Phase 4!', 'info');
    });
  }
}
