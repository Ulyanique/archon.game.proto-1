// Chromium: игровое время через настоящий Engine.frame, персонаж/квесты/журнал/магазин.
// node tools/time-qa.mjs [outDir]; SHOT_URL/SHOT_BASELINE — preview/эталон.
import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { PNG } from 'pngjs'
const out = resolve(process.argv[2] ?? 'preview/time')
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
    globalThis.__qaCharacter = structuredClone(G().character)
  })
  await page.addStyleTag({ content: '#game,#root>.pointer-events-none,.vignette,.intro-gate{visibility:hidden!important}body{background:#171a19!important}' })
  const setup = async (patch = {}) => {
    await page.evaluate(() => window.__archon.G().set({ menu: null, terminal: null, dialogue: null, shop: null }))
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)))
    await page.evaluate((patch) => {
      const { G } = window.__archon
      G().set({
        intro: false,
        paused: false,
        locked: true,
        jobsOpen: false,
        gameOver: false,
        character: structuredClone(globalThis.__qaCharacter),
        time: 0,
        hp: 100,
        hunger: 20,
        thirst: 25,
        rad: 0,
        inventory: { w_pistol: 1, c_scrap: 10 },
        money: 1000,
        equipped: { weapon: 'w_pistol', armor: null },
        quests: {},
        flags: { power: 0.7, 'shop:oskar': { a_9mm: 1 }, 'shop:mama': { m_stim: 1 }, 'cash:oskar': 120 },
        economy: { energy: 0.25, food: -0.2, water: 0, metal: 0.3, electronics: -0.1, medical: 0 },
        settings: { ...G().settings, survival: 1 },
        notes: [],
        log: [],
        ...patch,
      })
    }, patch)
  }
  const step = async (hours) => {
    await page.evaluate((hours) => {
      const { engine, G, X } = window.__archon
      G().set({ menu: null, terminal: null, dialogue: null, shop: null, locked: true, paused: false })
      const raf = window.requestAnimationFrame
      // Один настоящий кадр: накопитель времени заполнен заранее. Физика и
      // survival-тик не накапливаются; второй бесконечный RAF-цикл не создаём.
      window.requestAnimationFrame = () => 0
      try {
        X.ts = 1
        engine.ready = true
        engine.acc = -1
        engine.survAcc = -1
        engine.fpsAcc = 0
        engine.fpsN = 0
        engine.contextLost = false
        engine.timeAcc = hours * 80 - 0.1 // DAY_SECONDS / 24 = 80
        engine.last = 0
        engine.frame(1000)
      } finally {
        engine.ready = false
        window.requestAnimationFrame = raf
      }
    }, hours)
  }
  const tab = async (name) => {
    await page.evaluate((name) => {
      const { G, engine } = window.__archon
      G().set({ menu: null, shop: null })
      engine.openTab(name)
    }, name)
    await page.waitForSelector('.panel')
  }
  const shot = async (name) => {
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    await page.evaluate(async () => {
      const panel = document.querySelector('.panel')
      if (!panel) throw Error('Нет панели')
      await Promise.allSettled(
        panel
          .getAnimations({ subtree: true })
          .filter((a) => a.effect.getComputedTiming().iterations !== Infinity)
          .map((a) => a.finished),
      )
    })
    const state = await page.evaluate(() => {
      const s = window.__archon.G()
      return {
        time: s.time,
        hunger: s.hunger,
        thirst: s.thirst,
        economy: s.economy,
        quests: s.quests,
        flags: s.flags,
        flagKeys: Object.keys(s.flags),
        character: s.character,
        inventory: s.inventory,
        log: s.log,
      }
    })
    report.states.push({ name, ...state })
    const bytes = await page.screenshot({ path: join(out, name + '.png') })
    if (process.env.SHOT_BASELINE) {
      const a = PNG.sync.read(readFileSync(join(process.env.SHOT_BASELINE, name + '.png'))),
        b = PNG.sync.read(bytes)
      assert.equal(a.width, b.width)
      assert.equal(a.height, b.height)
      assert.ok(a.data.equals(b.data), name + ': изменились пиксели симуляции времени')
      report.exactMatches.push(name)
    }
    return state
  }
  await setup()
  await step(6)
  await tab('character')
  let s = await shot('survival-normal')
  assert.equal(s.time, 6)
  assert.equal(s.hunger, 29.6)
  assert.equal(s.thirst, 38.2)
  await setup()
  await page.evaluate(() => {
    const s = window.__archon.G()
    s.set({ character: { ...s.character, perks: ['survivor'] }, settings: { ...s.settings, survival: 2 } })
  })
  await step(6)
  await tab('character')
  s = await shot('survival-survivor')
  assert.ok(s.hunger > 29.6 && s.hunger < 39.2)
  await setup()
  await page.evaluate(() => {
    const s = window.__archon.G()
    s.set({ settings: { ...s.settings, survival: 0 } })
  })
  await step(6)
  await tab('character')
  s = await shot('survival-off')
  assert.equal(s.hunger, 20)
  assert.equal(s.thirst, 25)
  const quest = { main_power: { stage: 'inside', status: 'done', outcome: 'partial', log: ['Временный ремонт выполнен.'] } }
  await setup({ time: 5.5, quests: quest, flags: { power: 0.7, power_fixed: true, power_relapse: 6, knows_archive: true } })
  await step(0.5)
  await tab('quests')
  s = await shot('relapse-boundary')
  assert.equal(s.quests.main_power.status, 'done')
  assert.equal(s.flags.power, 0.7)
  await step(0.01)
  await tab('quests')
  s = await shot('relapse-found')
  assert.equal(s.quests.main_power.stage, 'found')
  assert.equal(s.quests.main_power.status, 'active')
  assert.equal(s.flags.power, 0.3)
  await setup({ time: 5.5, quests: quest, flags: { power: 0.7, power_fixed: true, power_relapse: 5.9 } })
  await step(0.5)
  await tab('quests')
  s = await shot('relapse-search')
  assert.equal(s.quests.main_power.stage, 'search')
  await setup()
  await step(24)
  await tab('journal')
  s = await shot('news-day')
  assert.ok(s.log.length > 0)
  await setup()
  await step(6)
  await page.evaluate(() => window.__archon.G().set({ shop: { id: 'oskar', npcName: 'Оскар' } }))
  await page.waitForFunction(() => document.body.textContent.includes('Ваши кредиты'))
  s = await shot('restock')
  assert.ok(s.flagKeys.includes('shop:oskar'))
  assert.equal(s.flags['shop:oskar'], undefined)
  await setup({ time: 18 })
  await step(6)
  await tab('journal')
  s = await shot('food-event')
  assert.ok(s.log.some((t) => t.includes('еда дорожает')))
  await setup({ time: 12, flags: { power: 0.7, power_lie: true } })
  await step(6)
  await page.evaluate(() => window.__archon.G().set({ shop: { id: 'oskar', npcName: 'Оскар' } }))
  await page.waitForFunction(() => document.body.textContent.includes('Ваши кредиты'))
  s = await shot('lie-economy')
  assert.ok(s.economy.electronics > -0.1)
  if (process.env.SHOT_BASELINE) assert.deepEqual(report.states, JSON.parse(readFileSync(join(process.env.SHOT_BASELINE, 'report.json'), 'utf8')).states)
  assert.deepEqual(report.errors, [])
  console.log('TIME BROWSER OK: 10 сценариев через Engine.frame, персонаж/рецидив/журнал/рынок, состояния и PNG')
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  await browser.close()
}
