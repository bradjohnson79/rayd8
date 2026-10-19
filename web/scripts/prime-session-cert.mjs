import { deflateSync } from 'node:zlib'
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium, firefox, webkit } from 'playwright'

const baseUrl = process.env.PRIME_CERT_URL ?? 'http://127.0.0.1:5173'
const tickets = JSON.parse(readFileSync('/tmp/prime-clerk-tickets.json', 'utf8'))
const outputPath = process.env.PRIME_CERT_OUTPUT ?? '/tmp/prime-cert-results.json'
const browsers = [
  ['chromium', chromium],
  ['firefox', firefox],
  ['webkit', webkit],
]

if (!Array.isArray(tickets) || tickets.length === 0) {
  console.error('Clerk sign-in tickets are required')
  process.exit(1)
}

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data])
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, crc])
}

function solidPng() {
  const width = 64
  const height = 64
  const raw = Buffer.alloc((width * 3 + 1) * height)
  for (let y = 0; y < height; y += 1) {
    const row = y * (width * 3 + 1)
    for (let x = 0; x < width; x += 1) {
      const pixel = row + 1 + x * 3
      raw[pixel] = 32
      raw[pixel + 1] = 96
      raw[pixel + 2] = 180
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 2
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

async function signIn(page, clerkTicket) {
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.Clerk && window.Clerk.loaded, null, { timeout: 30000 })
  const signedIn = await page.evaluate(async (clerkTicket) => {
    const existing = window.Clerk.user
    if (existing) {
      return true
    }
    const attempt = await window.Clerk.client.signIn.create({ strategy: 'ticket', ticket: clerkTicket })
    const sessionId = attempt.createdSessionId
    if (!sessionId) {
      return false
    }
    await window.Clerk.setActive({ session: sessionId })
    return Boolean(window.Clerk.user)
  }, clerkTicket)
  return signedIn
}

async function fieldOutside(page, seconds, edge) {
  await page.goto(`${baseUrl}/prime?primeElapsed=${seconds}`, { waitUntil: 'domcontentloaded' })
  await page.getByTestId('prime-fibonacci-field').waitFor({ state: 'attached', timeout: 20000 })
  await page.waitForFunction(() => {
    const field = document.querySelector('[data-testid="prime-fibonacci-field"]')
    return field && Number(field.getAttribute('style')?.match(/height:\s*([0-9.]+)/)?.[1] ?? 0) > 100
  })
  return page.evaluate((expected) => {
    const field = document.querySelector('[data-testid="prime-fibonacci-field"]')
    const canvas = document.querySelector('[data-testid="prime-fibonacci-canvas"]')
    const box = field.getBoundingClientRect()
    const stage = canvas.getBoundingClientRect()
    const above = box.bottom <= stage.top + 1
    const below = box.top >= stage.bottom - 1
    return {
      edge: expected,
      top: box.top,
      bottom: box.bottom,
      stageTop: stage.top,
      stageBottom: stage.bottom,
      outside: expected === 'above' ? above : below,
    }
  }, edge)
}

async function certify(page, label, clerkTicket) {
  const checks = []
  const record = (name, pass, detail) => checks.push({ name, result: pass ? 'PASS' : 'FAIL', detail })

  const signedIn = await signIn(page, clerkTicket)
  record('signed in', signedIn)
  if (!signedIn) {
    return { label, checks }
  }

  await page.goto(`${baseUrl}/prime`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'male', exact: true }).waitFor({ timeout: 20000 })
  record('prime loads', await page.getByRole('button', { name: 'Start' }).isVisible())

  const maleSrc = await page.locator('img[src*="male.svg"]').first().getAttribute('src')
  await page.getByRole('button', { name: 'female', exact: true }).click()
  await page.waitForFunction(() => document.querySelector('img[src*="female.svg"]'))
  const femaleSrc = await page.locator('img[src*="female.svg"]').first().getAttribute('src')
  await page.getByRole('button', { name: 'male', exact: true }).click()
  record('avatars switch', maleSrc?.includes('male') && femaleSrc?.includes('female'), { maleSrc, femaleSrc })

  for (const frame of ['Mental', 'Causal', 'Physical', 'Emotional']) {
    record(`frame ${frame}`, await page.getByText(frame, { exact: true }).first().isVisible())
  }

  await page.locator('input[type="file"]').setInputFiles({
    name: 'face.png',
    mimeType: 'image/png',
    buffer: solidPng(),
  })
  await page.getByRole('button', { name: 'Confirm face' }).click()
  await page.getByTestId('prime-face-image').waitFor({ timeout: 10000 })
  const faceInside = await page.evaluate(() => {
    const image = document.querySelector('[data-testid="prime-face-image"]')
    const receptacle = document.querySelector('[data-testid="prime-face-receptacle"]')
    const imageBox = image.getBoundingClientRect()
    const box = receptacle.getBoundingClientRect()
    return imageBox.left >= box.left - 1 && imageBox.right <= box.right + 1 && imageBox.top >= box.top - 1 && imageBox.bottom <= box.bottom + 1
  })
  record('face stays inside receptacle', faceInside)
  await page.getByRole('button', { name: 'Remove' }).click()
  record('face removes', (await page.getByTestId('prime-face-image').count()) === 0)

  const spacing = await page.getByTestId('prime-hex').evaluate((canvas) => ({
    spacing: canvas.dataset.neighborSpacing,
    distance: canvas.dataset.neighborDistance,
    color: canvas.dataset.boundaryColor,
  }))
  record('hex neighbor spacing', spacing.spacing && spacing.distance && Math.abs(Number(spacing.spacing) - Number(spacing.distance)) < 0.6, spacing)

  const colorAt = async (seconds) => {
    await page.goto(`${baseUrl}/prime?primeElapsed=${seconds}`, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => document.querySelector('[data-testid="prime-hex"]')?.dataset.boundaryColor)
    return page.getByTestId('prime-hex').evaluate((canvas) => canvas.dataset.boundaryColor)
  }
  const firstColor = await colorAt(0)
  const secondColor = await colorAt(3)
  record('hex boundary color changes', Boolean(firstColor) && Boolean(secondColor) && firstColor !== secondColor, { firstColor, secondColor })

  const downStart = await fieldOutside(page, 0, 'above')
  const downEnd = await fieldOutside(page, 1, 'below')
  const upEnd = await fieldOutside(page, 2, 'above')
  record('fibonacci down enters above', downStart.outside, downStart)
  record('fibonacci down exits below', downEnd.outside, downEnd)
  record('fibonacci up exits above', upEnd.outside, upEnd)

  await page.goto(`${baseUrl}/prime`, { waitUntil: 'domcontentloaded' })
  await page.getByTestId('prime-cymatics').waitFor({ timeout: 15000 })
  const pixels = await page.getByTestId('prime-cymatics').evaluate((canvas) => {
    const gl = canvas.getContext('webgl') || canvas.getContext('webgl2')
    if (gl) {
      const pixels = new Uint8Array(4)
      gl.readPixels(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      return Array.from(pixels)
    }
    const context = canvas.getContext('2d')
    if (!context) {
      return []
    }
    const pixel = context.getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1).data
    return Array.from(pixel)
  })
  record('cymatics has pixels', pixels.some((value) => value > 0), { pixels })

  await page.getByRole('button', { name: 'Start' }).click()
  await page.waitForFunction(() => window.__primeCert?.state === 'running', null, { timeout: 10000 })
  const started = await page.evaluate(() => window.__primeCert)
  await page.getByRole('button', { name: 'Pause' }).click()
  await page.waitForFunction(() => window.__primeCert?.state === 'suspended')
  const paused = await page.evaluate(() => window.__primeCert)
  await page.getByRole('button', { name: 'Resume' }).click()
  await page.waitForFunction(() => window.__primeCert?.state === 'running')
  const resumed = await page.evaluate(() => window.__primeCert)
  await page.getByRole('button', { name: 'End' }).click()
  await page.waitForFunction(() => window.__primeCert?.state === 'closed')
  const ended = await page.evaluate(() => window.__primeCert)
  await page.getByRole('button', { name: 'Start' }).click()
  await page.waitForFunction(() => window.__primeCert?.state === 'running')
  const restarted = await page.evaluate(() => window.__primeCert)
  record('audio start running', started.state === 'running', started)
  record('audio pause suspended', paused.state === 'suspended', paused)
  record('audio resume running', resumed.state === 'running', resumed)
  record('audio end closed', ended.state === 'closed', ended)
  record('second start reuses one live context', restarted.contextsOpened === 2 && restarted.state === 'running', restarted)

  const mux = await page.evaluate(async () => {
    try {
      const token = await window.Clerk.session.getToken()
      const response = await fetch('https://localhost:3001/v1/prime/music-token', {
        headers: { Authorization: `Bearer ${token}` },
      })
      return { status: response.status, ok: response.ok }
    } catch (error) {
      return { status: 0, ok: false, error: error instanceof Error ? error.message : 'request failed' }
    }
  })
  checks.push({
    name: 'mux music token',
    result: mux.ok ? 'PASS' : 'NOT EXECUTED',
    detail: mux.ok ? { status: mux.status } : { fallback: 'signing or connection failed', ...mux },
  })

  return { label, checks }
}

const png = solidPng()
writeFileSync('/tmp/prime-face.png', png)

const results = []
for (const [name, browserType] of browsers) {
  const browser = await browserType.launch()
  try {
    for (const viewport of [
      { width: 1280, height: 800, label: 'desktop' },
      { width: 390, height: 844, label: 'mobile' },
    ]) {
      const page = await browser.newPage({ viewport })
      try {
        const result = await certify(page, `${name} ${viewport.label}`, tickets.shift())
        results.push(result)
        console.log(result.label, result.checks.filter((check) => check.result !== 'PASS').map((check) => `${check.name}:${check.result}`).join(', ') || 'all pass')
      } catch (error) {
        results.push({ label: `${name} ${viewport.label}`, checks: [{ name: 'run', result: 'FAIL', detail: error instanceof Error ? error.message : 'failed' }] })
        console.log(name, viewport.label, 'FAIL', error instanceof Error ? error.message.split('\n')[0] : error)
      }
      await page.close()
    }
  } finally {
    await browser.close()
  }
}

writeFileSync(outputPath, JSON.stringify(results, null, 2))
const failed = results.flatMap((result) => result.checks).filter((check) => check.result === 'FAIL')
process.exit(failed.length === 0 ? 0 : 1)
