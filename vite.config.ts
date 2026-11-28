import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

// Backend base URL used by the dev proxy. Override when the API is not on :8080
// (for example a remote staging host).
const proxyTarget = process.env.VITE_PROXY_TARGET ?? 'http://localhost:8080'
const mockVendorOffersTarget = process.env.VITE_MOCK_VENDOR_OFFERS_TARGET ?? 'http://localhost:8081'
const stripApiPrefix = (path: string) => path.replace(/^\/api/, '')

export default defineConfig({
  plugins: [react(), tailwindcss()],

  server: {
    host: '0.0.0.0',
    allowedHosts: ['.e2b.app'],

    proxy: {
      // Opt-in: route only the vendor offer API to `npm run mock:vendor` so the
      // product create/edit flow can be tested before the backend ships it.
      ...(process.env.VITE_MOCK_VENDOR_OFFERS === 'true'
        ? {
            '/api/vendor/offers': {
              target: mockVendorOffersTarget,
              changeOrigin: true,
              rewrite: stripApiPrefix,
            },
          }
        : {}),
      '/api': {
        target: proxyTarget,
        changeOrigin: true,
        rewrite: stripApiPrefix,
      },
    },
  },

  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
