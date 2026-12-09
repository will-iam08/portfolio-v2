import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/')) {
            return id.endsWith('/three.module.js') ? 'three-renderer' : 'three-core'
          }
          if (id.includes('node_modules/motion') || id.includes('node_modules/lenis')) {
            return 'motion'
          }
        },
      },
    },
  },
})
