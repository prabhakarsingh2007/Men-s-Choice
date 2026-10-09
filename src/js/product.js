/**
 * MEN'S CHOICE — Product Details Page Controller
 */

import { getIcon, initIcons } from './icons.js';
import { createAnnouncementBar } from './components/announcement-bar.js';
import { createNavbar } from './components/navbar.js';
import { createFooter } from './components/footer.js';
import { createProductCard } from './components/product-card.js';
import { getProductById, getRelatedProducts } from './services/product-service.js';
import { addToCart } from './services/cart-service.js';
import { toggleWishlist, isWishlisted } from './services/wishlist-service.js';
import { showToast } from './components/toast.js';

document.addEventListener('DOMContentLoaded', () => {
  // 1. Mount Top Announcement Bar, Navbar & Footer
  const announcementMount = document.getElementById('announcement-mount');
  if (announcementMount) announcementMount.appendChild(createAnnouncementBar());

  const navbarMount = document.getElementById('navbar-mount');
  if (navbarMount) navbarMount.appendChild(createNavbar());

  const footerMount = document.getElementById('footer-mount');
  if (footerMount) footerMount.appendChild(createFooter());

  // 2. Parse URL Parameters
  const urlParams = new URLSearchParams(window.location.search);
  const productId = urlParams.get('id') || urlParams.get('slug') || 'mc-jeans-001';

  // 3. Query Product
  const product = getProductById(productId);

  const pdpMainContent = document.getElementById('pdp-main-content');
  const pdpLayoutMount = document.getElementById('pdp-layout-mount');

  // Handle Missing / Unknown Product State
  if (!product) {
    if (pdpMainContent) {
      pdpMainContent.innerHTML = `
        <div class="mc-empty-state" style="margin-top: 3rem; margin-bottom: 3rem;">
          <div style="font-size: 3rem; margin-bottom: 0.5rem;">🛍️</div>
          <h2 class="text-h2">Product Not Found</h2>
          <p class="text-body" style="max-width: 450px; color: var(--color-text-secondary);">
            The product you requested could not be found or may have been removed from our catalog.
          </p>
          <a href="/shop.html" class="mc-btn mc-btn-primary mc-btn-md" style="margin-top: 1rem;">
            Return to Shop
          </a>
        </div>
      `;
    }
    return;
  }

  // Set Page Title
  document.title = `${product.name} — MEN'S CHOICE`;

  // 4. Update Breadcrumb
  const bcCategory = document.getElementById('pdp-bc-category');
  const bcTitle = document.getElementById('pdp-bc-title');
  if (bcCategory) {
    bcCategory.textContent = product.category;
    bcCategory.href = `/shop.html?category=${encodeURIComponent(product.category)}`;
  }
  if (bcTitle) bcTitle.textContent = product.name;

  // 5. Gallery Images
  const gallery = product.gallery || [
    { type: 'front', label: 'Front View', url: product.images.front },
    { type: 'back', label: 'Back View', url: product.images.back },
    { type: 'side', label: 'Side Profile', url: product.images.side },
    { type: 'detail', label: 'Detail & Texture', url: product.images.detail }
  ];

  // Selected Options State
  let selectedSize = '';
  let selectedColor = product.colors ? product.colors[0] : 'Blue';
  let quantity = 1;

  // Render Star Rating SVG
  const fullStars = Math.floor(product.rating);
  let starsHtml = '';
  for (let i = 0; i < 5; i++) {
    starsHtml += getIcon('star', { size: 16, className: i < fullStars ? 'mc-star-filled' : 'mc-star-empty' });
  }

  // Badges
  let badgeHtml = '';
  if (product.badge) {
    let badgeClass = 'mc-badge-new';
    if (product.badge === 'SALE') badgeClass = 'mc-badge-sale';
    if (product.badge === 'BEST SELLER') badgeClass = 'mc-badge-bestseller';
    if (product.badge === 'OUT OF STOCK') badgeClass = 'mc-badge-out-of-stock';
    badgeHtml += `<span class="mc-badge ${badgeClass}">${product.badge}</span>`;
  }

  // Size Options (Jeans: 28, 30, 32, 34, 36, 38)
  const availableSizes = product.sizes || ['28', '30', '32', '34', '36', '38'];

  // Color Swatches
  const colorSwatchesHtml = (product.colors || ['Blue']).map((col, idx) => {
    const hex = product.colorHexes ? (product.colorHexes[idx] || '#111') : '#111';
    return `
      <button type="button" class="mc-pdp-color-swatch ${idx === 0 ? 'is-selected' : ''}" 
        style="background-color: ${hex};" 
        title="${col}" 
        data-color="${col}"
        aria-label="Color ${col}">
      </button>
    `;
  }).join('');

  // 6. Build Main PDP Layout HTML
  pdpLayoutMount.innerHTML = `
    <div class="mc-pdp-layout">
      <!-- Left Column: Image Gallery -->
      <div class="mc-pdp-gallery">
        <div class="mc-pdp-main-image-wrap" id="pdp-main-img-wrap">
          <div class="mc-pdp-badges">
            ${badgeHtml}
          </div>
          <img src="${gallery[0].url}" alt="${product.name}" id="pdp-main-img" class="mc-pdp-main-image" />
          <div class="mc-pdp-zoom-badge">
            ${getIcon('eye', { size: 14 })}
            Click to Zoom
          </div>
        </div>

        <div class="mc-pdp-thumbs-row" id="pdp-thumbs-row" role="tablist" aria-label="Product Thumbnails">
          ${gallery.map((item, idx) => `
            <button type="button" class="mc-pdp-thumb-btn ${idx === 0 ? 'is-active' : ''}" 
              data-img-url="${item.url}" 
              data-index="${idx}"
              title="${item.label}"
              aria-label="${item.label}">
              <img src="${item.url}" alt="${item.label}" />
            </button>
          `).join('')}
        </div>
      </div>

      <!-- Right Column: Product Info & Actions -->
      <div class="mc-pdp-info">
        <div class="mc-pdp-meta-top">
          <div class="mc-pdp-cat-fit">
            <span class="mc-pdp-cat-tag">${product.category}</span>
            ${product.fit ? `<span class="mc-pdp-fit-tag">${product.fit}</span>` : ''}
          </div>
          <span class="mc-pdp-sku">${product.sku || 'SKU: MC-PROD-001'}</span>
        </div>

        <h1 class="mc-pdp-title">${product.name}</h1>

        <div class="mc-pdp-rating-row">
          <div class="mc-pdp-rating-stars">${starsHtml}</div>
          <span class="mc-pdp-rating-score">${product.rating.toFixed(1)}</span>
          <span class="mc-pdp-rating-link" id="pdp-reviews-jump-link">(${product.reviewCount} customer reviews)</span>
        </div>

        <div class="mc-pdp-pricing-block">
          <span class="mc-pdp-price-current">₹${product.currentPrice.toLocaleString('en-IN')}</span>
          ${product.originalPrice ? `<span class="mc-pdp-price-original">₹${product.originalPrice.toLocaleString('en-IN')}</span>` : ''}
          ${product.discountPercentage ? `<span class="mc-pdp-discount-badge">${product.discountPercentage}% OFF</span>` : ''}
        </div>

        <p class="mc-pdp-short-desc">${product.description || 'Premium menswear item crafted with meticulous attention to detail and long-lasting quality.'}</p>

        <!-- Color Selection -->
        <div class="mc-pdp-option-section">
          <div class="mc-pdp-option-header">
            <span class="mc-pdp-option-title">Color: <span id="pdp-selected-color-label" style="font-weight: 500; text-transform: none;">${selectedColor}</span></span>
          </div>
          <div class="mc-pdp-colors-row">
            ${colorSwatchesHtml}
          </div>
        </div>

        <!-- Size Selection -->
        <div class="mc-pdp-option-section">
          <div class="mc-pdp-option-header">
            <span class="mc-pdp-option-title">Select Size (Waist): <span id="pdp-selected-size-label" style="font-weight: 500; text-transform: none; color: var(--color-primary);">Select</span></span>
            <button type="button" class="mc-size-guide-btn" id="pdp-sizeguide-trigger">Size Guide</button>
          </div>
          <div class="mc-pdp-sizes-grid" id="pdp-sizes-grid">
            ${availableSizes.map(sz => `
              <button type="button" class="mc-pdp-size-btn" data-size="${sz}">
                ${sz}
              </button>
            `).join('')}
          </div>
          <div class="mc-pdp-validation-msg" id="pdp-size-validation">
            ${getIcon('close', { size: 14 })} Please select a size before adding to cart.
          </div>
        </div>

        <!-- Quantity & Purchase Actions -->
        <div class="mc-pdp-option-section" style="margin-top: 0.5rem;">
          <div style="display: flex; align-items: center; gap: 1rem;">
            <span class="mc-pdp-option-title">Quantity:</span>
            <div class="mc-pdp-qty-wrap">
              <button type="button" class="mc-pdp-qty-btn" id="qty-minus-btn" aria-label="Decrease quantity">-</button>
              <input type="text" id="qty-input" class="mc-pdp-qty-input" value="1" readonly />
              <button type="button" class="mc-pdp-qty-btn" id="qty-plus-btn" aria-label="Increase quantity">+</button>
            </div>
          </div>

          <div class="mc-pdp-actions-row">
            ${product.inStock ? `
              <button type="button" class="mc-btn mc-btn-primary mc-pdp-add-cart-btn" id="pdp-add-to-cart-btn">
                ${getIcon('shopping-bag', { size: 18 })}
                Add to Cart
              </button>
              <button type="button" class="mc-btn mc-btn-secondary mc-pdp-buy-now-btn" id="pdp-buy-now-btn">
                Buy Now
              </button>
            ` : `
              <button type="button" class="mc-btn mc-btn-primary mc-pdp-add-cart-btn" disabled>
                Out of Stock
              </button>
            `}
            <button type="button" class="mc-btn mc-btn-outline mc-pdp-wishlist-btn ${product.isWishlisted ? 'is-active' : ''}" id="pdp-wishlist-btn" aria-label="Wishlist">
              ${product.isWishlisted ? getIcon('heart-filled', { size: 20 }) : getIcon('heart', { size: 20 })}
            </button>
          </div>
        </div>

        <!-- PIN Code Delivery Checker -->
        <div class="mc-pdp-pincode-card">
          <div class="mc-pdp-pincode-label">
            ${getIcon('truck', { size: 16 })}
            Check Delivery Availability & Estimated Date
          </div>
          <div class="mc-pdp-pincode-input-row">
            <input type="text" id="pincode-input" class="mc-pdp-pincode-input" placeholder="Enter 6-digit Pincode (e.g. 560001)" maxlength="6" />
            <button type="button" id="pincode-check-btn" class="mc-btn mc-btn-outline mc-btn-sm">Check</button>
          </div>
          <div class="mc-pdp-pincode-result" id="pincode-result">Enter pincode to check delivery timeline & COD availability</div>
        </div>

        <!-- Trust Badges -->
        <div class="mc-pdp-trust-grid">
          <div class="mc-pdp-trust-item">
            ${getIcon('check', { size: 16 })} 100% Original Products
          </div>
          <div class="mc-pdp-trust-item">
            ${getIcon('return', { size: 16 })} 15-Day Doorstep Returns
          </div>
          <div class="mc-pdp-trust-item">
            ${getIcon('truck', { size: 16 })} Free Shipping Above ₹999
          </div>
          <div class="mc-pdp-trust-item">
            ${getIcon('secure-payment', { size: 16 })} 100% Encrypted Checkout
          </div>
        </div>
      </div>
    </div>
  `;

  // 7. Interactive Logic

  // A. Thumbnail Switching & Keyboard Navigation
  const mainImg = document.getElementById('pdp-main-img');
  const thumbBtns = document.querySelectorAll('.mc-pdp-thumb-btn');

  const setGalleryImage = (idx) => {
    thumbBtns.forEach(b => b.classList.remove('is-active'));
    if (thumbBtns[idx]) {
      thumbBtns[idx].classList.add('is-active');
      mainImg.src = gallery[idx].url;
      mainImg.alt = `${product.name} - ${gallery[idx].label}`;
    }
  };

  thumbBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => setGalleryImage(idx));
    btn.addEventListener('mouseenter', () => setGalleryImage(idx));
  });

  // B. Lightbox Fullscreen Preview
  const mainImgWrap = document.getElementById('pdp-main-img-wrap');
  const lightboxModal = document.getElementById('pdp-lightbox-modal');
  const lightboxImg = document.getElementById('pdp-lightbox-img');
  const lightboxCloseBtn = document.getElementById('lightbox-close-btn');

  if (lightboxCloseBtn) lightboxCloseBtn.innerHTML = getIcon('close', { size: 24 });

  const openLightbox = () => {
    if (lightboxModal && lightboxImg) {
      lightboxImg.src = mainImg.src;
      lightboxModal.classList.add('is-open');
      document.body.style.overflow = 'hidden';
    }
  };

  const closeLightbox = () => {
    if (lightboxModal) {
      lightboxModal.classList.remove('is-open');
      document.body.style.overflow = '';
    }
  };

  if (mainImgWrap) mainImgWrap.addEventListener('click', openLightbox);
  if (lightboxCloseBtn) lightboxCloseBtn.addEventListener('click', closeLightbox);
  if (lightboxModal) {
    lightboxModal.addEventListener('click', (e) => {
      if (e.target === lightboxModal) closeLightbox();
    });
  }

  // C. Color Swatch Selection
  const colorSwatches = document.querySelectorAll('.mc-pdp-color-swatch');
  const colorLabel = document.getElementById('pdp-selected-color-label');
  colorSwatches.forEach(swatch => {
    swatch.addEventListener('click', () => {
      colorSwatches.forEach(s => s.classList.remove('is-selected'));
      swatch.classList.add('is-selected');
      selectedColor = swatch.dataset.color;
      if (colorLabel) colorLabel.textContent = selectedColor;
    });
  });

  // D. Size Selection
  const sizeBtns = document.querySelectorAll('.mc-pdp-size-btn');
  const sizeLabel = document.getElementById('pdp-selected-size-label');
  const sizeValidation = document.getElementById('pdp-size-validation');

  sizeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      sizeBtns.forEach(b => b.classList.remove('is-selected'));
      btn.classList.add('is-selected');
      selectedSize = btn.dataset.size;
      if (sizeLabel) sizeLabel.textContent = `Size ${selectedSize}`;
      if (sizeValidation) sizeValidation.classList.remove('is-visible');
    });
  });

  // E. Size Guide Modal
  const sizeGuideTrigger = document.getElementById('pdp-sizeguide-trigger');
  const sizeGuideModal = document.getElementById('pdp-sizeguide-modal');
  const sizeGuideCloseBtn = document.getElementById('sizeguide-close-btn');

  if (sizeGuideCloseBtn) sizeGuideCloseBtn.innerHTML = getIcon('close', { size: 20 });

  const openSizeGuide = () => {
    if (sizeGuideModal) {
      sizeGuideModal.classList.add('is-open');
      document.body.style.overflow = 'hidden';
    }
  };

  const closeSizeGuide = () => {
    if (sizeGuideModal) {
      sizeGuideModal.classList.remove('is-open');
      document.body.style.overflow = '';
    }
  };

  if (sizeGuideTrigger) sizeGuideTrigger.addEventListener('click', openSizeGuide);
  if (sizeGuideCloseBtn) sizeGuideCloseBtn.addEventListener('click', closeSizeGuide);
  if (sizeGuideModal) {
    sizeGuideModal.addEventListener('click', (e) => {
      if (e.target === sizeGuideModal) closeSizeGuide();
    });
  }

  // F. Quantity Selector
  const qtyMinusBtn = document.getElementById('qty-minus-btn');
  const qtyPlusBtn = document.getElementById('qty-plus-btn');
  const qtyInput = document.getElementById('qty-input');

  if (qtyMinusBtn && qtyPlusBtn && qtyInput) {
    qtyMinusBtn.addEventListener('click', () => {
      if (quantity > 1) {
        quantity--;
        qtyInput.value = quantity;
      }
    });
    qtyPlusBtn.addEventListener('click', () => {
      if (quantity < 10) {
        quantity++;
        qtyInput.value = quantity;
      }
    });
  }

  // G. Add to Cart & Buy Now Handlers with Validation
  const addToCartBtn = document.getElementById('pdp-add-to-cart-btn');
  const buyNowBtn = document.getElementById('pdp-buy-now-btn');

  const validatePurchase = () => {
    if (!selectedSize) {
      if (sizeValidation) sizeValidation.classList.add('is-visible');
      window.scrollTo({ top: document.getElementById('pdp-sizes-grid').offsetTop - 150, behavior: 'smooth' });
      return false;
    }
    return true;
  };

  if (addToCartBtn) {
    addToCartBtn.addEventListener('click', () => {
      if (!validatePurchase()) return;

      addToCart(product.id, selectedSize, selectedColor, quantity);
      showToast(`${product.name} (Size ${selectedSize}, Qty ${quantity}) added to cart!`, 'success');
      
      const origText = addToCartBtn.innerHTML;
      addToCartBtn.innerHTML = `${getIcon('check', { size: 18 })} Added to Cart`;
      addToCartBtn.classList.add('mc-btn-secondary');
      addToCartBtn.classList.remove('mc-btn-primary');
      setTimeout(() => {
        addToCartBtn.innerHTML = origText;
        addToCartBtn.classList.add('mc-btn-primary');
        addToCartBtn.classList.remove('mc-btn-secondary');
      }, 2000);
    });
  }

  if (buyNowBtn) {
    buyNowBtn.addEventListener('click', () => {
      if (!validatePurchase()) return;
      addToCart(product.id, selectedSize, selectedColor, quantity);
      window.location.href = '/cart.html';
    });
  }

  // H. Wishlist Handler
  const wishlistBtn = document.getElementById('pdp-wishlist-btn');
  if (wishlistBtn) {
    const isW = isWishlisted(product.id);
    wishlistBtn.classList.toggle('is-active', isW);
    wishlistBtn.innerHTML = isW 
      ? getIcon('heart-filled', { size: 20 }) 
      : getIcon('heart', { size: 20 });

    wishlistBtn.addEventListener('click', () => {
      const isNowW = toggleWishlist(product.id);
      wishlistBtn.classList.toggle('is-active', isNowW);
      wishlistBtn.innerHTML = isNowW 
        ? getIcon('heart-filled', { size: 20 }) 
        : getIcon('heart', { size: 20 });
      showToast(isNowW ? `${product.name} saved to Wishlist!` : 'Removed from Wishlist', 'info');
    });
  }

  // I. PIN Code Delivery Checker
  const pincodeInput = document.getElementById('pincode-input');
  const pincodeCheckBtn = document.getElementById('pincode-check-btn');
  const pincodeResult = document.getElementById('pincode-result');

  if (pincodeCheckBtn && pincodeInput && pincodeResult) {
    pincodeCheckBtn.addEventListener('click', () => {
      const pin = pincodeInput.value.trim();
      if (/^\d{6}$/.test(pin)) {
        pincodeResult.innerHTML = `<span style="color: var(--color-success); font-weight: 600;">✓ Delivering to ${pin}: Express Air Delivery in 2-3 business days. COD Available.</span>`;
      } else {
        pincodeResult.innerHTML = `<span style="color: var(--color-error);">Please enter a valid 6-digit Indian PIN code.</span>`;
      }
    });
  }

  // 8. Lower Details Tabs & Content Setup
  const pdpDetailsSection = document.getElementById('pdp-details-section');
  if (pdpDetailsSection) pdpDetailsSection.style.display = 'block';

  // Description Tab Content
  const fullDesc = document.getElementById('pdp-full-description');
  const fabricHighlights = document.getElementById('pdp-fabric-highlights');
  if (fullDesc) fullDesc.textContent = product.description || 'Premium menswear item crafted with long-staple cotton twill and tailored silhouette.';
  if (fabricHighlights) fabricHighlights.textContent = product.fabricDetails || '98% Cotton, 2% Spandex. Pre-shrunk with reinforced stress points and custom hardware.';

  // Specs Table
  const specsTable = document.getElementById('pdp-specs-table');
  if (specsTable) {
    const specs = product.specifications || [
      { label: 'Fit Type', value: product.fit || 'Regular Fit' },
      { label: 'Category', value: product.category },
      { label: 'Fabric', value: product.fabricDetails || '100% Premium Cotton' },
      { label: 'Closure', value: 'Button & Zip Fly' },
      { label: 'Care Instructions', value: 'Machine wash cold inside out' },
      { label: 'Country of Origin', value: 'India' }
    ];
    specsTable.innerHTML = specs.map(s => `
      <tr>
        <td>${s.label}</td>
        <td>${s.value}</td>
      </tr>
    `).join('');
  }

  // Reviews Tab Content
  const reviewsScore = document.getElementById('pdp-reviews-score');
  const reviewsStars = document.getElementById('pdp-reviews-stars');
  const reviewsCountLabel = document.getElementById('pdp-reviews-count-label');
  const reviewsList = document.getElementById('pdp-reviews-list');

  if (reviewsScore) reviewsScore.textContent = product.rating.toFixed(1);
  if (reviewsStars) reviewsStars.innerHTML = starsHtml;
  if (reviewsCountLabel) reviewsCountLabel.textContent = `Based on ${product.reviewCount} customer reviews`;

  if (reviewsList) {
    const sampleReviews = product.reviews || [
      { id: 'rev-1', author: 'Aarav Sharma', rating: 5, date: '12 May 2026', verified: true, title: 'Outstanding Fit & Texture', content: 'The denim quality exceeded my expectations. Heavy enough to hold structure but stretches comfortably around the waist and knees.' },
      { id: 'rev-2', author: 'Vikram Mehta', rating: 5, date: '28 April 2026', verified: true, title: 'Best jeans under ₹1500', content: 'Color stays dark after 4 washes. Stitching is clean and the fit tapers perfectly.' }
    ];

    reviewsList.innerHTML = sampleReviews.map(r => `
      <div class="mc-review-card">
        <div class="mc-review-header">
          <div class="mc-review-author">
            ${r.author}
            ${r.verified ? `<span class="mc-verified-badge">✓ Verified Buyer</span>` : ''}
          </div>
          <span class="mc-review-date">${r.date}</span>
        </div>
        <div class="mc-pdp-rating-stars">${getIcon('star', { size: 14, className: 'mc-star-filled' }).repeat(r.rating)}</div>
        <div class="mc-review-title">${r.title}</div>
        <p class="mc-review-content">${r.content}</p>
      </div>
    `).join('');
  }

  // Tab Switching Handler
  const tabBtns = document.querySelectorAll('.mc-pdp-tab-btn');
  const tabContents = document.querySelectorAll('.mc-pdp-tab-content');

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.dataset.tab;
      tabBtns.forEach(b => b.classList.remove('is-active'));
      tabContents.forEach(c => c.classList.remove('is-active'));
      btn.classList.add('is-active');
      const targetContent = document.getElementById(`tab-content-${targetTab}`);
      if (targetContent) targetContent.classList.add('is-active');
    });
  });

  // Jump to Reviews link in header
  const jumpReviewsLink = document.getElementById('pdp-reviews-jump-link');
  if (jumpReviewsLink) {
    jumpReviewsLink.addEventListener('click', () => {
      const reviewsTabBtn = document.getElementById('tab-btn-reviews');
      if (reviewsTabBtn) reviewsTabBtn.click();
      document.getElementById('pdp-details-section').scrollIntoView({ behavior: 'smooth' });
    });
  }

  // 9. Related Products Section
  const relatedSection = document.getElementById('pdp-related-section');
  const relatedGrid = document.getElementById('pdp-related-grid');

  if (relatedSection && relatedGrid) {
    const relatedProducts = getRelatedProducts(product, 4);
    if (relatedProducts.length > 0) {
      relatedSection.style.display = 'block';
      relatedGrid.innerHTML = '';
      relatedProducts.forEach(relProd => {
        const card = createProductCard(relProd);
        relatedGrid.appendChild(card);
      });
    }
  }

  // 10. Initialize Icons
  initIcons(document);
});
