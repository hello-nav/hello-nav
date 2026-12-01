import path from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import GlobPlugin from 'vite-plugin-glob'

export default defineConfig({
  plugins: [react(), GlobPlugin()],
  resolve: {
    // Build the workspace model source together with the app so its imported
    // icons are emitted into this app's asset directory instead of Base64 JS.
    alias: {
      '@hello-nav/model': path.resolve(__dirname, 'packages/model/src/index.ts'),
    },
  },
  esbuild: {
    logOverride: {
      'this-is-undefined-in-esm': 'silent',
    },
  },
  build: {
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks: {
          model: [path.resolve(__dirname, 'packages/model/src/index.ts')],
          lib: ['react', 'react-dom', 'react-svg'],
        },
      },
    },
  },
})
