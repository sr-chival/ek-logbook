import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json';

export default defineConfig({
  // relative base so the build works under https://<user>.github.io/ek-logbook/
  base: './',
  define: { __APP_VERSION__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ')) },
  plugins: [
    preact(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'icon-180.png'],
      manifest: {
        name: 'Logbook', short_name: 'Logbook', start_url: './', scope: './', display: 'standalone',
        background_color: '#000000', theme_color: '#000000',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        // precache the whole app (including the lazily loaded xlsx reader) so it runs with no connection
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,json}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: 'index.html',
        // a new version takes over by itself (used from the next app open), so iOS can never get stuck on an old one
        skipWaiting: true,
        clientsClaim: true,
      },
    }),
  ],
  server: { host: true },
  test: { include: ['tests/unit/**/*.test.ts'] },
} as any);
