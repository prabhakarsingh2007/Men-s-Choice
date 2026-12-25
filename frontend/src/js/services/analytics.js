const GA_ID = String(import.meta.env.VITE_GA_MEASUREMENT_ID || '').trim();
const VALID_GA_ID = /^G-[A-Z0-9]+$/i.test(GA_ID) ? GA_ID : '';

let gaInitialized = false;
let lastTrackedPage = '';
const trackedViewItems = new Set();
const trackedCheckoutSessions = new Set();

export function isAnalyticsEnabled() {
  return Boolean(VALID_GA_ID);
}

export function getAnalyticsMeasurementIdStatus() {
  return {
    configured: Boolean(VALID_GA_ID),
    maskedId: VALID_GA_ID ? `${VALID_GA_ID.slice(0, 4)}••••${VALID_GA_ID.slice(-2)}` : '',
  };
}

function ensureGtag() {
  if (!VALID_GA_ID || typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
  }

  if (!gaInitialized) {
    gaInitialized = true;
    const existing = document.querySelector(`script[src*="googletagmanager.com/gtag/js?id=${encodeURIComponent(VALID_GA_ID)}"]`);
    if (!existing) {
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(VALID_GA_ID)}`;
      document.head.appendChild(script);
    }
    window.gtag('js', new Date());
    window.gtag('config', VALID_GA_ID, {
      send_page_view: false,
      anonymize_ip: true,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
  }

  return true;
}

function sanitizeTrackPath(rawPath) {
  if (!rawPath || typeof window === 'undefined') return '/';
  try {
    const parsed = new URL(rawPath, window.location.origin);
    // Strip any potentially sensitive parameters from analytics URLs
    ['email', 'phone', 'token', 'key', 'password', 'razorpay_payment_id', 'razorpay_signature'].forEach((k) => {
      parsed.searchParams.delete(k);
    });
    const qs = parsed.searchParams.toString();
    return qs ? `${parsed.pathname}?${qs}` : parsed.pathname;
  } catch (_) {
    return '/';
  }
}

function toGaItem(product, quantity = 1, variant = '') {
  if (!product) return null;
  const price = Number(product.currentPrice ?? product.price ?? product.unit_price ?? 0);
  return {
    item_id: String(product.sku || product.rawSku || product.slug || product.id || product.product_id || 'mc-item'),
    item_name: String(product.name || product.product_name || 'Product').slice(0, 120),
    item_category: String(product.category || product.category_name || 'Menswear'),
    item_variant: variant ? String(variant).slice(0, 60) : undefined,
    price: Number.isFinite(price) ? Number(price.toFixed(2)) : 0,
    quantity: Math.max(1, Number(quantity) || 1),
  };
}

export function trackPageView(pathWithSearch, title = '') {
  if (!ensureGtag()) return;
  const safePath = sanitizeTrackPath(pathWithSearch);
  if (safePath === lastTrackedPage) return;
  lastTrackedPage = safePath;
  window.gtag('event', 'page_view', {
    page_path: safePath,
    page_title: title || (typeof document !== 'undefined' ? document.title : ''),
  });
}

export function trackViewItem(product) {
  if (!ensureGtag() || !product) return;
  const key = String(product.slug || product.id || '');
  if (!key || trackedViewItems.has(key)) return;
  trackedViewItems.add(key);

  const item = toGaItem(product, 1);
  if (!item) return;
  window.gtag('event', 'view_item', {
    currency: 'INR',
    value: item.price,
    items: [item],
  });
}

export function trackAddToCart(product, quantity = 1, size = '', color = '') {
  if (!ensureGtag() || !product) return;
  const variant = [size, color].filter(Boolean).join(' / ');
  const item = toGaItem(product, quantity, variant);
  if (!item) return;
  window.gtag('event', 'add_to_cart', {
    currency: 'INR',
    value: Number((item.price * item.quantity).toFixed(2)),
    items: [item],
  });
}

export function trackBeginCheckout(cartItems = [], totalValue = 0) {
  if (!ensureGtag() || !Array.isArray(cartItems) || cartItems.length === 0) return;
  const items = cartItems
    .map((ci) => {
      const prod = ci.product || ci;
      const variant = [ci.size, ci.color].filter(Boolean).join(' / ');
      return toGaItem(prod, ci.quantity || 1, variant);
    })
    .filter(Boolean);
  if (items.length === 0) return;

  const signature = items.map((i) => `${i.item_id}:${i.quantity}`).join('|');
  if (trackedCheckoutSessions.has(signature)) return;
  trackedCheckoutSessions.add(signature);

  window.gtag('event', 'begin_checkout', {
    currency: 'INR',
    value: Number(Number(totalValue || 0).toFixed(2)),
    items,
  });
}

export function trackPurchase(order) {
  if (!ensureGtag() || !order || !order.order_number) return;
  // Strictly track verified paid orders only — never failed, cancelled, or unpaid attempts
  if (String(order.payment_status || '').toUpperCase() !== 'PAID') return;

  const orderId = String(order.order_number).trim();
  const storageKey = `mc_ga4_purchase_${orderId}`;
  try {
    if (window.sessionStorage?.getItem(storageKey) === '1' || window.localStorage?.getItem(storageKey) === '1') {
      return;
    }
  } catch (_) {}

  const items = (Array.isArray(order.items) ? order.items : [])
    .map((it) => toGaItem(it, it.quantity || 1, [it.size, it.color].filter(Boolean).join(' / ')))
    .filter(Boolean);

  window.gtag('event', 'purchase', {
    transaction_id: orderId,
    currency: 'INR',
    value: Number(Number(order.total_amount || 0).toFixed(2)),
    shipping: Number(Number(order.shipping_charge || 0).toFixed(2)),
    items,
  });

  try {
    window.sessionStorage?.setItem(storageKey, '1');
    window.localStorage?.setItem(storageKey, '1');
  } catch (_) {}
}
