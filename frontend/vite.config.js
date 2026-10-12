import { defineConfig } from 'vite';
import { resolve } from 'path';
import { fileURLToPath } from 'url';

const rootDir = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/media': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(rootDir, 'index.html'),
        home: resolve(rootDir, 'home.html'),
        designSystem: resolve(rootDir, 'design-system.html'),
        shop: resolve(rootDir, 'shop.html'),
        product: resolve(rootDir, 'product.html'),
        cart: resolve(rootDir, 'cart.html'),
        wishlist: resolve(rootDir, 'wishlist.html'),
        login: resolve(rootDir, 'login.html'),
        register: resolve(rootDir, 'register.html'),
        forgotPassword: resolve(rootDir, 'forgot-password.html'),
        account: resolve(rootDir, 'account.html'),
        checkout: resolve(rootDir, 'checkout.html'),
        orderConfirmation: resolve(rootDir, 'order-confirmation.html'),
        adminDashboard: resolve(rootDir, 'admin-dashboard.html'),
      },
    },
  },
});
