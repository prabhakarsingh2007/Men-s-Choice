import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import StorefrontLayout from './components/StorefrontLayout.jsx';
import { StoreProvider } from './context/StoreContext.jsx';
import AccountPage from './pages/AccountPage.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';
import CartPage from './pages/CartPage.jsx';
import CheckoutPage from './pages/CheckoutPage.jsx';
import DesignSystemPage from './pages/DesignSystemPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import OrderConfirmationPage from './pages/OrderConfirmationPage.jsx';
import ProductPage from './pages/ProductPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ShopPage from './pages/ShopPage.jsx';
import WishlistPage from './pages/WishlistPage.jsx';

function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname, search]);
  return null;
}

function Storefront({ children }) {
  return <StorefrontLayout>{children}</StorefrontLayout>;
}

export default function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<Storefront><HomePage /></Storefront>} />
          <Route path="/home" element={<Storefront><HomePage /></Storefront>} />
          <Route path="/home.html" element={<Storefront><HomePage /></Storefront>} />
          <Route path="/index.html" element={<Storefront><HomePage /></Storefront>} />

          <Route path="/shop" element={<Storefront><ShopPage /></Storefront>} />
          <Route path="/shop.html" element={<Storefront><ShopPage /></Storefront>} />

          <Route path="/product" element={<Storefront><ProductPage /></Storefront>} />
          <Route path="/product.html" element={<Storefront><ProductPage /></Storefront>} />

          <Route path="/cart" element={<Storefront><CartPage /></Storefront>} />
          <Route path="/cart.html" element={<Storefront><CartPage /></Storefront>} />

          <Route path="/wishlist" element={<Storefront><WishlistPage /></Storefront>} />
          <Route path="/wishlist.html" element={<Storefront><WishlistPage /></Storefront>} />

          <Route path="/login" element={<Storefront><LoginPage /></Storefront>} />
          <Route path="/login.html" element={<Storefront><LoginPage /></Storefront>} />

          <Route path="/register" element={<Storefront><RegisterPage /></Storefront>} />
          <Route path="/register.html" element={<Storefront><RegisterPage /></Storefront>} />

          <Route path="/forgot-password" element={<Storefront><ForgotPasswordPage /></Storefront>} />
          <Route path="/forgot-password.html" element={<Storefront><ForgotPasswordPage /></Storefront>} />

          <Route path="/account" element={<Storefront><AccountPage /></Storefront>} />
          <Route path="/account.html" element={<Storefront><AccountPage /></Storefront>} />

          <Route path="/checkout" element={<Storefront><CheckoutPage /></Storefront>} />
          <Route path="/checkout.html" element={<Storefront><CheckoutPage /></Storefront>} />

          <Route path="/order-confirmation" element={<Storefront><OrderConfirmationPage /></Storefront>} />
          <Route path="/order-confirmation.html" element={<Storefront><OrderConfirmationPage /></Storefront>} />

          <Route path="/design-system" element={<Storefront><DesignSystemPage /></Storefront>} />
          <Route path="/design-system.html" element={<Storefront><DesignSystemPage /></Storefront>} />

          <Route path="/admin-dashboard" element={<AdminDashboardPage />} />
          <Route path="/admin-dashboard.html" element={<AdminDashboardPage />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </StoreProvider>
    </BrowserRouter>
  );
}
