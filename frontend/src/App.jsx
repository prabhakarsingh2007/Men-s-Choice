import React, { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import NoIndex from './components/NoIndex.jsx';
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
import NotFoundPage from './pages/NotFoundPage.jsx';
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

function PrivatePage({ children }) {
  return (
    <>
      <NoIndex />
      {children}
    </>
  );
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

          <Route path="/cart" element={<Storefront><PrivatePage><CartPage /></PrivatePage></Storefront>} />
          <Route path="/cart.html" element={<Storefront><PrivatePage><CartPage /></PrivatePage></Storefront>} />

          <Route path="/wishlist" element={<Storefront><PrivatePage><WishlistPage /></PrivatePage></Storefront>} />
          <Route path="/wishlist.html" element={<Storefront><PrivatePage><WishlistPage /></PrivatePage></Storefront>} />

          <Route path="/login" element={<Storefront><PrivatePage><LoginPage /></PrivatePage></Storefront>} />
          <Route path="/login.html" element={<Storefront><PrivatePage><LoginPage /></PrivatePage></Storefront>} />

          <Route path="/register" element={<Storefront><PrivatePage><RegisterPage /></PrivatePage></Storefront>} />
          <Route path="/register.html" element={<Storefront><PrivatePage><RegisterPage /></PrivatePage></Storefront>} />

          <Route path="/forgot-password" element={<Storefront><PrivatePage><ForgotPasswordPage /></PrivatePage></Storefront>} />
          <Route path="/forgot-password.html" element={<Storefront><PrivatePage><ForgotPasswordPage /></PrivatePage></Storefront>} />

          <Route path="/account" element={<Storefront><PrivatePage><AccountPage /></PrivatePage></Storefront>} />
          <Route path="/account.html" element={<Storefront><PrivatePage><AccountPage /></PrivatePage></Storefront>} />

          <Route path="/checkout" element={<Storefront><PrivatePage><CheckoutPage /></PrivatePage></Storefront>} />
          <Route path="/checkout.html" element={<Storefront><PrivatePage><CheckoutPage /></PrivatePage></Storefront>} />

          <Route path="/order-confirmation" element={<Storefront><PrivatePage><OrderConfirmationPage /></PrivatePage></Storefront>} />
          <Route path="/order-confirmation.html" element={<Storefront><PrivatePage><OrderConfirmationPage /></PrivatePage></Storefront>} />

          <Route path="/design-system" element={<Storefront><PrivatePage><DesignSystemPage /></PrivatePage></Storefront>} />
          <Route path="/design-system.html" element={<Storefront><PrivatePage><DesignSystemPage /></PrivatePage></Storefront>} />

          <Route path="/admin-dashboard" element={<PrivatePage><AdminDashboardPage /></PrivatePage>} />
          <Route path="/admin-dashboard.html" element={<PrivatePage><AdminDashboardPage /></PrivatePage>} />

          <Route path="*" element={<Storefront><NotFoundPage /></Storefront>} />
        </Routes>
      </StoreProvider>
    </BrowserRouter>
  );
}
