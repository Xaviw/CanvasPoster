import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  base: '/CanvasPoster/',
  build: {
    chunkSizeWarningLimit: 3000,
  },
  plugins: [vue()],
})
