/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173);
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT ?? 8000);

export default defineConfig({
  plugins: [react()],
  server: {
    host: 'localhost',
    port: webPort,
    strictPort: true,
    proxy: {
      '/api': `http://127.0.0.1:${apiPort}`,
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
    // From Node 25, Node's own localStorage is on by default, and without a file it's undefined.
    // It would hide jsdom's, so the tests use the browser's storage as the app does.
    execArgv: ['--no-experimental-webstorage'],
    // A stray `.only` fails the run, so `npm test` never quietly skips tests.
    allowOnly: false,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      // main.tsx only mounts the app, which the end-to-end tests cover.
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx'],
      reporter: ['text-summary', ['text', { skipFull: true }]],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
});
