import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defaultClientConditions, defineConfig } from 'vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const themeSetupPath = fileURLToPath(new URL('./public/setup.js', import.meta.url))

function inlineThemeSetup(): Plugin {
  return {
    name: 'inline-theme-setup',
    transformIndexHtml(html) {
      // The website applies the saved theme before its first paint without an
      // extra request. The extension has its own config and keeps setup.js
      // external because Manifest V3 disallows inline scripts.
      const setupScript = readFileSync(themeSetupPath, 'utf8')
      return html.replace('<script src="/setup.js"></script>', `<script>${setupScript}</script>`)
    },
  }
}

export default defineConfig({
  plugins: [inlineThemeSetup(), react()],
  resolve: {
    // Workspace consumers opt into the package's TypeScript source entry.
    // External consumers do not enable this condition and receive dist files.
    conditions: ['source', ...defaultClientConditions],
  },
  server: {
    port: 3000,
    strictPort: true,
    open: true,
  },
  build: {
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
