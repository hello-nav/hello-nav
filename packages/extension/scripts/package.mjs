import { execFile } from 'node:child_process'
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'

const execFileAsync = promisify(execFile)
const packageDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const workspaceRoot = resolve(packageDir, '../..')
const distDir = resolve(packageDir, 'dist')
const artifactsDir = resolve(packageDir, 'artifacts')

async function readJson(filePath) {
  return JSON.parse(await readFile(filePath, 'utf8'))
}

const [workspacePackage, manifestTemplate] = await Promise.all([
  readJson(resolve(workspaceRoot, 'package.json')),
  readJson(resolve(packageDir, 'manifest.json')),
])

const version = workspacePackage.version
const versionText = String(version)
const versionParts = versionText.split('.').map(Number)
if (
  !/^(0|[1-9]\d*)(\.(0|[1-9]\d*)){0,3}$/.test(versionText) ||
  versionParts.some(part => !Number.isInteger(part) || part < 0 || part > 65535)
) {
  throw new Error(`Chrome extension version is invalid: ${version}`)
}

// Keep the product version in the root package.json as the single source of
// truth. Only the generated manifest receives it, so builds never dirty Git.
const manifest = { ...manifestTemplate, version: versionText }

// Vite needs the shared public directory while processing index.html so
// absolute favicon and setup.js references resolve without warnings. Keep only
// the root entries allowed in a Chrome extension after that copy completes.
const extensionRootEntries = new Set(['assets', 'favicon', 'index.html', 'manifest.json', 'setup.js'])
const outputEntries = await readdir(distDir)
await Promise.all(
  outputEntries
    .filter(entry => !extensionRootEntries.has(entry))
    .map(entry => rm(resolve(distDir, entry), { recursive: true, force: true })),
)
await writeFile(resolve(distDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)

await mkdir(artifactsDir, { recursive: true })
const archivePath = resolve(artifactsDir, `hello-nav-ext-${version}.zip`)
// Recreate this exact version's archive so removed files cannot linger in an
// existing zip. The working directory keeps manifest.json at the archive root.
await rm(archivePath, { force: true })

try {
  await execFileAsync('zip', ['-q', '-r', archivePath, '.'], { cwd: distDir })
} catch (error) {
  if (error && typeof error === 'object' && error.code === 'ENOENT') {
    throw new Error('The system `zip` command is required to package the extension.', { cause: error })
  }
  throw error
}

console.log(`Extension unpacked: ${distDir}`)
console.log(`Extension archive: ${archivePath}`)
