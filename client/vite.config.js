import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * `npm run phone` shows the built site to phones on the same Wi-Fi. The phone can't reach the
 * API on localhost, so the site asks for it at its own address and this passes it on.
 */
const phone = {
  build: { outDir: 'dist-phone' },
  preview: {
    host: true,
    port: 5174,
    strictPort: true,
    proxy: {
      '/api': { target: 'http://localhost:5000', headers: { origin: 'http://localhost:5173' } },
    },
  },
};

export default defineConfig(({ mode }) => {
  if (mode === 'phone') process.env.VITE_API_BASE_URL = '/api/v1';
  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      strictPort: true,
    },
    ...(mode === 'phone' && phone),
  };
});
