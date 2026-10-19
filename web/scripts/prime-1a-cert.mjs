import { readFileSync, writeFileSync } from 'node:fs'
import { chromium, firefox, webkit } from 'playwright'

const baseUrl = process.env.PRIME_CERT_URL ?? 'http://127.0.0.1:5173'
const tickets = JSON.parse(readFileSync('/tmp/prime-clerk-tickets.json', 'utf8'))
const browsers = [
  ['chromium', chromium],
  ['firefox', firefox],
  ['webkit', webkit],
]

async function signIn(page, ticket) {
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.Clerk && window.Clerk.loaded, null, { timeout: 30000 })
  return page.evaluate(async (clerkTicket) => {
    if (window.Clerk.user) {
      return true
    }
    const attempt = await window.Clerk.client.signIn.create({ strategy: 'ticket', ticket: clerkTicket })
    if (!attempt.createdSessionId) {
      return false
    }
    await window.Clerk.setActive({ session: attempt.createdSessionId })
    return Boolean(window.Clerk.user)
  }, ticket)
}

async function certify(page) {
  const checks = []
  const record = (name, pass, detail) => checks.push({ name, result: pass ? 'PASS' : 'FAIL', detail })
  record('signed in', await signIn(page, tickets.shift()))
  await page.goto(`${baseUrl}/prime`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Hide panel' }).waitFor({ timeout: 20000 })
  record('panel open', true)
  const name = page.getByLabel('Session name')
  await name.fill('Cert session')
  await page.getByRole('button', { name: 'Apply' }).click()
  await name.fill('Other')
  await page.getByRole('button', { name: 'Discard' }).click()
  record('discard restores draft', (await name.inputValue()) === 'Cert session')
  const mental = page.getByRole('heading', { name: /mental/i })
  await mental.scrollIntoViewIfNeeded()
  const searches = page.getByLabel('Search published sigils')
  await searches.nth(2).fill('confidence')
  record('unpublished confidence hidden', (await page.getByRole('button', { name: /Mental Confidence/ }).count()) === 0)
  await searches.nth(2).fill('clarity')
  await page.getByRole('button', { name: /Mental Clarity/ }).waitFor({ timeout: 8000 })
  record('published clarity listed', true)
  await page.getByRole('button', { name: 'female', exact: true }).click()
  await page.getByRole('button', { name: 'Apply' }).click()
  await page.waitForFunction(() => document.querySelector('img[src*="female.svg"]'))
  record('avatar applies', true)
  await page.getByRole('button', { name: 'Save' }).click()
  const status = await page.getByRole('status').innerText()
  record('save keeps the draft', (await name.inputValue()) === 'Cert session', { status })
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)
  record('no horizontal overflow', overflow)
  return checks
}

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
        const checks = await certify(page)
        results.push({ label: `${name} ${viewport.label}`, checks })
        console.log(name, viewport.label, checks.filter((check) => check.result !== 'PASS').map((check) => check.name).join(', ') || 'pass')
      } catch (error) {
        results.push({ label: `${name} ${viewport.label}`, checks: [{ name: 'run', result: 'FAIL', detail: error instanceof Error ? error.message.split('\n')[0] : 'failed' }] })
        console.log(name, viewport.label, 'FAIL', error instanceof Error ? error.message.split('\n')[0] : error)
      }
      await page.close()
    }
  } finally {
    await browser.close()
  }
}

writeFileSync('/tmp/prime-1a-results.json', JSON.stringify(results, null, 2))
const failed = results.flatMap((result) => result.checks).filter((check) => check.result === 'FAIL')
process.exit(failed.length === 0 ? 0 : 1)
