/**
 * MEN'S CHOICE — Added to Cart Notification Bar
 * Flipkart-inspired bottom confirmation bar with thumbnail, price,
 * View Cart / Order Now actions, manual close, and 4s auto-dismiss.
 */

let barElement = null;
let autoHideTimer = null;
let removeTimer = null;

const AUTO_HIDE_MS = 4000;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getProductThumbnail(product) {
  if (!product) return '/src/assets/products/jeans-1.jpg';
  if (product.primary_image) return product.primary_image;
  if (product.images && typeof product.images.front === 'string') return product.images.front;
  if (Array.isArray(product.images) && product.images[0]?.image_url) return product.images[0].image_url;
  if (Array.isArray(product.gallery) && product.gallery[0]?.url) return product.gallery[0].url;
  return '/src/assets/products/jeans-1.jpg';
}

function getProductPrice(product, explicitPrice) {
  if (explicitPrice !== undefined && explicitPrice !== null && !Number.isNaN(Number(explicitPrice))) {
    return Number(explicitPrice);
  }
  const raw = product?.currentPrice ?? product?.price ?? 0;
  const parsed = Number(raw);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function ensureBarElement() {
  if (barElement && document.body.contains(barElement)) {
    return barElement;
  }

  barElement = document.createElement('div');
  barElement.id = 'mc-added-to-cart-bar';
  barElement.className = 'mc-atc-bar';
  barElement.setAttribute('role', 'status');
  barElement.setAttribute('aria-live', 'polite');
  barElement.setAttribute('aria-atomic', 'true');

  barElement.innerHTML = `
    <div class="relative flex flex-col items-stretch justify-between gap-2.5 sm:flex-row sm:items-center sm:gap-3.5">
      <div class="flex min-w-0 flex-1 items-center gap-3 pr-7 sm:pr-0">
        <span class="inline-flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-full bg-green-600 text-white" aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
        </span>
        <img class="h-12 w-11 shrink-0 rounded-md border border-green-200 bg-white object-cover" id="mc-atc-thumb" src="" alt="" />
        <div class="flex min-w-0 flex-col gap-0.5">
          <div class="text-xs font-bold leading-tight text-green-800 sm:text-[13px]">Added to Cart!</div>
          <div class="flex min-w-0 items-baseline gap-2">
            <span class="truncate text-sm font-semibold text-gray-900" id="mc-atc-name"></span>
            <span class="shrink-0 whitespace-nowrap text-sm font-bold text-green-700" id="mc-atc-price"></span>
          </div>
        </div>
      </div>
      <div class="flex w-full shrink-0 items-center gap-2 sm:w-auto">
        <a href="/cart.html" class="inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-md border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-900 transition hover:-translate-y-px hover:bg-gray-50 sm:flex-none sm:text-[13px]">View Cart</a>
        <a href="/checkout.html" class="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-md border border-blue-600 bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:-translate-y-px hover:bg-blue-700 sm:flex-none sm:text-[13px]">Order Now <span aria-hidden="true">&rarr;</span></a>
        <button type="button" class="absolute -top-0.5 -right-0.5 inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-green-800 transition hover:bg-green-600/15 sm:static" id="mc-atc-close" aria-label="Close notification">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>
    </div>
  `;

  const closeBtn = barElement.querySelector('#mc-atc-close');
  closeBtn.addEventListener('click', hideAddedToCartBar);

  const thumbEl = barElement.querySelector('#mc-atc-thumb');
  thumbEl.addEventListener('error', () => {
    thumbEl.src = '/src/assets/products/jeans-1.jpg';
  });

  document.body.appendChild(barElement);
  return barElement;
}

export function hideAddedToCartBar() {
  if (autoHideTimer) {
    clearTimeout(autoHideTimer);
    autoHideTimer = null;
  }
  if (!barElement) return;

  barElement.classList.remove('is-visible');
  if (removeTimer) clearTimeout(removeTimer);
  removeTimer = setTimeout(() => {
    if (barElement && !barElement.classList.contains('is-visible')) {
      barElement.classList.remove('is-mounted');
    }
  }, 260);
}

/**
 * Show or update the bottom "Added to Cart!" notification bar.
 * @param {object} product - Real product object added to cart
 * @param {object} [options]
 * @param {number} [options.price] - Optional selected unit price override
 * @param {number} [options.duration=4000] - Auto-dismiss delay in ms
 */
export function showAddedToCartBar(product, options = {}) {
  if (!product) return;

  const duration = options.duration ?? AUTO_HIDE_MS;
  const el = ensureBarElement();

  if (removeTimer) {
    clearTimeout(removeTimer);
    removeTimer = null;
  }
  if (autoHideTimer) {
    clearTimeout(autoHideTimer);
    autoHideTimer = null;
  }

  const thumbEl = el.querySelector('#mc-atc-thumb');
  const nameEl = el.querySelector('#mc-atc-name');
  const priceEl = el.querySelector('#mc-atc-price');

  const safeName = product.name || 'Product';
  const priceNum = getProductPrice(product, options.price);

  thumbEl.src = getProductThumbnail(product);
  thumbEl.alt = safeName;
  nameEl.innerHTML = escapeHtml(safeName);
  priceEl.textContent = `₹${priceNum.toLocaleString('en-IN')}`;

  el.classList.add('is-mounted');
  // Trigger slide-up transition cleanly on first show or subtle pulse on update
  if (el.classList.contains('is-visible')) {
    el.classList.remove('is-updated');
    void el.offsetWidth;
    el.classList.add('is-updated');
  } else {
    requestAnimationFrame(() => {
      el.classList.add('is-visible');
    });
  }

  autoHideTimer = setTimeout(hideAddedToCartBar, duration);
}
