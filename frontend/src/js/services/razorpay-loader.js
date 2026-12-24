let sdkPromise = null;

/**
 * Dynamically load the Razorpay Checkout SDK only when required by Checkout
 * or Order Confirmation payment flows. Safe to call repeatedly.
 */
export function loadRazorpaySdk(timeoutMs = 10000) {
  if (typeof window !== 'undefined' && typeof window.Razorpay === 'function') {
    return Promise.resolve(true);
  }
  if (typeof document === 'undefined') {
    return Promise.resolve(false);
  }
  if (sdkPromise) {
    return sdkPromise;
  }

  sdkPromise = new Promise((resolve) => {
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      if (typeof window.Razorpay === 'function') {
        resolve(true);
        return;
      }
      existing.addEventListener('load', () => resolve(typeof window.Razorpay === 'function'), { once: true });
      existing.addEventListener('error', () => {
        sdkPromise = null;
        resolve(false);
      }, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;

    const timer = setTimeout(() => {
      sdkPromise = null;
      resolve(typeof window.Razorpay === 'function');
    }, timeoutMs);

    script.onload = () => {
      clearTimeout(timer);
      const ready = typeof window.Razorpay === 'function';
      if (!ready) sdkPromise = null;
      resolve(ready);
    };
    script.onerror = () => {
      clearTimeout(timer);
      sdkPromise = null;
      resolve(false);
    };
    document.head.appendChild(script);
  });

  return sdkPromise;
}
