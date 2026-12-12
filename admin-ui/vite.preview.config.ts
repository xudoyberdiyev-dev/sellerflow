import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Faqat ko'rgazma (soxta ma'lumot bilan) — `npx vite build -c vite.preview.config.ts`. Production build'ga ta'sir qilmaydi.
export default defineConfig({
  root: 'preview',
  base: './',
  plugins: [react()],
  build: { outDir: '../dist-preview', emptyOutDir: true, target: 'es2022', assetsInlineLimit: 0 },
})
