// Настоящий React-магазин: покупка, частичная продажа, оружие, quick slot и guards.
// node tools/trade-qa.mjs [outDir]; SHOT_URL/SHOT_BASELINE — preview/эталон.
import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { PNG } from 'pngjs'
const out = resolve(process.argv[2] ?? 'preview/trade')
assert.notEqual(out, process.env.SHOT_BASELINE && resolve(process.env.SHOT_BASELINE), 'Нельзя перезаписывать эталон')
mkdirSync(out, { recursive: true })
const libs = join(tmpdir(), 'al2023', 'lib')
if (!existsSync(join(libs, 'libnspr4.so'))) {
  const { inflate } = await import(new URL('./lambdafs.js', import.meta.resolve('@sparticuz/chromium')).href)
  await inflate(join(process.cwd(), 'node_modules/@sparticuz/chromium/bin/al2023.tar.br'))
}
process.env.LD_LIBRARY_PATH = [libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')
process.env.FONTCONFIG_PATH ??= join(tmpdir(), 'fonts')
const browser = await puppeteer.launch({
  args: [
    ...chromium.args,
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--disable-extensions',
    '--js-flags=--max-old-space-size=768',
    '--renderer-process-limit=1',
  ],
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
  executablePath: await chromium.executablePath(),
  headless: true,
  protocolTimeout: 600000,
})
const report = { errors: [], states: [], exactMatches: [] }
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => report.errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text())
  })
  await page.goto(process.env.SHOT_URL ?? 'http://127.0.0.1:4173/', { waitUntil: 'networkidle2', timeout: 120000 })
  await page.waitForFunction(() => window.__archon?.engine?.ready, { timeout: 120000 })
  await page.evaluate(() => {
    const { engine, G } = window.__archon
    engine.ready = false
    engine.newGame(G().character)
    // В кадре только UI; таймеры notes остаются настоящими, но не влияют на снимки магазина.
    G().set({ intro: false, paused: false, locked: true, menu: null, dialogue: null, terminal: null })
  })
  await page.addStyleTag({ content: '#game,#root>.pointer-events-none,.vignette,.intro-gate{visibility:hidden!important}body{background:#171a19!important}' })
  const setup = async (shop, inventory, stock, cash = 1000, money = 10000) => {
    await page.evaluate(
      ({ shop, inventory, stock, cash, money }) => {
        const { G } = window.__archon
        G().set({
          shop: { id: shop, npcName: shop === 'oskar' ? 'Оскар' : 'Мама' },
          inventory,
          money,
          flags: { [`shop:${shop}`]: stock, [`cash:${shop}`]: cash },
          equipped: { weapon: 'w_pistol', armor: null },
          quick: Array(8).fill(null),
          notes: [],
          log: [],
          time: 9.5,
          economy: {},
          rep: { settlers: 0 },
          settings: { ...G().settings, traderCash: true },
        })
      },
      { shop, inventory, stock, cash, money },
    )
    await page.waitForFunction(() => document.body.textContent.includes('Ваши кредиты'))
  }
  const state = () =>
    page.evaluate(() => {
      const s = window.__archon.G()
      return { money: s.money, flags: s.flags, inventory: s.inventory, equipped: s.equipped, quick: s.quick, log: s.log }
    })
  const click = async (text) => {
    await page.evaluate((t) => {
      const b = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
      if (!b || b.disabled) throw new Error('Нет активной кнопки ' + t)
      b.click()
    }, text)
  }
  const shot = async (name) => {
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    // disabled меняет opacity через .btn transition 120ms: снимаем конечное,
    // а не случайное промежуточное состояние настоящей CSS-анимации.
    await page.evaluate(async () => {
      const panel = [...document.querySelectorAll('.panel')].find((p) => p.textContent.includes('Ваши кредиты'))
      if (!panel) throw new Error('Нет панели магазина')
      await Promise.allSettled(
        panel
          .getAnimations({ subtree: true })
          .filter((a) => a.effect.getComputedTiming().iterations !== Infinity)
          .map((a) => a.finished),
      )
    })
    const current = await state()
    report.states.push({ name, ...current })
    const bytes = await page.screenshot({ path: join(out, name + '.png') })
    if (process.env.SHOT_BASELINE) {
      const a = PNG.sync.read(readFileSync(join(process.env.SHOT_BASELINE, name + '.png'))),
        b = PNG.sync.read(bytes)
      assert.equal(a.width, b.width)
      assert.equal(a.height, b.height)
      assert.ok(a.data.equals(b.data), name + ': изменились пиксели магазина')
      report.exactMatches.push(name)
    }
  }
  await setup('oskar', { a_9mm: 5 }, { a_9mm: 3 }, 100)
  const before = await state()
  await click('Купить')
  let after = await state()
  assert.equal(after.inventory.a_9mm, 6)
  assert.equal(after.flags['shop:oskar'].a_9mm, 2)
  const paid = before.money - after.money
  assert.ok(paid > 0)
  assert.equal(after.flags['cash:oskar'], 100 + paid)
  await shot('buy-ammo')
  await setup('oskar', { c_scrap: 5 }, {}, 10000)
  const unit = await page.$eval('.text-green-300.w-12', (el) => Number(el.textContent))
  assert.ok(unit > 0)
  await page.evaluate((unit) => window.__archon.G().set({ flags: { 'shop:oskar': {}, 'cash:oskar': unit * 2 } }), unit)
  await click('всё')
  after = await state()
  assert.equal(after.inventory.c_scrap, 3)
  assert.equal(after.flags['cash:oskar'], 0)
  assert.equal(after.money, 10000 + unit * 2)
  assert.equal(after.flags['shop:oskar'].c_scrap, 2)
  assert.ok(after.log.some((t) => t.includes('Продано 2 из 5')))
  await shot('sell-partial')
  await setup('oskar', { w_pistol: 1 }, {}, 10000)
  await click('всё')
  after = await state()
  assert.equal(after.inventory.w_pistol, undefined)
  assert.equal(after.equipped.weapon, 'fists')
  await shot('sell-last-weapon')
  await setup('mama', {}, { m_stim: 3 }, 1000)
  await click('Купить')
  after = await state()
  assert.equal(after.inventory.m_stim, 1)
  assert.equal(after.quick[0], 'm_stim')
  await shot('buy-medicine-quick')
  await setup('mama', {}, { m_stim: 3 }, 1000, 0)
  assert.ok(await page.$$eval('button', (buttons) => buttons.some((b) => b.textContent.trim() === 'Купить' && b.disabled)))
  await shot('no-player-money')
  await setup('oskar', { c_scrap: 5 }, {}, 0)
  assert.ok(await page.$$eval('button', (buttons) => buttons.some((b) => b.textContent.trim() === 'всё' && b.disabled)))
  await shot('empty-trader-cash')
  await setup('oskar', { q_package: 1 }, {}, 1000)
  assert.equal(await page.$$eval('button', (buttons) => buttons.filter((b) => b.textContent.trim() === 'всё').length), 0)
  await shot('quest-not-sellable')
  if (process.env.SHOT_BASELINE) assert.deepEqual(report.states, JSON.parse(readFileSync(join(process.env.SHOT_BASELINE, 'report.json'), 'utf8')).states)
  assert.deepEqual(report.errors, [])
  console.log('TRADE BROWSER OK: 7 состояний, реальные buy/sell React-кнопки, частичная касса, fists/quick и guards')
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  await browser.close()
}
