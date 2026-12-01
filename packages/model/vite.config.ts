import fs from 'fs'
import path from 'path'
import { defineConfig, Plugin } from 'vite'
import GlobPlugin from 'vite-plugin-glob'

function emitLibraryIcons(): Plugin {
  return {
    name: 'emit-library-icons',
    enforce: 'pre',
    load: function (id) {
      var filePath = id.split('?')[0]
      if (!filePath.includes('/public/icons/') || !/\.(png|jpe?g|svg|gif|webp)$/i.test(filePath)) return

      // Vite 2 always inlines assets in library mode, even when
      // assetsInlineLimit is zero. Emit them through Rollup so consumers can
      // cache individual icons instead of downloading one huge Base64 bundle.
      var referenceId = this.emitFile({
        type: 'asset',
        name: path.basename(filePath),
        source: fs.readFileSync(filePath),
      })
      return 'export default import.meta.ROLLUP_FILE_URL_' + referenceId
    },
  }
}

export default defineConfig({
  plugins: [emitLibraryIcons(), GlobPlugin()],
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
    rollupOptions: {
      // 确保外部依赖正确处理
      external: [],
    },
  },
  server: {
    port: 3030,
  },
})
