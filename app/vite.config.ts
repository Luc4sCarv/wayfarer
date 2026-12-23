import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// base './' facilita embrulhar depois (Tauri carrega de arquivo local).
export default defineConfig({
  base: './',
  plugins: [svelte()],
  json: { stringify: true },
  server: { fs: { allow: ['..'] } },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
