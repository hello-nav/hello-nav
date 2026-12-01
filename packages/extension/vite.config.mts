import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defaultClientConditions, defineConfig } from 'vite'

const workspaceRoot = fileURLToPath(new URL('../..', import.meta.url))

export default defineConfig({
  root: workspaceRoot,
  plugins: [react()],
  resolve: {
    conditions: ['hello-nav-source', ...defaultClientConditions],
  },
  build: {
    outDir: fileURLToPath(new URL('./dist', import.meta.url)),
    emptyOutDir: true,
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 800,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'model',
              test: /[\\/]packages[\\/]model[\\/]src[\\/]/,
              priority: 20,
            },
            {
              name: 'lib',
              test: /node_modules[\\/](react|react-dom|react-svg)[\\/]/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
})
