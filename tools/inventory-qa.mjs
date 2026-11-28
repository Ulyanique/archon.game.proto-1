// Chromium: одинаковые кадры list/detail/grid/craft и настоящий крафт через UI.
// node tools/inventory-qa.mjs [outDir]; SHOT_URL задаёт production preview.
// Скрыт только canvas/анимации стенда: React-компоненты и игровая логика настоящие.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/inventory')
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
  protocolTimeout: 600_000,
})
const report = { errors: [], shots: [], exactMatches: [] }
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => report.errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text())
  })
  await page.goto(process.env.SHOT_URL ?? 'http://127.0.0.1:4173/', { waitUntil: 'networkidle2', timeout: 120000 })
  await page.waitForFunction(() => window.__archon?.engine?.ready, { timeout: 120000 })
  await page.addStyleTag({
    content:
      '#game { visibility:hidden!important } * { animation:none!important; transition:none!important; caret-color:transparent!important } .note {display:none!important}',
  })
  await page.evaluate(() => {
    const { engine, G } = window.__archon
    engine.ready = false
    engine.newGame(G().character)
    const s = G()
    s.intro = false
    s.inventory = { w_pistol: 1, w_shotgun: 1, m_stim: 3, c_scrap: 8, c_powder: 5, a_9mm: 24, ar_plates: 1, doc_recipe_ammo: 1 }
    s.quick = ['w_pistol', null, null, null, null, null, null, null]
    s.character = { ...s.character, invested: { engineering: 60 }, perks: [] }
    s.cond = { w_pistol: 45 }
    s.money = 500
    engine.openTab('inventory')
  })
  await page.waitForSelector('input[placeholder="Поиск…"]')
  const shot = async (name) => {
    const buffer = await page.screenshot({ path: join(out, name + '.png') })
    report.shots.push(name)
    if (process.env.SHOT_BASELINE) {
      const before = PNG.sync.read(readFileSync(join(process.env.SHOT_BASELINE, name + '.png')))
      const after = PNG.sync.read(Buffer.from(buffer))
      assert.equal(after.width, before.width)
      assert.equal(after.height, before.height)
      assert.ok(after.data.equals(before.data), `${name}: изменились пиксели интерфейса`)
      report.exactMatches.push(name)
    }
  }
  const click = async (label) => {
    await page.evaluate((label) => {
      const b = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === label)
      if (!b) throw Error('Нет кнопки ' + label)
      b.click()
    }, label)
    await page.waitForFunction(() => document.querySelector('input[placeholder="Поиск…"]'))
  }
  await shot('list')
  await page.evaluate(() => [...document.querySelectorAll('[draggable="true"]')].find((e) => e.textContent.includes('Скарабей'))?.click())
  await page.waitForSelector('input[type="number"]')
  await shot('weapon-detail')
  await click('▦ Сетка')
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => b.textContent.includes('☰ Список')))
  await shot('grid')
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Мастерская'))?.click())
  await page.waitForFunction(() => document.body.textContent.includes('Рецепты открываются'))
  await shot('craft')
  const before = await page.evaluate(() => window.__archon.G().inventory.a_9mm)
  await page.evaluate(() => {
    const row = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Создать' && !b.disabled)
    if (!row) throw Error('Нет доступного рецепта')
    row.click()
  })
  await page.waitForFunction((n) => window.__archon.G().inventory.a_9mm === n + 12, {}, before)
  report.crafted = true
  assert.deepEqual(report.errors, [])
  console.log('INVENTORY BROWSER OK: list/detail/grid/craft, настоящий крафт')
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  await browser.close()
}
