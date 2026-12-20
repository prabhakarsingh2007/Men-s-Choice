/**
 * MEN'S CHOICE — Product Details Page Controller
 */

import { getIcon, initIcons } from '../utils/icons.js';
import { createAnnouncementBar } from '../components/announcement-bar.js';
import { createNavbar } from '../components/navbar.js';
import { createFooter } from '../components/footer.js';
import { createProductCard } from '../components/product-card.js';
import { getProductById, getRelatedProducts } from '../services/product-service.js';
import { addToCart } from '../services/cart-service.js';
import { toggleWishlist, isWishlisted } from '../services/wishlist-service.js';
import { fetchWithAuth } from '../services/api.js';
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

      const added = addToCart(product.id, selectedSize, selectedColor, quantity);
      if (!added) {
        showToast('Could not add this product to cart. Please try again.', 'error');
        return;
      }
      showAddedToCartBar(product, { price: product.currentPrice });
      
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

  // Live Reviews Tab Content (Phase 11)
  const productIdentifier = product.slug || product.id;
  loadProductReviews(productIdentifier);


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

/* ==========================================================================
   LIVE PRODUCT REVIEWS & MODAL CONTROLLER (PHASE 11)
   ========================================================================== */
async function loadProductReviews(productIdentifier) {
  const reviewsScore = document.getElementById('pdp-reviews-score');
  const reviewsStars = document.getElementById('pdp-reviews-stars');
  const reviewsCountLabel = document.getElementById('pdp-reviews-count-label');
  const reviewsList = document.getElementById('pdp-reviews-list');
  const writeReviewBtn = document.getElementById('pdp-write-review-btn');

  if (!reviewsList) return;

  reviewsList.innerHTML = `<div style="padding: 2rem; text-align: center; color: var(--color-text-secondary);">Loading customer reviews...</div>`;

  try {
    const res = await fetchWithAuth(`/api/products/${productIdentifier}/reviews/`);
    if (!res.ok) {
      reviewsList.innerHTML = `<div style="padding: 1.5rem; text-align: center; color: var(--color-text-secondary);">Customer reviews unavailable.</div>`;
      return;
    }

    const data = await res.json();
    const summary = data.summary || { average_rating: 4.5, total_reviews: 0, breakdown: {5:0,4:0,3:0,2:0,1:0} };
    const reviews = data.reviews || [];
    const userReview = data.user_review;

    // Update Header Scores
    if (reviewsScore) reviewsScore.textContent = summary.average_rating.toFixed(1);
    if (reviewsStars) {
      const fullStars = Math.floor(summary.average_rating);
      let starsHtml = '';
      for (let i = 0; i < 5; i++) {
        starsHtml += getIcon('star', { size: 16, className: i < fullStars ? 'mc-star-filled' : 'mc-star-empty' });
      }
      reviewsStars.innerHTML = starsHtml;
    }
    if (reviewsCountLabel) reviewsCountLabel.textContent = `Based on ${summary.total_reviews} customer reviews`;

    // Render Write / Edit Review Button State
    if (writeReviewBtn) {
      if (userReview) {
        writeReviewBtn.textContent = 'Edit Your Review';
        writeReviewBtn.onclick = () => openReviewModal(productIdentifier, userReview);
      } else {
        writeReviewBtn.textContent = 'Write a Review';
        writeReviewBtn.onclick = () => openReviewModal(productIdentifier, null);
      }
    }

    // Render Rating Breakdown Progress Bars
    const total = summary.total_reviews || 1;
    let breakdownHtml = `
      <div class="mc-rating-breakdown-wrapper" style="margin-top: 1rem; margin-bottom: 1.5rem; border-top: 1px solid var(--color-border); padding-top: 1rem;">
        ${[5, 4, 3, 2, 1].map(stars => {
          const count = summary.breakdown ? (summary.breakdown[stars] || 0) : 0;
          const pct = Math.round((count / total) * 100);
          return `
            <div style="display: flex; align-items: center; gap: 0.5rem; font-size: 0.8rem; margin-bottom: 0.35rem; color: var(--color-text-secondary);">
              <span style="width: 28px; text-align: right; font-weight: 600;">${stars}★</span>
              <div style="flex: 1; background: var(--color-bg-soft); height: 8px; border-radius: 4px; overflow: hidden;">
                <div style="background: var(--color-primary); width: ${pct}%; height: 100%;"></div>
              </div>
              <span style="width: 32px; font-weight: 500;">${count}</span>
            </div>
          `;
        }).join('')}
      </div>
    `;

    // Render Reviews List
    if (reviews.length === 0) {
      reviewsList.innerHTML = breakdownHtml + `
        <div class="mc-empty-state" style="padding: 2rem; background: var(--color-bg-soft); border-radius: var(--radius-sm); text-align: center;">
          <div style="font-size: 2rem; margin-bottom: 0.5rem;">🌟</div>
          <h4 class="text-h4" style="margin-bottom: 0.25rem;">No customer reviews yet</h4>
          <p class="text-body" style="color: var(--color-text-secondary); font-size: 0.9rem;">Be the first customer to share your experience with this item!</p>
        </div>
      `;
      return;
    }

    reviewsList.innerHTML = breakdownHtml + reviews.map(r => {
      const dateStr = new Date(r.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
      let starIcons = '';
      for (let i = 0; i < 5; i++) {
        starIcons += getIcon('star', { size: 14, className: i < r.rating ? 'mc-star-filled' : 'mc-star-empty' });
      }

      return `
        <div class="mc-review-card" data-id="${r.id}" style="padding: 1.25rem; background: var(--color-bg-soft); border-radius: var(--radius-sm); margin-bottom: 1rem; border: 1px solid var(--color-border);">
          <div class="mc-review-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
            <div class="mc-review-author" style="font-weight: 700; display: flex; align-items: center; gap: 0.5rem;">
              <span>${r.user_name}</span>
              ${r.is_verified_purchase ? `<span class="mc-verified-badge" style="background: rgba(22, 163, 74, 0.1); color: var(--color-success); font-size: 0.7rem; font-weight: 700; padding: 0.15rem 0.45rem; border-radius: 4px;">✓ Verified Buyer</span>` : ''}
            </div>
            <span class="mc-review-date" style="font-size: 0.775rem; color: var(--color-text-secondary);">${dateStr}</span>
          </div>
          <div class="mc-pdp-rating-stars" style="margin-bottom: 0.5rem;">${starIcons}</div>
          ${r.title ? `<div class="mc-review-title" style="font-weight: 700; font-size: 0.95rem; margin-bottom: 0.35rem; color: var(--color-text-primary);">${r.title}</div>` : ''}
          <p class="mc-review-content" style="color: var(--color-text-secondary); font-size: 0.9rem; line-height: 1.6;">${r.comment}</p>

          ${r.is_mine ? `
            <div style="display: flex; gap: 0.5rem; margin-top: 0.75rem; border-top: 1px dashed var(--color-border); padding-top: 0.5rem;">
              <button type="button" class="mc-btn mc-btn-secondary mc-btn-sm btn-edit-my-review" data-id="${r.id}">Edit Review</button>
              <button type="button" class="mc-btn mc-btn-outline mc-btn-sm btn-delete-my-review" data-id="${r.id}" style="color: var(--color-error); border-color: var(--color-error);">Delete</button>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');

    // Bind Edit/Delete buttons
    document.querySelectorAll('.btn-edit-my-review').forEach(btn => {
      btn.onclick = () => openReviewModal(productIdentifier, userReview);
    });

    document.querySelectorAll('.btn-delete-my-review').forEach(btn => {
      btn.onclick = async () => {
        if (!confirm('Are you sure you want to delete your review?')) return;
        const deleteRes = await fetchWithAuth(`/api/reviews/${btn.dataset.id}/`, { method: 'DELETE' });
        if (deleteRes.ok) {
          showToast('Review deleted successfully.', 'info');
          await loadProductReviews(productIdentifier);
        }
      };
    });

    initIcons(reviewsList);

  } catch (err) {
    console.error('Error loading product reviews:', err);
  }
}

async function openReviewModal(productIdentifier, existingReview = null) {
  // Check user session
  const authRes = await fetchWithAuth('/api/auth/profile/');
  if (!authRes.ok) {
    showToast('Please sign in to write a review.', 'info');
    setTimeout(() => {
      window.location.href = `/login.html?redirect=${encodeURIComponent(window.location.href)}`;
    }, 1000);
    return;
  }

  let selectedRating = existingReview ? existingReview.rating : 5;

  let modalMount = document.getElementById('review-modal-mount');
  if (!modalMount) {
    modalMount = document.createElement('div');
    modalMount.id = 'review-modal-mount';
    document.body.appendChild(modalMount);
  }

  modalMount.innerHTML = `
    <div class="mc-modal-overlay is-active" style="position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 1000; padding: 1rem;">
      <div class="mc-modal-content" style="background: var(--color-bg); max-width: 500px; width: 100%; border-radius: var(--radius-sm); padding: 1.5rem; box-shadow: 0 10px 30px rgba(0,0,0,0.3); border: 1px solid var(--color-border);">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; border-bottom: 1px solid var(--color-border); padding-bottom: 0.75rem;">
          <h3 class="text-h3" style="font-size: 1.25rem;">${existingReview ? 'Edit Your Review' : 'Write a Product Review'}</h3>
          <button type="button" id="close-rev-modal" style="background: none; border: none; font-size: 1.5rem; cursor: pointer; color: var(--color-text-secondary);">&times;</button>
        </div>

        <form id="pdp-review-form">
          <!-- Star Rating Selector -->
          <div style="margin-bottom: 1rem;">
            <label style="display: block; font-weight: 600; font-size: 0.875rem; margin-bottom: 0.35rem;">Overall Rating *</label>
            <div id="star-selector" style="display: flex; gap: 0.35rem; cursor: pointer;">
              ${[1, 2, 3, 4, 5].map(s => `
                <span class="star-pick" data-val="${s}" style="font-size: 1.5rem; color: ${s <= selectedRating ? '#EAB308' : '#D1D5DB'}; user-select: none;">★</span>
              `).join('')}
            </div>
          </div>

          <div style="margin-bottom: 1rem;">
            <label style="display: block; font-weight: 600; font-size: 0.875rem; margin-bottom: 0.35rem;">Review Title</label>
            <input type="text" id="rev-title" class="mc-input" placeholder="e.g. Excellent fit and premium fabric!" value="${existingReview ? (existingReview.title || '') : ''}" style="width: 100%;" />
          </div>

          <div style="margin-bottom: 1rem;">
            <label style="display: block; font-weight: 600; font-size: 0.875rem; margin-bottom: 0.35rem;">Review Details *</label>
            <textarea id="rev-comment" class="mc-textarea" rows="4" placeholder="Share your experience with fit, comfort, size, and material quality..." required style="width: 100%;">${existingReview ? existingReview.comment : ''}</textarea>
          </div>

          <div id="rev-form-error" style="color: var(--color-error); font-size: 0.85rem; margin-bottom: 0.75rem; display: none;"></div>

          <div style="display: flex; justify-content: flex-end; gap: 0.75rem;">
            <button type="button" class="mc-btn mc-btn-secondary mc-btn-sm" id="cancel-rev-modal">Cancel</button>
            <button type="submit" class="mc-btn mc-btn-primary mc-btn-sm">${existingReview ? 'Update Review' : 'Submit Review'}</button>
          </div>
        </form>
      </div>
    </div>
  `;

  // Close handlers
  const closeBtn = document.getElementById('close-rev-modal');
  const cancelBtn = document.getElementById('cancel-rev-modal');
  const closeModal = () => { modalMount.innerHTML = ''; };

  if (closeBtn) closeBtn.onclick = closeModal;
  if (cancelBtn) cancelBtn.onclick = closeModal;

  // Star Picker Interactions
  const starPicks = modalMount.querySelectorAll('.star-pick');
  starPicks.forEach(starEl => {
    starEl.addEventListener('click', (e) => {
      selectedRating = parseInt(e.currentTarget.dataset.val, 10);
      starPicks.forEach(s => {
        const val = parseInt(s.dataset.val, 10);
        s.style.color = val <= selectedRating ? '#EAB308' : '#D1D5DB';
      });
    });
  });

  // Form Submission
  const form = document.getElementById('pdp-review-form');
  form.onsubmit = async (e) => {
    e.preventDefault();
    const errDiv = document.getElementById('rev-form-error');
    errDiv.style.display = 'none';

    const title = document.getElementById('rev-title').value.trim();
    const comment = document.getElementById('rev-comment').value.trim();

    if (!comment) {
      errDiv.textContent = 'Please write a review comment.';
      errDiv.style.display = 'block';
      return;
    }

    const payload = { rating: selectedRating, title, comment };
    const url = existingReview ? `/api/reviews/${existingReview.id}/` : `/api/products/${productIdentifier}/reviews/`;
    const method = existingReview ? 'PATCH' : 'POST';

    const res = await fetchWithAuth(url, {
      method,
      body: JSON.stringify(payload)
    });

    const resData = await res.json();
    if (res.ok) {
      showToast(existingReview ? 'Review updated successfully.' : 'Review submitted successfully!', 'success');
      closeModal();
      await loadProductReviews(productIdentifier);
    } else {
      errDiv.textContent = resData.message || 'Failed to submit review.';
      errDiv.style.display = 'block';
    }
  };
}

