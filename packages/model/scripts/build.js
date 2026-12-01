const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')

const ICONS_DIR = path.resolve(__dirname, '../public/icons')
const SRC_DIR = path.resolve(__dirname, '../src')

function build() {
  console.log('Building lib...')
  execSync('npx vite build', {
    cwd: path.resolve(__dirname, '..'),
    stdio: 'inherit',
    env: { ...process.env, NODE_ENV: 'production' },
  })
}

// Watch mode
if (process.argv.includes('--watch')) {
  console.log('Starting watch mode...')

  // Initial build
  build()

  let isBuilding = false

  const debouncedBuild = () => {
    if (isBuilding) return
    isBuilding = true
    setTimeout(() => {
      try {
        build()
      } catch (e) {
        console.error('Build failed:', e.message)
      }
      isBuilding = false
    }, 100)
  }

  // Watch for icon changes
  fs.watch(ICONS_DIR, { recursive: true }, (eventType, filename) => {
    if (filename && filename.match(/\.(png|jpg|jpeg|svg|gif|webp)$/i)) {
      console.log(`\nIcon changed: ${filename}`)
      debouncedBuild()
    }
  })

  // Watch for source changes, including the source-controlled icon map.
  fs.watch(SRC_DIR, { recursive: true }, (eventType, filename) => {
    if (filename && filename.endsWith('.ts')) {
      console.log(`\nSource changed: ${filename}`)
      debouncedBuild()
    }
  })

  console.log('Watching for changes...')
  console.log('Press Ctrl+C to stop')
} else {
  build()
}
