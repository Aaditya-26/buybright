import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import http from 'http';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Checks if a candidate local port is responding with the BuyBright API
 */
function checkPortResponding(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/health`, { timeout: 500 }, (res) => {
      resolve(Boolean(res.statusCode === 200));
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}

/**
 * Automatically & dynamically resolves the active backend URL:
 */
async function resolveBackendUrl(configuredUrl, configuredPort) {
  if (configuredUrl && configuredUrl.trim()) {
    return configuredUrl.trim();
  }
  if (configuredPort) {
    return `http://127.0.0.1:${configuredPort}`;
  }

  const candidatePorts = [8001, 8000, 8080, 8002];
  for (const port of candidatePorts) {
    if (await checkPortResponding(port)) {
      console.log(`\x1b[36m[vite-proxy] Auto-detected BuyBright backend at: http://127.0.0.1:${port}\x1b[0m`);
      return `http://127.0.0.1:${port}`;
    }
  }

  return 'http://127.0.0.1:8001';
}

// https://vite.dev/config/
export default defineConfig(async ({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const explicitBackendUrl = env.VITE_BACKEND_URL || env.BACKEND_URL || process.env.VITE_BACKEND_URL || process.env.BACKEND_URL;
  const explicitBackendPort = env.VITE_BACKEND_PORT || env.BACKEND_PORT || process.env.VITE_BACKEND_PORT || process.env.BACKEND_PORT;

  const backendTarget = await resolveBackendUrl(explicitBackendUrl, explicitBackendPort);

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    css: {
      preprocessorOptions: {
        scss: {
          api: 'modern-compiler',
          silenceDeprecations: [
            'import',
            'global-builtin',
            'color-functions',
            'if-function',
            'legacy-js-api',
          ],
        },
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('highcharts')) {
                return 'highcharts-vendor';
              }
              if (id.includes('react') || id.includes('react-dom') || id.includes('react-router-dom')) {
                return 'react-vendor';
              }
              if (id.includes('lucide-react')) {
                return 'icons-vendor';
              }
              return 'vendor';
            }
          },
        },
      },
      chunkSizeWarningLimit: 1500,
      cssCodeSplit: true,
      minify: 'esbuild',
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-router-dom',
      ],
    },
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: backendTarget,
          changeOrigin: true,
          secure: false,
        },
        '/auth': {
          target: backendTarget,
          changeOrigin: true,
          secure: false,
        },
        '/health': {
          target: backendTarget,
          changeOrigin: true,
          secure: false,
        },
        '/categories': {
          target: backendTarget,
          changeOrigin: true,
          secure: false,
          bypass(req) {
            if (req.headers.accept && req.headers.accept.includes('text/html')) return '/index.html';
          },
        },
        '/products': {
          target: backendTarget,
          changeOrigin: true,
          secure: false,
          bypass(req) {
            if (req.headers.accept && req.headers.accept.includes('text/html')) return '/index.html';
          },
        },
        '/cart': {
          target: backendTarget,
          changeOrigin: true,
          secure: false,
          bypass(req) {
            if (req.headers.accept && req.headers.accept.includes('text/html')) return '/index.html';
          },
        },
        '/checkout': {
          target: backendTarget,
          changeOrigin: true,
          secure: false,
          bypass(req) {
            if (req.headers.accept && req.headers.accept.includes('text/html')) return '/index.html';
          },
        },
        '/orders': {
          target: backendTarget,
          changeOrigin: true,
          secure: false,
          bypass(req) {
            if (req.headers.accept && req.headers.accept.includes('text/html')) return '/index.html';
          },
        },
        '/seller': {
          target: backendTarget,
          changeOrigin: true,
          secure: false,
          bypass(req) {
            if (req.headers.accept && req.headers.accept.includes('text/html')) return '/index.html';
          },
        },
        '/admin': {
          target: backendTarget,
          changeOrigin: true,
          secure: false,
          bypass(req) {
            if (req.headers.accept && req.headers.accept.includes('text/html')) return '/index.html';
          },
        },
        '/wallet': {
          target: backendTarget,
          changeOrigin: true,
          secure: false,
          bypass(req) {
            if (req.headers.accept && req.headers.accept.includes('text/html')) return '/index.html';
          },
        },
        '/media': {
          target: backendTarget,
          changeOrigin: true,
          secure: false,
        },
      },
    },
  };
});
