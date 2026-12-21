/**
 * MEN'S CHOICE — Decoupled Wishlist Service
 * Manages wishlist state in localStorage and notifies subscribers of changes.
 */

import { getProductById, fetchProductByIdOrSlug, cacheProduct } from './product-service.js';

const WISHLIST_STORAGE_KEY = 'mens_choice_wishlist';
const wishlistListeners = [];

// Default initial wishlist IDs if empty (no fake mock products)
const DEFAULT_INITIAL_WISHLIST = [];

function normalizeWishlistEntry(entry) {
  if (!entry) return null;
  if (typeof entry === 'string' || typeof entry === 'number') {
    const val = String(entry).trim();
    if (!val) return null;
    return { key: val.toLowerCase(), id: val, slug: val, snapshot: null };
  }
  if (typeof entry === 'object') {
    const slug = String(entry.slug || '').trim();
    const id = String(entry.id || '').trim();
    const rawKey = slug || id;
    if (!rawKey) return null;
    return { key: rawKey.toLowerCase(), id: id || slug, slug: slug || id, snapshot: entry.snapshot || null };
  }
  return null;
}

function loadRawWishlist() {
  try {
    const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(DEFAULT_INITIAL_WISHLIST));
      return DEFAULT_INITIAL_WISHLIST;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cleaned = parsed.map(normalizeWishlistEntry).filter(Boolean);
    if (cleaned.length !== parsed.length) {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(cleaned));
    }
    return cleaned;
  } catch (err) {
    console.error('Failed to load wishlist from localStorage:', err);
    return DEFAULT_INITIAL_WISHLIST;
  }
}

function saveRawWishlist(wishlistEntries) {
  try {
    localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistEntries));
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

function entryMatchesProduct(entry, productOrId) {
  if (!entry || !productOrId) return false;
  if (typeof productOrId === 'object') {
    const pid = String(productOrId.id || '').trim().toLowerCase();
    const pslug = String(productOrId.slug || '').trim().toLowerCase();
    return (
      (pslug && (entry.key === pslug || entry.slug.toLowerCase() === pslug || entry.id.toLowerCase() === pslug)) ||
      (pid && (entry.key === pid || entry.id.toLowerCase() === pid || entry.slug.toLowerCase() === pid))
    );
  }
  const target = String(productOrId).trim().toLowerCase();
  return entry.key === target || entry.slug.toLowerCase() === target || entry.id.toLowerCase() === target;
}

export function getWishlistItems() {
  const entries = loadRawWishlist();
  const products = [];
  entries.forEach(entry => {
    const prod =
      getProductById(entry.slug) ||
      getProductById(entry.id) ||
      (entry.snapshot ? cacheProduct(entry.snapshot) : null);
    if (prod) {
      products.push({ ...prod, isWishlisted: true });
    }
  });
  return products;
}

export function getWishlist() {
  return getWishlistItems();
}

export function isWishlisted(productOrId) {
  const entries = loadRawWishlist();
  return entries.some(entry => entryMatchesProduct(entry, productOrId));
}

export function toggleWishlist(productOrId) {
  const entries = loadRawWishlist();
  const index = entries.findIndex(entry => entryMatchesProduct(entry, productOrId));
  let status = false;

  if (index > -1) {
    entries.splice(index, 1);
    status = false;
  } else {
    let product = null;
    if (productOrId && typeof productOrId === 'object') {
      product = cacheProduct(productOrId);
    } else {
      product = getProductById(productOrId);
    }
    const slug = String(product?.slug || (typeof productOrId === 'string' ? productOrId : product?.id || '')).trim();
    const id = String(product?.id || slug).trim();
    if (!slug && !id) return false;
    entries.push({
      key: (slug || id).toLowerCase(),
      id,
      slug: slug || id,
      snapshot: product ? {
        id,
        slug: slug || id,
        name: product.name,
        category: product.category,
        currentPrice: product.currentPrice,
        originalPrice: product.originalPrice,
        discountPercentage: product.discountPercentage,
        rating: product.rating || 4.5,
        reviewCount: product.reviewCount || 0,
        badge: product.badge || '',
        inStock: product.inStock !== false,
        sizes: product.sizes || ['32'],
        colors: product.colors || ['Standard'],
        images: product.images,
      } : null,
    });
    status = true;
  }

  saveRawWishlist(entries);
  return status;
}

export function removeFromWishlist(productOrId) {
  const entries = loadRawWishlist().filter(entry => !entryMatchesProduct(entry, productOrId));
  saveRawWishlist(entries);
}

export async function hydrateWishlistItems() {
  const entries = loadRawWishlist();
  let updated = false;
  for (const entry of entries) {
    if (getProductById(entry.slug) || getProductById(entry.id) || entry.snapshot) continue;
    const fetched = await fetchProductByIdOrSlug(entry.slug || entry.id);
    if (fetched) {
      entry.slug = fetched.slug || entry.slug;
      entry.id = String(fetched.id || entry.id);
      entry.snapshot = fetched;
      updated = true;
    }
  }
  if (updated) saveRawWishlist(entries);
  return getWishlistItems();
}

export function getWishlistTotals() {
  const items = getWishlistItems();
  return {
    items,
    count: items.length
  };
}
