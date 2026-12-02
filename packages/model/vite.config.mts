import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'

function emitLibraryIcons(): Plugin {
  return {
    name: 'emit-library-icons',
    enforce: 'pre',
    load(id) {
      const filePath = id.split('?')[0]
      if (!filePath.includes('/public/icons/') || !/\.(png|jpe?g|svg|gif|webp)$/i.test(filePath)) return

      // Emit icons explicitly so every library format references cacheable
      // files instead of embedding the binary data into its JavaScript.
      const referenceId = this.emitFile({
        type: 'asset',
        name: path.basename(filePath),
        source: fs.readFileSync(filePath),
      })
      return {
        code: 'export default import.meta.ROLLUP_FILE_URL_' + referenceId,
        // The hook converts an image module into JavaScript. Vite 8's
        // Rolldown pipeline otherwise keeps the original image module type.
        moduleType: 'js',
      }
    },
  }
}

export default defineConfig({
  // Published icons resolve beside the library module in the consumer's build.
  base: './',
  plugins: [emitLibraryIcons()],
  // Icons are imported from this directory so Vite can emit hashed files;
  // do not also copy the entire public directory into the package output.
  publicDir: false,
  build: {
    target: 'esnext',
    lib: {
      entry: 'src/index.ts',
      name: 'helloNav',
      fileName: 'hello-nav',
    },
    assetsInlineLimit: 0,
    rolldownOptions: {
      // 确保外部依赖正确处理
      external: [],
    },
  },
  server: {
    port: 3030,
  },
})
