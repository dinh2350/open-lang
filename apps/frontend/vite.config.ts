import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, '');
  return {
    plugins: [react()],
    resolve: {
      alias: { '@': path.resolve(import.meta.dirname, 'src') },
    },
    // Imported only when a lesson starts: found that late, the dev server would
    // reload the page and end the Conversation.
    // Pronunciada looks for its .wasm file beside its own module.
    optimizeDeps: {
      include: ['@interviewflowai/talking-avatar'],
      exclude: ['pronunciada'],
    },
    build: {
      rolldownOptions: {
        // Keeps `/*! @license */` comments in the minified bundle: the code
        // derived from LiveKit ships with the Apache-2.0 notice it needs.
        output: { comments: { legal: true } },
      },
    },
    server: {
      port: 5173,
      strictPort: true,
      // The browser sees one origin; /api goes to the backend.
      proxy: {
        '/api': {
          target: env.BACKEND_URL || 'http://localhost:3000',
          // Sends the browser's IP in X-Forwarded-For, which the backend
          // trusts from this host only, so rate limits count per browser.
          xfwd: true,
        },
      },
    },
  };
});
