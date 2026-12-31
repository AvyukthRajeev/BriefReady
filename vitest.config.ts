import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    exclude: ['tests/app.spec.ts', 'tests/analyse-api.test.ts', 'node_modules/**'],
  },
});
