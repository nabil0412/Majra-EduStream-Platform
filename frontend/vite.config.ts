import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Local dev: forward /api to the Express backend, matching CloudFront in production.
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
})
