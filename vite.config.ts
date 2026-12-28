import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/gomoku/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      manifest: {
        name: '灵弈',
        short_name: '灵弈',
        description: '纯离线策略五子棋 · 技能棋子、多连倍伤、秘宝构筑与无尽闯关',
        start_url: '/gomoku/',
        scope: '/gomoku/',
        display: 'standalone',
        background_color: '#0d1f19',
        theme_color: '#0d1f19',
        icons: [
          { src: '/gomoku/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/gomoku/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/gomoku/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,json,woff2}'],
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
      devOptions: { enabled: false },
    }),
  ],
});
