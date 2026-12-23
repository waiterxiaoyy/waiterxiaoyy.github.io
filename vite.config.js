import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  server: { host: true },
  preview: { host: true },
  build: {
    target: 'es2022',
    assetsInlineLimit: 8192,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three']
        }
      }
    }
  }
})
