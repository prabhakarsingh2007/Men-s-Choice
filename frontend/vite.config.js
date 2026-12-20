import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import http from 'http';

const rootDir = fileURLToPath(new URL('.', import.meta.url));

function checkPort(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/api/categories/`, (res) => {
      resolve(res.statusCode < 500);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(500, () => {
      req.destroy();
      resolve(false);
    });
  });
}

export default defineConfig(async () => {
  let backendPort = process.env.VITE_BACKEND_PORT || process.env.BACKEND_PORT;
  if (!backendPort) {
    if (await checkPort(8585)) {
      backendPort = '8585';
    } else {
      backendPort = '8000';
    }
  }

  const backendTarget = `http://127.0.0.1:${backendPort}`;

  return {
    plugins: [tailwindcss()],
    server: {
      proxy: {
        '/api': {
          target: backendTarget,
          changeOrigin: true,
        },
        '/media': {
          target: backendTarget,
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
  };
});
