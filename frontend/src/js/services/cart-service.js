/**
 * MEN'S CHOICE — Decoupled Cart Service
 * Manages cart state in localStorage and notifies subscribers of changes.
 * Can be swapped with Django REST API cart endpoints later.
 */

import { getProductById } from './product-service.js';

const CART_STORAGE_KEY = 'mens_choice_cart';
const cartListeners = [];

function loadRawCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Purge legacy mock product IDs (e.g. 'mc-jeans-002') that do not exist in the backend catalog
    const cleaned = parsed.filter(item => item && item.productId && !/^mc-/i.test(String(item.productId)));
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
    const product = getProductById(item.productId);
    if (product) {
      resolvedItems.push({
        id: item.id,
        productId: item.productId,
        size: item.size || '32',
        color: item.color || product.colors[0] || 'Default',
        quantity: item.quantity || 1,
        product,
        subtotal: (product.currentPrice || 0) * (item.quantity || 1)
      });
    }
  });

  return resolvedItems;
}

/**
 * Add product variant to cart
 */
export function addToCart(productId, size = '32', color = 'Default', quantity = 1) {
  const product = getProductById(productId);
  if (!product) return false;

  const rawItems = loadRawCart();
  const selectedSize = size || (product.sizes ? product.sizes[0] : 'Free Size');
  const selectedColor = color || (product.colors ? product.colors[0] : 'Default');
  const itemId = `${productId}-${selectedSize}-${selectedColor}`.replace(/\s+/g, '-').toLowerCase();

  const existingIndex = rawItems.findIndex(i => i.id === itemId);

  if (existingIndex > -1) {
    rawItems[existingIndex].quantity += quantity;
  } else {
    rawItems.push({
      id: itemId,
      productId,
      size: selectedSize,
      color: selectedColor,
      quantity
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
