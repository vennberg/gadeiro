import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// Em vk.ia.br o app fica num subcaminho; o servidor de publicação define BASE_PATH=/gadeiro/.
const base = process.env.BASE_PATH ?? '/'

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // .json é servido com o tipo certo em qualquer servidor; .webmanifest nem sempre
      manifestFilename: 'manifest.json',
      includeAssets: ['favicon.png', 'apple-touch-icon.png', 'marca.png'],
      workbox: { globPatterns: ['**/*.{js,css,html,png,woff2}'], navigateFallback: `${base}index.html` },
      manifest: {
        name: 'Gadeiro',
        short_name: 'Gadeiro',
        description: 'A inteligência de quem vive do gado.',
        lang: 'pt-BR',
        display: 'standalone',
        orientation: 'portrait',
        start_url: base,
        scope: base,
        theme_color: '#05402F',
        background_color: '#FFFFFF',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  server: { port: 5173 },
})
