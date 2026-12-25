import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import NoIndex from './components/NoIndex.jsx';
import StorefrontLayout from './components/StorefrontLayout.jsx';
import { StoreProvider } from './context/StoreContext.jsx';
import { trackPageView } from './js/services/analytics.js';
import HomePage from './pages/HomePage.jsx';

const ShopPage = lazy(() => import('./pages/ShopPage.jsx'));
const ProductPage = lazy(() => import('./pages/ProductPage.jsx'));
const CartPage = lazy(() => import('./pages/CartPage.jsx'));
const WishlistPage = lazy(() => import('./pages/WishlistPage.jsx'));
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const RegisterPage = lazy(() => import('./pages/RegisterPage.jsx'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage.jsx'));
const AccountPage = lazy(() => import('./pages/AccountPage.jsx'));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage.jsx'));
const OrderConfirmationPage = lazy(() => import('./pages/OrderConfirmationPage.jsx'));
const DesignSystemPage = lazy(() => import('./pages/DesignSystemPage.jsx'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage.jsx'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.jsx'));

function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    trackPageView(`${pathname}${search}`, document.title);
  }, [pathname, search]);
  return null;
}

function GscVerificationMeta() {
  useEffect(() => {
    const token = String(import.meta.env.VITE_GOOGLE_SITE_VERIFICATION || '').trim();
    if (!token) return;
    let el = document.querySelector('meta[name="google-site-verification"]');
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute('name', 'google-site-verification');
      document.head.appendChild(el);
    }
    el.setAttribute('content', token);
  }, []);
  return null;
}

function Storefront({ children }) {
  return <StorefrontLayout>{children}</StorefrontLayout>;
}

function PrivatePage({ children }) {
  return (
    <>
      <NoIndex />
      {children}
    </>
  );
}

function LegacyRedirect({ to, preserveSearch = false }) {
  const location = useLocation();
  return <Navigate to={{ pathname: to, search: preserveSearch ? location.search : '' }} replace />;
}

function RouteFallback() {
  return (
    <div
      className="flex min-h-[65vh] items-center justify-center bg-white px-6 py-16 text-xs font-medium uppercase tracking-[0.14em] text-[#6B7280]"
      aria-busy="true"
    >
      Loading MEN&apos;S CHOICE...
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <GscVerificationMeta />
        <ScrollToTop />
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<Storefront><HomePage /></Storefront>} />
            <Route path="/home" element={<LegacyRedirect to="/" />} />
            <Route path="/home.html" element={<LegacyRedirect to="/" />} />
            <Route path="/index.html" element={<LegacyRedirect to="/" />} />

            <Route path="/shop" element={<Storefront><ShopPage /></Storefront>} />
            <Route path="/shop.html" element={<LegacyRedirect to="/shop" preserveSearch />} />

            <Route path="/product" element={<Storefront><ProductPage /></Storefront>} />
            <Route path="/product.html" element={<LegacyRedirect to="/product" preserveSearch />} />

            <Route path="/cart" element={<Storefront><PrivatePage><CartPage /></PrivatePage></Storefront>} />
            <Route path="/cart.html" element={<LegacyRedirect to="/cart" />} />

            <Route path="/wishlist" element={<Storefront><PrivatePage><WishlistPage /></PrivatePage></Storefront>} />
            <Route path="/wishlist.html" element={<LegacyRedirect to="/wishlist" />} />

            <Route path="/login" element={<Storefront><PrivatePage><LoginPage /></PrivatePage></Storefront>} />
            <Route path="/login.html" element={<LegacyRedirect to="/login" preserveSearch />} />

            <Route path="/register" element={<Storefront><PrivatePage><RegisterPage /></PrivatePage></Storefront>} />
            <Route path="/register.html" element={<LegacyRedirect to="/register" />} />

            <Route path="/forgot-password" element={<Storefront><PrivatePage><ForgotPasswordPage /></PrivatePage></Storefront>} />
            <Route path="/forgot-password.html" element={<LegacyRedirect to="/forgot-password" />} />

            <Route path="/account" element={<Storefront><PrivatePage><AccountPage /></PrivatePage></Storefront>} />
            <Route path="/account.html" element={<LegacyRedirect to="/account" preserveSearch />} />

            <Route path="/checkout" element={<Storefront><PrivatePage><CheckoutPage /></PrivatePage></Storefront>} />
            <Route path="/checkout.html" element={<LegacyRedirect to="/checkout" />} />

            <Route path="/order-confirmation" element={<Storefront><PrivatePage><OrderConfirmationPage /></PrivatePage></Storefront>} />
            <Route path="/order-confirmation.html" element={<LegacyRedirect to="/order-confirmation" preserveSearch />} />

            <Route path="/design-system" element={<Storefront><PrivatePage><DesignSystemPage /></PrivatePage></Storefront>} />
            <Route path="/design-system.html" element={<LegacyRedirect to="/design-system" />} />

            <Route path="/admin-dashboard" element={<PrivatePage><AdminDashboardPage /></PrivatePage>} />
            <Route path="/admin-dashboard.html" element={<LegacyRedirect to="/admin-dashboard" />} />

            <Route path="*" element={<Storefront><NotFoundPage /></Storefront>} />
          </Routes>
        </Suspense>
      </StoreProvider>
    </BrowserRouter>
  );
}
