import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({ base: './', plugins: [react()], build: { rollupOptions: { input: { index: 'index.html', parent: 'parent.html' } }, target: 'es2022', chunkSizeWarningLimit: 1500 } })
