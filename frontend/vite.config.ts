import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    manifest: true,
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-motion': ['framer-motion', 'gsap'],
          'vendor-query': ['@tanstack/react-query', 'react-hook-form', 'zod'],
        },
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/wp-json': {
        target: 'http://127.0.0.1:4100',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://127.0.0.1:4100',
        changeOrigin: true,
      },
      '/ayuntra-sitemap.xml': {
        target: 'http://127.0.0.1:4100',
        changeOrigin: true,
      },
    },
  },
});
