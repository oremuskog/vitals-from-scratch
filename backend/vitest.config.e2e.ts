import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: { globals: true, root: './', include: ['test/**/*.e2e-spec.ts'], testTimeout: 60000, hookTimeout: 120000, fileParallelism: false },
});