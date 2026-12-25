import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Check, Info, X } from 'lucide-react';
import {
  checkAuthStatus,
  getCurrentUser,
  onAuthChange,
} from '../js/services/auth-service.js';
import {
  addToCart as serviceAddToCart,
  clearCart as serviceClearCart,
  getCartTotals,
  hydrateCartItems,
  onCartChange,
  removeFromCart as serviceRemoveFromCart,
  updateCartQuantity as serviceUpdateCartQuantity,
} from '../js/services/cart-service.js';
import {
  getWishlistTotals,
  hydrateWishlistItems,
  isWishlisted as serviceIsWishlisted,
  onWishlistChange,
  removeFromWishlist as serviceRemoveFromWishlist,
  toggleWishlist as serviceToggleWishlist,
} from '../js/services/wishlist-service.js';
import { trackAddToCart } from '../js/services/analytics.js';

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [user, setUser] = useState(() => getCurrentUser());
  const [authReady, setAuthReady] = useState(false);
  const [cart, setCart] = useState(() => getCartTotals());
  const [wishlist, setWishlist] = useState(() => getWishlistTotals());
  const [toasts, setToasts] = useState([]);
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [addedToCartInfo, setAddedToCartInfo] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  useEffect(() => {
    let mounted = true;
    onAuthChange((nextUser) => {
      if (mounted) setUser(nextUser);
    });
    onCartChange((nextCart) => {
      if (mounted) setCart(nextCart);
    });
    onWishlistChange((nextWishlist) => {
      if (mounted) setWishlist(nextWishlist);
    });

    (async () => {
      await checkAuthStatus();
      if (mounted) setAuthReady(true);
    })();

    (async () => {
      await Promise.all([hydrateCartItems(), hydrateWishlistItems()]);
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const addToCart = useCallback(
    (productOrId, size = '32', color = 'Standard', quantity = 1, showBar = false) => {
      const ok = serviceAddToCart(productOrId, size, color, quantity);
      if (ok && typeof productOrId === 'object' && productOrId) {
        const cleanColor = color && color !== 'Default' ? color : productOrId.colors?.[0] || 'Standard';
        const cleanSize = size || productOrId.sizes?.[0] || '32';
        trackAddToCart(productOrId, quantity, cleanSize, cleanColor);
        if (showBar) {
          setAddedToCartInfo({
            product: productOrId,
            size: cleanSize,
            color: cleanColor,
          });
        }
      }
      return ok;
    },
    []
  );

  const updateCartQuantity = useCallback((itemId, qty) => {
    serviceUpdateCartQuantity(itemId, qty);
  }, []);

  const removeFromCart = useCallback((itemId) => {
    serviceRemoveFromCart(itemId);
  }, []);

  const clearCart = useCallback(() => {
    serviceClearCart();
  }, []);

  const toggleWishlist = useCallback((productOrId) => {
    return serviceToggleWishlist(productOrId);
  }, []);

  const removeFromWishlist = useCallback((productOrId) => {
    serviceRemoveFromWishlist(productOrId);
  }, []);

  const isWishlisted = useCallback((productOrId) => {
    return serviceIsWishlisted(productOrId);
  }, []);

  const refreshAuth = useCallback(() => checkAuthStatus(true), []);
  const openQuickView = useCallback((product) => setQuickViewProduct(product), []);
  const closeQuickView = useCallback(() => setQuickViewProduct(null), []);
  const showAddedToCartBar = useCallback((info) => setAddedToCartInfo(info), []);
  const closeAddedToCartBar = useCallback(() => setAddedToCartInfo(null), []);

  const contextValue = useMemo(
    () => ({
      user,
      authReady,
      refreshAuth,
      cart,
      wishlist,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      toggleWishlist,
      removeFromWishlist,
      isWishlisted,
      showToast,
      quickViewProduct,
      openQuickView,
      closeQuickView,
      addedToCartInfo,
      showAddedToCartBar,
      closeAddedToCartBar,
    }),
    [
      user,
      authReady,
      refreshAuth,
      cart,
      wishlist,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      toggleWishlist,
      removeFromWishlist,
      isWishlisted,
      showToast,
      quickViewProduct,
      openQuickView,
      closeQuickView,
      addedToCartInfo,
      showAddedToCartBar,
      closeAddedToCartBar,
    ]
  );

  return (
    <StoreContext.Provider value={contextValue}>
      {children}

      {/* Global Toast Container */}
      <div className="fixed bottom-6 right-6 z-[3000] flex flex-col gap-2 pointer-events-none max-sm:left-4 max-sm:right-4 max-sm:bottom-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded bg-[#111111] text-white text-sm font-medium shadow-[0_12px_32px_rgba(0,0,0,0.12)] animate-[mcSlideUp_0.25s_ease-out] border-l-4 ${
              t.type === 'error'
                ? 'border-l-[#DC2626]'
                : t.type === 'info'
                ? 'border-l-[#9CA3AF]'
                : 'border-l-[#16A34A]'
            }`}
          >
            {t.type === 'error' ? (
              <X className="w-4 h-4 text-[#DC2626] shrink-0" />
            ) : t.type === 'info' ? (
              <Info className="w-4 h-4 text-[#9CA3AF] shrink-0" />
            ) : (
              <Check className="w-4 h-4 text-[#16A34A] shrink-0" />
            )}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return ctx;
}
