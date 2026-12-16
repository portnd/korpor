import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)), 'server-only': fileURLToPath(new URL('./tests/empty.ts', import.meta.url)) } },
  test: {
    fileParallelism: false,
    include: ['tests/**/*.test.ts'],
    testTimeout: 240_000,
    coverage: { include: ['src/engine/**', 'src/server/**'], reporter: ['text'], thresholds: { 'src/engine/**': { lines: 95, branches: 85 } } },
  },
});
