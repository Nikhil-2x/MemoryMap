import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

/** One .env file at the repository root serves both the client and the server. */
const envDir = '..';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, envDir, '');
  return {
    envDir,
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      strictPort: true,
      // The browser sees one origin, so the session cookie works as in production.
      proxy: { '/api': `http://127.0.0.1:${env.PORT ?? '5050'}` },
    },
    // MapLibre is loaded only by pages that show a map.
    build: { chunkSizeWarningLimit: 1200 },
    test: {
      environment: 'jsdom',
      setupFiles: ['tests/setup.ts'],
      include: ['tests/**/*.test.{ts,tsx}'],
    },
  };
});
