import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // three y react en chunks propios: bajan en paralelo con el chunk de
        // la app y quedan cacheados por separado (un cambio en el código de
        // la app no invalida los ~800 KB de three en el navegador del cliente)
        manualChunks: {
          three: ['three'],
          react: ['react', 'react-dom'],
        },
      },
    },
  },
})
