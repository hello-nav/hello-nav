import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defaultClientConditions, defineConfig } from 'vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import sharp from 'sharp'

const themeSetupPath = fileURLToPath(new URL('./public/setup.js', import.meta.url))
const websiteIconsPath = fileURLToPath(new URL('./packages/model/public/icons/', import.meta.url))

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

function convertWebsiteIconsToWebp(): Plugin {
  return {
    name: 'convert-website-icons-to-webp',
    apply: 'build',
    enforce: 'pre',
    async load(id) {
      const filePath = id.split('?')[0]
      if (!filePath.startsWith(websiteIconsPath) || path.extname(filePath).toLowerCase() !== '.png') return

      // The model keeps PNG source files for package and extension consumers.
      // Only the main website build replaces their URL modules with emitted
      // WebP assets, so source data and other build targets remain unchanged.
      const original = readFileSync(filePath)
      const source = await sharp(original).webp({ quality: 82, alphaQuality: 100, effort: 4 }).toBuffer()

      // Small, already optimized logos can be larger as WebP. Let Vite emit
      // the original PNG in that case so the optimization never adds bytes.
      if (source.byteLength >= original.byteLength) return

      const referenceId = this.emitFile({
        type: 'asset',
        name: `${path.parse(filePath).name}.webp`,
        source,
      })

      return {
        code: `export default import.meta.ROLLUP_FILE_URL_${referenceId}`,
        // This hook turns the image request into a JavaScript URL module.
        moduleType: 'js',
      }
    },
  }
}

export default defineConfig({
  plugins: [convertWebsiteIconsToWebp(), inlineThemeSetup(), react()],
  resolve: {
    // Opt into our model's source entry without selecting source exports in third-party packages.
    conditions: ['hello-nav-source', ...defaultClientConditions],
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
