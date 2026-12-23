import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/server.ts'],
  format: 'esm',
  target: 'node22',
  clean: true,
  sourcemap: true,
  // The shared workspace is TypeScript source, so it is compiled into the bundle.
  noExternal: ['@memorymap/shared'],
});
