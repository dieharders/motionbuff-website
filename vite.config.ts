import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Cloudflare Web Analytics, in production builds only: not under the dev server, and not in a
// Vercel preview deployment, so local and preview visits stay out of the numbers. The prerender
// step copies the built index.html, so every prerendered route carries the beacon too.
function cloudflareAnalytics(token: string): Plugin {
  return {
    name: 'cloudflare-analytics',
    apply: (_, { command }) =>
      command === 'build' && (process.env.VERCEL_ENV ?? 'production') === 'production',
    transformIndexHtml: () => [
      {
        tag: 'script',
        attrs: {
          type: 'module',
          src: 'https://static.cloudflareinsights.com/beacon.min.js',
          'data-cf-beacon': JSON.stringify({ token }),
        },
        injectTo: 'body',
      },
    ],
  }
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    cloudflareAnalytics('2b5c4969b13841738235d24c8aa0cf84'),
  ],
  build: {
    // `scripts/prerender.mjs` reads dist/.vite/manifest.json to find the chunk each prerendered
    // route will lazy-load, and writes a `<link rel="modulepreload">` for it into that route's
    // HTML. Without the manifest the chunk's hashed filename is unknowable from outside the
    // build, and the preload would have to be guessed or dropped. See `preloadLinks` there.
    manifest: true,
    rollupOptions: {
      output: {
        // Split long-lived vendors into their own chunks so the app-code entry shrinks
        // and these stay cached across deploys (they change far less than app code).
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
})
