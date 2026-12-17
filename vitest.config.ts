import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Kept as a SEPARATE config rather than a `test` block inside vite.config.ts: the site config
// pulls in the Tailwind plugin, the analytics beacon and manualChunks, none of which a test run
// should pay for or be perturbed by.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    // Globals on so test files read like the rest of the ecosystem (describe/it/expect with no
    // import ceremony). tsconfig.app.json opts into `vitest/globals` types to match.
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      exclude: ['node_modules/**', 'src/test/**', '**/*.d.ts'],
    },
  },
})
