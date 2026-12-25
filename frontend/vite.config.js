import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';
import http from 'http';

function seoTemplateCopyPlugin() {
  return {
    name: 'mens-choice-seo-template-copy',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      const builtHtml = path.join(distDir, 'index.html');
      const spaHtml = path.join(distDir, '_spa.html');
      const targetDir = path.resolve(process.cwd(), 'api');
      const targetFile = path.join(targetDir, '_template.html');
      if (fs.existsSync(builtHtml)) {
        fs.mkdirSync(targetDir, { recursive: true });
        fs.copyFileSync(builtHtml, targetFile);
        fs.copyFileSync(builtHtml, spaHtml);
        // Prevent Vercel static index.html from shadowing the / -> /api/seo?route=home rewrite
        if (process.env.VERCEL) {
          fs.unlinkSync(builtHtml);
        }
      }
    },
  };
}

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
    plugins: [react(), tailwindcss(), seoTemplateCopyPlugin()],
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'react-vendor',
                test: /node_modules[\\/](react|react-dom|react-router-dom|scheduler)[\\/]/,
                priority: 20,
              },
              {
                name: 'icons-vendor',
                test: /node_modules[\\/]lucide-react[\\/]/,
                priority: 15,
              },
            ],
          },
        },
      },
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-router-dom', 'lucide-react'],
    },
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
  };
});
