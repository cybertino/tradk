import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const packages = fileURLToPath(new URL('./packages/', import.meta.url));

export default defineConfig({
  resolve: {
    // Workspace packages from their sources, so tests don't need a build
    alias: [
      {
        find: /^@tradk\/([a-z-]+)\/([a-z/]+)$/,
        replacement: `${packages}$1/src/$2.ts`,
      },
      {
        find: /^@tradk\/([a-z-]+)$/,
        replacement: `${packages}$1/src/index.ts`,
      },
    ],
  },
  test: {
    include: ['{apps,packages}/*/test/**/*.test.{ts,tsx}'],
  },
});
