import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
export default defineConfig({ base: './', plugins: [preact()], build: { target: 'es2022', chunkSizeWarningLimit: 900 }, test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] } });
