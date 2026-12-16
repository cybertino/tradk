import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const packages = fileURLToPath(new URL('./packages/', import.meta.url));

export default defineConfig({
  resolve: {
    // Workspace packages from their sources, so tests don't need a build
    alias: [
      { find: /^@tradk\/([a-z]+)\/internal$/, replacement: `${packages}$1/src/internal.ts` },
      { find: /^@tradk\/([a-z]+)$/, replacement: `${packages}$1/src/index.ts` },
    ],
  },
  test: {
    include: ['packages/*/test/**/*.test.ts'],
  },
});
