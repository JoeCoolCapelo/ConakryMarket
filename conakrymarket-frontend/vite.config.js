import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // process.env ne contient pas le fichier .env : loadEnv le lit (préfixe '' pour accepter VITE_API_URL ou d'autres noms).
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    build: {
      rollupOptions: {
        output: {
          // React isolé pour que le chunk framer-motion (tiré par les seules pages plateforme) ne l'embarque pas,
          // sinon l'entrée de la vitrine l'importerait via ce chunk.
          manualChunks: (id) => {
            if (/node_modules[\/](react|react-dom|scheduler)[\/]/.test(id)) return 'react-vendor';
            if (/node_modules[\/](framer-motion|motion-dom|motion-utils)[\/]/.test(id)) return 'framer-motion';
            return undefined;
          },
        },
      },
    },
    server: {
      proxy: {
        '/api': {
          target: env.VITE_API_URL || 'http://localhost:5000',
          changeOrigin: true,
        },
      },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test/setup.js'],
    },
  };
});
