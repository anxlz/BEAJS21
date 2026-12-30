import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Tsconfig Path Aliases
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
  },
});
