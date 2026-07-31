import { resolve } from 'node:path'
import { defineConfig } from 'vite'

export default defineConfig({
  publicDir: false,
  build: {
    emptyOutDir: true,
    lib: {
      entry: resolve(import.meta.dirname, 'src/preview/runtime.ts'),
      formats: ['iife'],
      name: 'CanvasPosterPreview',
    },
    outDir: 'public/assets',
    rollupOptions: {
      output: {
        entryFileNames: 'preview-runtime.js',
      },
    },
  },
})
