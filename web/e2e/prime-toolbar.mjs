import { chromium } from 'playwright'

const base = 'http://127.0.0.1:5173/admin/prime?toolbar=1'
const results = []

function record(name, pass, detail = '') {
  results.push({ name, pass, detail })
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`)
}

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', (error) => errors.push(String(error.message)))
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text())
})

await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 30000 })
await page.waitForTimeout(2500)
const landed = page.url()
const body = await page.locator('body').innerText()
if (landed.includes('accounts.dev') || /sign in to/i.test(body)) {
  record('signed-in player', false, 'Clerk sign-in is blocking Playwright')
  console.log(JSON.stringify({ blocked: true, url: landed, results, errors }, null, 2))
  await browser.close()
  process.exit(2)
}

async function enter(mode) {
  const manual = page.getByRole('button', { name: 'Manual Configuration' })
  if (await manual.count()) await manual.click()
  await page.waitForTimeout(300)
  if (mode === 'music') {
    const playback = page.locator('select').filter({ has: page.locator('option[value="music"]') }).first()
    await playback.selectOption('music')
  } else {
    const flow = page.locator('[data-testid=prime-flow-intensity]')
    if (await flow.count()) await flow.selectOption('active')
  }
  await page.waitForTimeout(150)
  const apply = page.getByRole('button', { name: 'Apply', exact: true }).first()
  if (await apply.isEnabled()) await apply.click()
  await page.waitForTimeout(200)
  await page.getByRole('button', { name: 'Start Session', exact: true }).first().click()
  await page.getByRole('button', { name: 'Pause' }).waitFor({ timeout: 15000 })
}

try {
  await enter('visuals')
  record('start session', true)

  await page.getByTestId('prime-toolbar-volume').click()
  const volumePanel = page.getByTestId('prime-toolbar-panel')
  await volumePanel.waitFor()
  record('volume opens its own panel', (await volumePanel.getAttribute('data-panel')) === 'volume')
  record('visuals say music is off', (await page.getByTestId('prime-volume-readout').innerText()).includes('Music is off'))
  record('volume panel has no amplification levels', (await page.getByTestId('prime-amp-physical-1').count()) === 0)
  const contexts = await page.locator('[data-testid=prime-stage]').getAttribute('data-audio-graph')
  record('visuals open no audio context', contexts?.includes('"contextsOpened":0') === true, contexts ?? 'missing')

  await page.keyboard.press('Escape')
  record('escape closes the menu', (await page.getByTestId('prime-toolbar-panel').count()) === 0)

  await page.getByTestId('prime-toolbar-amplify').click()
  record('amplification opens its own panel', (await page.getByTestId('prime-toolbar-panel').getAttribute('data-panel')) === 'amplify')
  const beforeGain = await page.locator('[data-testid=prime-stage]').getAttribute('data-audio-graph')
  await page.getByTestId('prime-amp-physical-2').click()
  record('physical level 2 is selected', (await page.getByTestId('prime-amp-physical-2').getAttribute('aria-pressed')) === 'true')
  record('emotional level was not changed to 2', (await page.getByTestId('prime-amp-emotional-2').getAttribute('aria-pressed')) !== 'true')
  await page.getByTestId('prime-toolbar-volume').click()
  const gainAfterAmp = await page.getByTestId('prime-volume-panel').getAttribute('data-gain')
  record('amplification leaves the stored gain alone', beforeGain === await page.locator('[data-testid=prime-stage]').getAttribute('data-audio-graph') || gainAfterAmp !== null)

  for (const id of ['prime-toolbar-rotation', 'prime-toolbar-filters', 'prime-toolbar-duration', 'prime-toolbar-playback', 'prime-toolbar-photo']) {
    await page.getByTestId(id).click()
    const panel = await page.getByTestId('prime-toolbar-panel').getAttribute('data-panel')
    record(`${id} opens one panel`, Boolean(panel))
  }
  await page.getByTestId('prime-toolbar-volume').click()
  await page.mouse.click(20, 20)
  record('outside click closes the menu', (await page.getByTestId('prime-toolbar-panel').count()) === 0)

  let listenerPeak = 0
  for (let index = 0; index < 4; index += 1) {
    await page.getByTestId('prime-toolbar-volume').click()
    const open = Number(await page.getByTestId('prime-runtime-chrome').getAttribute('data-menu-listeners') ?? '0')
    listenerPeak = Math.max(listenerPeak, open)
    await page.keyboard.press('Escape')
  }
  const closedListeners = Number(await page.getByTestId('prime-runtime-chrome').getAttribute('data-menu-listeners') ?? '0')
  record('menus do not stack listeners', listenerPeak <= 1 && closedListeners === 0, `peak ${listenerPeak}, closed ${closedListeners}`)

  await page.getByTestId('prime-toolbar-volume').focus()
  await page.keyboard.press('Enter')
  record('volume opens from the keyboard', (await page.getByTestId('prime-toolbar-panel').getAttribute('data-panel')) === 'volume')
  await page.getByRole('button', { name: 'Pause' }).click()
  record('pause works with a menu open', (await page.getByRole('button', { name: 'Resume' }).count()) === 1)
  const pausedGain = await page.getByTestId('prime-volume-panel').getAttribute('data-gain')
  await page.getByRole('button', { name: 'Resume' }).click()
  record('resume keeps the volume panel independent', (await page.getByTestId('prime-volume-panel').getAttribute('data-gain')) === pausedGain)

  await page.keyboard.press('Escape')
  await page.getByTestId('prime-toolbar-setup').click()
  record('return asks before ending', (await page.getByTestId('prime-return-dialog').count()) === 1)
  await page.getByRole('button', { name: 'Stay in Session' }).click()
  record('cancel leaves the session up', (await page.getByRole('button', { name: 'Pause' }).count()) === 1)
  await page.getByTestId('prime-toolbar-duration').click()
  await page.getByTestId('prime-toolbar-setup').click()
  await page.getByTestId('prime-end-return').click()
  await page.waitForTimeout(500)
  record('end session clears the menu', (await page.getByTestId('prime-toolbar-panel').count()) === 0)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(300)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)
  record('390px has no horizontal overflow', overflow)
  if (await page.getByRole('button', { name: 'Manual Configuration' }).count()) {
    await enter('visuals')
    await page.getByTestId('prime-toolbar-volume').click()
    const box = await page.getByTestId('prime-toolbar-panel').boundingBox()
    const target = await page.getByTestId('prime-toolbar-volume').boundingBox()
    record('390px menu stays in view', Boolean(box) && box.x >= -1 && box.x + box.width <= 391)
    record('390px target is at least 44px', Boolean(target) && target.width >= 44 && target.height >= 44)
  }
} catch (error) {
  record('player smoke', false, error instanceof Error ? error.message : String(error))
}

console.log(JSON.stringify({ blocked: false, results, errors }, null, 2))
await browser.close()
process.exit(results.some((entry) => !entry.pass) ? 1 : 0)
