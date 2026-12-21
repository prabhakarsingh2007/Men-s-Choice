/**
 * MEN'S CHOICE — Decoupled Cart Service
 * Manages cart state in localStorage and notifies subscribers of changes.
 * Can be swapped with Django REST API cart endpoints later.
 */

import { getProductById, fetchProductByIdOrSlug, cacheProduct, resolveCanonicalSlug } from './product-service.js';

const CART_STORAGE_KEY = 'mens_choice_cart';
const cartListeners = [];

function buildProductSnapshot(product) {
  if (!product) return null;
  return {
    id: String(product.id || product.slug || ''),
    slug: product.slug || String(product.id || ''),
    name: product.name,
    category: product.category || 'Menswear',
    sku: product.sku || '',
    fit: product.fit || '',
    currentPrice: Number(product.currentPrice) || 0,
    originalPrice: Number(product.originalPrice) || Number(product.currentPrice) || 0,
    discountPercentage: Number(product.discountPercentage) || 0,
    badge: product.badge || '',
    inStock: product.inStock !== false,
    sizes: Array.isArray(product.sizes) ? product.sizes : ['32'],
    colors: Array.isArray(product.colors) ? product.colors : ['Standard'],
    images: product.images || { front: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80' },
  };
}

function loadRawCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cleaned = parsed.filter(item => item && (item.slug || item.productId || item.snapshot));
    if (cleaned.length !== parsed.length) {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cleaned));
    }
    return cleaned;
  } catch (err) {
    console.error('Failed to load cart from localStorage:', err);
    return [];
  }
}

function saveRawCart(cartItems) {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
  } catch (err) {
    console.error('Failed to save cart to localStorage:', err);
  }
  notifyCartListeners();
}

function notifyCartListeners() {
  const totals = getCartTotals();
  cartListeners.forEach(cb => {
    try {
      cb(totals);
    } catch (e) {
      console.error('Error in cart listener:', e);
    }
  });
}

export function onCartChange(callback) {
  if (typeof callback === 'function') {
    cartListeners.push(callback);
    // Initial call
    callback(getCartTotals());
  }
}

/**
 * Returns list of cart items enriched with full Product data.
 */
export function getCartItems() {
  const rawItems = loadRawCart();
  const resolvedItems = [];

  rawItems.forEach(item => {
    const product =
      getProductById(item.slug) ||
      getProductById(item.productId) ||
      (item.snapshot ? cacheProduct(item.snapshot) : null);

    if (product) {
      const slug = resolveCanonicalSlug(product.slug || item.slug || String(item.productId));
      resolvedItems.push({
        id: item.id,
        productId: product.id || item.productId,
        slug,
        size: item.size || '32',
        color: item.color || product.colors?.[0] || 'Standard',
        quantity: item.quantity || 1,
        product,
        subtotal: (product.currentPrice || 0) * (item.quantity || 1)
      });
    }
  });

  return resolvedItems;
}

/**
 * Add product variant to cart (accepts normalized Product object, slug, or ID)
 */
export function addToCart(productOrId, size = '32', color = 'Standard', quantity = 1) {
  let product = null;
  if (productOrId && typeof productOrId === 'object') {
    product = cacheProduct(productOrId);
  } else {
    product = getProductById(productOrId);
  }
  if (!product) return false;

  const rawItems = loadRawCart();
  const canonicalSlug = String(product.slug || product.id || productOrId).trim();
  const productId = String(product.id || canonicalSlug).trim();
  const selectedSize = size || (product.sizes ? product.sizes[0] : '32');
  const selectedColor = color && color !== 'Default' ? color : (product.colors ? product.colors[0] : 'Standard');
  const itemId = `${canonicalSlug}-${selectedSize}-${selectedColor}`.replace(/\s+/g, '-').toLowerCase();
  const qtyNum = Math.max(1, parseInt(quantity, 10) || 1);
  const snapshot = buildProductSnapshot(product);

  const existingIndex = rawItems.findIndex(i => i.id === itemId);

  if (existingIndex > -1) {
    rawItems[existingIndex].quantity += qtyNum;
    rawItems[existingIndex].slug = canonicalSlug;
    rawItems[existingIndex].productId = productId;
    rawItems[existingIndex].snapshot = snapshot;
  } else {
    rawItems.push({
      id: itemId,
      productId,
      slug: canonicalSlug,
      size: selectedSize,
      color: selectedColor,
      quantity: qtyNum,
      snapshot,
    });
  }

  saveRawCart(rawItems);
  return true;
}

/**
 * Update quantity for a specific cart line item
 */
export function updateCartQuantity(itemId, quantity) {
  let rawItems = loadRawCart();
  const newQty = parseInt(quantity, 10);

  if (isNaN(newQty) || newQty <= 0) {
    rawItems = rawItems.filter(i => i.id !== itemId);
  } else {
    const target = rawItems.find(i => i.id === itemId);
    if (target) {
      target.quantity = newQty;
    }
  }

  saveRawCart(rawItems);
}

/**
 * Remove line item from cart
 */
export function removeFromCart(itemId) {
  const rawItems = loadRawCart().filter(i => i.id !== itemId);
  saveRawCart(rawItems);
}

/**
 * Clear entire cart
 */
export function clearCart() {
  saveRawCart([]);
}

/**
 * Hydrate any raw cart entries that lack cached product data or snapshot (e.g. legacy numeric IDs).
 */
export async function hydrateCartItems() {
  const rawItems = loadRawCart();
  let updated = false;

  for (const item of rawItems) {
    const canonicalSlug = resolveCanonicalSlug(item.slug || item.snapshot?.slug || item.productId);
    const hasLegacySlugOrMockId =
      canonicalSlug !== String(item.slug || '').trim() ||
      (item.snapshot?.slug && canonicalSlug !== String(item.snapshot.slug).trim()) ||
      /^mc-/i.test(String(item.productId || ''));

    const existing = hasLegacySlugOrMockId ? null : (getProductById(canonicalSlug) || getProductById(item.productId));
    if (existing) {
      if (!item.snapshot || !item.slug || item.slug !== existing.slug) {
        item.slug = existing.slug || canonicalSlug;
        item.snapshot = buildProductSnapshot(existing);
        updated = true;
      }
      if (
        Array.isArray(existing.colors) &&
        existing.colors.length === 1 &&
        !existing.colors.some(c => c.toLowerCase() === String(item.color || '').toLowerCase())
      ) {
        item.color = existing.colors[0];
        updated = true;
      }
      continue;
    }

    const identifier = canonicalSlug || item.productId;
    if (!identifier) continue;

    const fetched = await fetchProductByIdOrSlug(identifier);
    if (fetched) {
      item.slug = fetched.slug || canonicalSlug;
      item.productId = String(fetched.id || item.productId);
      item.snapshot = buildProductSnapshot(fetched);
      if (
        Array.isArray(fetched.colors) &&
        fetched.colors.length === 1 &&
        !fetched.colors.some(c => c.toLowerCase() === String(item.color || '').toLowerCase())
      ) {
        item.color = fetched.colors[0];
      }
      updated = true;
    } else if (item.snapshot) {
      cacheProduct(item.snapshot);
    }
  }

  if (updated) {
    saveRawCart(rawItems);
  }
  return getCartItems();
}

/**
 * Get totals summary
 */
export function getCartTotals() {
  const items = getCartItems();
  const count = items.reduce((acc, item) => acc + item.quantity, 0);
  const subtotal = items.reduce((acc, item) => acc + item.subtotal, 0);

  return {
    items,
    count,
    subtotal
  };
}
