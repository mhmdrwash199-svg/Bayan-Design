import { defineConfig } from '@playwright/test';

// ADR-008: plain-browser mode against the vite dev server (localhost:5173).
// The dev server must already be running (`pnpm dev` / `pnpm dev:web`).
export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  use: {
    baseURL: 'http://localhost:5173',
    viewport: { width: 1440, height: 900 },
  },
  reporter: [['list']],
});
