import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// VITE_BASE lets the site be served from a sub-path (e.g. GitHub Pages).
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [react()],
  build: { sourcemap: false },
})
