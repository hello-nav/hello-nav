/// <reference path="../src/types/index.d.ts" />

import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const libraryTree = require('@hello-nav/model') as CateItem[]
const REQUEST_TIMEOUT_MS = 10_000
const POOL_SIZE = 10
const headers = {
  'User-Agent': 'Mozilla/5.0 (compatible; Hello Nav link checker)',
}

type LinkResult = { url: string; status: 'ok' | 'broken' | 'unverified'; detail?: string }

async function requestStatus(url: string, method: 'HEAD' | 'GET'): Promise<number> {
  const response = await fetch(url, { method, headers, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
  // Checking a GET fallback requires the headers only, even for large downloads.
  void response.body?.cancel().catch(() => {})
  return response.status
}

async function checkUrl(url: string): Promise<LinkResult> {
  try {
    const status = await requestStatus(url, 'HEAD')
    if (status >= 200 && status < 300) return { url, status: 'ok' }
  } catch {
    // Some sites reject or time out on HEAD but still serve the page via GET.
  }

  try {
    const status = await requestStatus(url, 'GET')
    if (status >= 200 && status < 300) return { url, status: 'ok' }
    return { url, status: status === 404 || status === 410 ? 'broken' : 'unverified', detail: `HTTP ${status}` }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    return { url, status: 'unverified', detail }
  }
}

async function main() {
  const urls = new Set<string>()
  for (const category of libraryTree) {
    for (const app of category.children) {
      if (app.homepage) urls.add(app.homepage)
      if (app.repository) urls.add(app.repository)
    }
  }

  const pending = urls.values()
  const failures: string[] = []
  let brokenCount = 0
  let unverifiedCount = 0

  // Workers advance the same iterator so each URL is checked once.
  await Promise.all(
    Array.from({ length: POOL_SIZE }, async () => {
      for (const url of pending) {
        const result = await checkUrl(url)
        if (result.status === 'ok') {
          console.log('\x1b[32m%s\x1b[0m', url)
          continue
        }
        if (result.status === 'broken') brokenCount += 1
        else unverifiedCount += 1
        const message = `${result.status}: ${url} (${result.detail})`
        console.error(message)
        failures.push(message)
      }
    }),
  )

  await writeFile(resolve(__dirname, './check-log.txt'), failures.length ? `${failures.join('\n')}\n` : '', 'utf8')
  console.log(`Checked ${urls.size} links: ${brokenCount} broken, ${unverifiedCount} unverified.`)
  // Distinguish confirmed broken links from network failures in automated runs.
  process.exitCode = brokenCount > 0 ? 1 : unverifiedCount > 0 ? 2 : 0
}

void main().catch(error => {
  console.error(error)
  process.exitCode = 2
})
