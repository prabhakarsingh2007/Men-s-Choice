import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  plugins: [
    {
      name: 'root-storefront-route',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const pathname = req.url ? req.url.split('?')[0] : '';
          if (pathname === '/' || pathname === '/index.html') {
            const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
            req.url = '/home.html' + query;
          }
          next();
        });
      },
    },
  ],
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
        main: resolve(import.meta.dirname || __dirname, 'index.html'),
        home: resolve(import.meta.dirname || __dirname, 'home.html'),
        designSystem: resolve(import.meta.dirname || __dirname, 'design-system.html'),
        shop: resolve(import.meta.dirname || __dirname, 'shop.html'),
        product: resolve(import.meta.dirname || __dirname, 'product.html'),
        cart: resolve(import.meta.dirname || __dirname, 'cart.html'),
        wishlist: resolve(import.meta.dirname || __dirname, 'wishlist.html'),
        login: resolve(import.meta.dirname || __dirname, 'login.html'),
        register: resolve(import.meta.dirname || __dirname, 'register.html'),
        forgotPassword: resolve(import.meta.dirname || __dirname, 'forgot-password.html'),
        account: resolve(import.meta.dirname || __dirname, 'account.html'),
        checkout: resolve(import.meta.dirname || __dirname, 'checkout.html'),
        orderConfirmation: resolve(import.meta.dirname || __dirname, 'order-confirmation.html'),
        adminDashboard: resolve(import.meta.dirname || __dirname, 'admin-dashboard.html'),
      },
    },
  },
});
