import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt', // See src/update.ts
      workbox: {
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallbackDenylist: [/^\/api\//],
      },
      manifest: {
        name: '2027 Life Planner',
        short_name: 'Planner',
        description: 'Habits, goals, plans and moods for 2027.',
        display: 'standalone',
        start_url: '/',
        background_color: '#dcd8f8',
        theme_color: '#dcd8f8',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  // Inlined fonts would need a looser Content-Security-Policy.
  build: { assetsInlineLimit: 0 },
  server: { proxy: { '/api': 'http://localhost:8787' } },
  test: { include: ['tests/unit/**/*.test.ts'] },
})
