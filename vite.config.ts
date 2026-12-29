import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 2000, target: 'es2022' },
  server: { port: 5151, proxy: { '/api': 'http://localhost:5152' } },
  test: { include: ['tests/*.test.ts'] },
});
