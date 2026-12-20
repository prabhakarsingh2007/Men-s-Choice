/**
 * MEN'S CHOICE — Decoupled Wishlist Service
 * Manages wishlist state in localStorage and notifies subscribers of changes.
 */

import { getProductById } from './product-service.js';

const WISHLIST_STORAGE_KEY = 'mens_choice_wishlist';
const wishlistListeners = [];

// Default initial wishlist IDs if empty (no fake mock products)
const DEFAULT_INITIAL_WISHLIST = [];

function loadRawWishlist() {
  try {
    const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(DEFAULT_INITIAL_WISHLIST));
      return DEFAULT_INITIAL_WISHLIST;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cleaned = parsed.filter(id => !/^mc-/i.test(String(id || '')));
    if (cleaned.length !== parsed.length) {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(cleaned));
    }
    return cleaned;
  } catch (err) {
    console.error('Failed to load wishlist from localStorage:', err);
    return DEFAULT_INITIAL_WISHLIST;
  }
}

function saveRawWishlist(wishlistIds) {
  try {
    localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
  } catch (err) {
    console.error('Failed to save wishlist to localStorage:', err);
  }
  notifyWishlistListeners();
}

function notifyWishlistListeners() {
  const totals = getWishlistTotals();
  wishlistListeners.forEach(cb => {
    try {
      cb(totals);
    } catch (e) {
      console.error('Error in wishlist listener:', e);
    }
  });
}

export function onWishlistChange(callback) {
  if (typeof callback === 'function') {
    wishlistListeners.push(callback);
    callback(getWishlistTotals());
  }
}

export function getWishlistItems() {
  const ids = loadRawWishlist();
  const products = [];
  ids.forEach(id => {
    const prod = getProductById(id);
    if (prod) {
      products.push({ ...prod, isWishlisted: true });
    }
  });
  return products;
}

export function getWishlist() {
  return getWishlistItems();
}


export function isWishlisted(productId) {
  const ids = loadRawWishlist();
  return ids.includes(productId);
}

export function toggleWishlist(productId) {
  const ids = loadRawWishlist();
  const index = ids.indexOf(productId);
  let status = false;

  if (index > -1) {
    ids.splice(index, 1);
    status = false;
  } else {
    ids.push(productId);
    status = true;
  }

  saveRawWishlist(ids);
  return status;
}

export function removeFromWishlist(productId) {
  const ids = loadRawWishlist().filter(id => id !== productId);
  saveRawWishlist(ids);
}

export function getWishlistTotals() {
  const items = getWishlistItems();
  return {
    items,
    count: items.length
  };
}
