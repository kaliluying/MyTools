import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const SOFTWARE_DATA_PATH = resolve(process.cwd(), 'src/data/software-data.ts')
const CONCURRENCY = 5
const TIMEOUT_MS = 15000
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const HEAD_FALLBACK_STATUSES = new Set([403, 405, 406, 501])
const WARN_STATUSES = new Set([403, 429])

function extractLinks(fileContent) {
  const urlMap = new Map()
  let currentId = ''
  let currentName = ''
  let currentLabel = ''

  for (const line of fileContent.split(/\r?\n/)) {
    const idMatch = line.match(/^\s*id:\s*['"]([^'"]+)['"]/)
    if (idMatch) {
      currentId = idMatch[1]
    }

    const nameMatch = line.match(/^\s*name:\s*['"]([^'"]+)['"]/)
    if (nameMatch) {
      currentName = nameMatch[1]
    }

    const labelMatch = line.match(/label:\s*['"]([^'"]+)['"]/)
    if (labelMatch) {
      currentLabel = labelMatch[1]
    }

    const urlMatch = line.match(/url:\s*['"](https?:\/\/[^'"]+)['"]/)
    if (urlMatch) {
      const url = urlMatch[1]
      const source = {
        id: currentId || 'unknown',
        name: currentName || 'unknown',
        label: currentLabel || 'link',
      }
      if (!urlMap.has(url)) {
        urlMap.set(url, [source])
      } else {
        urlMap.get(url).push(source)
      }
    }
  }

  return Array.from(urlMap.entries()).map(([url, sources]) => ({ url, sources }))
}

async function fetchWithMethod(url, method) {
  const response = await fetch(url, {
    method,
    redirect: 'follow',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      'user-agent': USER_AGENT,
      accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    },
  })

  if (response.body) {
    await response.body.cancel().catch(() => {})
  }

  return response.status
}

function classifyStatus(status) {
  if (status >= 200 && status < 400) {
    return 'OK'
  }
  if (WARN_STATUSES.has(status)) {
    return 'WARN'
  }
  return 'FAIL'
}

function formatErrorMessage(err) {
  if (!(err instanceof Error)) {
    return String(err)
  }
  const cause = err.cause
  if (cause && typeof cause === 'object') {
    const detail = cause.code || cause.message
    if (detail) {
      return `${err.message}: ${detail}`
    }
  }
  return err.message
}

async function checkSingleUrl(entry) {
  let method = 'HEAD'
  try {
    let status = await fetchWithMethod(entry.url, 'HEAD')
    if (HEAD_FALLBACK_STATUSES.has(status)) {
      method = 'GET'
      status = await fetchWithMethod(entry.url, 'GET')
    }
    return {
      ...entry,
      method,
      status,
      level: classifyStatus(status),
      error: null,
    }
  } catch (headError) {
    try {
      method = 'GET'
      const status = await fetchWithMethod(entry.url, 'GET')
      return {
        ...entry,
        method,
        status,
        level: classifyStatus(status),
        error: null,
      }
    } catch (getError) {
      const err = getError || headError
      return {
        ...entry,
        method,
        status: null,
        level: 'FAIL',
        error: formatErrorMessage(err),
      }
    }
  }
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length)
  let nextIndex = 0

  async function runWorker() {
    while (nextIndex < items.length) {
      const index = nextIndex++
      results[index] = await worker(items[index])
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => runWorker())
  await Promise.all(workers)
  return results
}

function formatSources(sources) {
  return sources.map((item) => `${item.name} (${item.label})`).join(', ')
}

async function main() {
  const strictMode = process.argv.includes('--strict')
  const content = readFileSync(SOFTWARE_DATA_PATH, 'utf8')
  const entries = extractLinks(content)

  console.log(`Checking ${entries.length} unique URLs (concurrency=${CONCURRENCY}, timeout=${TIMEOUT_MS}ms)...\n`)

  const results = await runPool(entries, CONCURRENCY, checkSingleUrl)

  const okResults = results.filter((item) => item.level === 'OK')
  const warnResults = results.filter((item) => item.level === 'WARN')
  const failResults = results.filter((item) => item.level === 'FAIL')

  for (const item of results) {
    const statusText = item.status !== null ? `HTTP ${item.status}` : `ERR (${item.error})`
    console.log(`[${item.level}] ${statusText} [${item.method}] ${item.url} <- ${formatSources(item.sources)}`)
  }

  console.log('\n=== Summary ===')
  console.log(`Total: ${results.length}, OK: ${okResults.length}, WARN: ${warnResults.length}, FAIL: ${failResults.length}`)

  if (failResults.length > 0 || (strictMode && warnResults.length > 0)) {
    process.exitCode = 1
  }
}

main()
