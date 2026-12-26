import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      globals: true,
      environment: 'node',
      include: ['tests/**/*.spec.ts'],
      coverage: {
        provider: 'v8',
        include: ['src/utils/**/*.ts'],
      },
    },
  }),
);
