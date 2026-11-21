import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Tauri dev integration: fixed port + strictPort so the Rust shell can attach,
// and env vars provided by the tauri CLI when present.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    watch: {
      // cargo writes target/**/...exe during `tauri dev`; chokidar's watch on
      // those files fails with EBUSY on Windows and kills the dev server.
      ignored: ['**/src-tauri/target/**'],
    },
  },
  envPrefix: ['VITE_', 'TAURI_ENV_'],
  build: {
    target: 'chrome110',
    minify: 'esbuild',
    sourcemap: true,
  },
});
