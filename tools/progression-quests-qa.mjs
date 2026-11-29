// Chromium: навыки/перки через React и квестовые эффекты настоящих диалогов/терминала.
// node tools/progression-quests-qa.mjs [outDir]; SHOT_URL/SHOT_BASELINE — preview/эталон.
import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { PNG } from 'pngjs'
const out = resolve(process.argv[2] ?? 'preview/progression-quests')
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
    await page.evaluate(() => window.__archon.G().set({ menu: null, terminal: null, dialogue: null }))
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)))
    await page.evaluate((patch) => {
      const { G } = window.__archon
      G().set({
        intro: false,
        paused: false,
        locked: true,
        character: { ...globalThis.__qaCharacter, skillPoints: 2, perkPoints: 1, tagged: ['smallArms'] },
        quests: {},
        flags: {},
        inventory: {},
        economy: {},
        rep: { settlers: 0 },
        companion: { id: 'kira', active: false, present: false, waiting: false, approval: 0 },
        hp: 10,
        money: 100,
        time: 9.5,
        stats: { kills: 0, peaceful: 0, secrets: 0 },
        notes: [],
        log: [],
        lore: [],
        ...patch,
      })
    }, patch)
  }
  const tab = async (name) => {
    await page.evaluate((name) => {
      const { G, engine } = window.__archon
      G().set({ menu: null, dialogue: null, terminal: null })
      engine.openTab(name)
    }, name)
    await page.waitForSelector('.panel')
  }
  const click = async (text) => {
    await page.evaluate((text) => {
      const b = [...document.querySelectorAll('button')].find((b) => b.textContent.trim().includes(text))
      if (!b || b.disabled) throw Error('Нет активной кнопки ' + text)
      b.click()
    }, text)
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)))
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
        character: s.character,
        hp: s.hp,
        quests: s.quests,
        flags: s.flags,
        economy: s.economy,
        companion: s.companion,
        rep: s.rep,
        stats: s.stats,
        inventory: s.inventory,
        money: s.money,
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
      assert.ok(a.data.equals(b.data), name + ': изменились пиксели прогресса/квеста')
      report.exactMatches.push(name)
    }
    return state
  }
  await setup()
  await tab('skills')
  await click('+')
  let s = await shot('skill-tagged')
  assert.equal(s.character.skillPoints, 1)
  assert.equal(s.character.invested.smallArms, 2)
  await page.evaluate(() => {
    const s = window.__archon.G()
    s.set({ character: { ...s.character, invested: { smallArms: 100 }, skillPoints: 0 } })
  })
  s = await shot('skills-blocked')
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.textContent.trim() === '+').every((b) => b.disabled)), true)
  await setup()
  await page.evaluate(() => {
    const s = window.__archon.G()
    s.set({ character: { ...s.character, level: 20, special: { S: 10, P: 10, E: 10, C: 10, I: 10, A: 10, L: 10 } } })
  })
  await tab('perks')
  await click('Взять')
  s = await shot('perk-taken')
  assert.ok(s.character.perks.includes('quick'))
  assert.equal(s.character.perkPoints, 0)
  // Отдельное состояние без полученных перков и без очков.
  await page.evaluate(() => {
    const s = window.__archon.G()
    s.set({ character: { ...s.character, perks: [], perkPoints: 0 } })
  })
  // Не перезаписываем снимки: второй кадр имеет собственное имя.
  await shot('perks-no-points')
  await setup()
  await tab('quests')
  await shot('quests-empty')
  await page.evaluate(() => window.__archon.G().set({ menu: null, dialogue: { npc: 'talia', node: 'start' } }))
  await click('Давайте вместе посмотрим.')
  await tab('quests')
  s = await shot('quest-start')
  assert.equal(s.quests.main_power.stage, 'search')
  await page.evaluate(() => {
    const s = window.__archon.G()
    s.set({ menu: null, terminal: { id: 'admin' }, character: { ...s.character, invested: { hacking: 60 } } })
  })
  await page.waitForFunction(() => document.body.textContent.includes('Журнал энергопотока'))
  await page.evaluate(() => {
    const row = [...document.querySelectorAll('.crt button')].find((e) => e.textContent.includes('Журнал энергопотока') && e.classList.contains('cursor-pointer'))
    if (!row) throw Error('Нет записи энергопотока')
    row.click()
  })
  await tab('quests')
  s = await shot('quest-found')
  assert.equal(s.quests.main_power.stage, 'found')
  assert.ok(s.character.xp >= 120)
  await page.evaluate(() => window.__archon.G().set({ menu: null, dialogue: { npc: 'talia', node: 'hub' }, inventory: { e_relay: 1 } }))
  await click('Вот реле-стабилизатор.')
  await tab('quests')
  s = await shot('main-partial')
  assert.equal(s.quests.main_power.outcome, 'partial')
  assert.equal(s.flags.power_relapse, 39.5)
  await page.evaluate(() => {
    const s = window.__archon.G()
    s.set({
      menu: null,
      dialogue: { npc: 'crowe', node: 'report' },
      character: { ...s.character, perks: ['manipulator'] },
      flags: { ...s.flags, 'chk:crowe_lie': 'success' },
    })
  })
  await click('Генератор просто износился.')
  await tab('quests')
  s = await shot('main-hidden')
  assert.equal(s.quests.main_power.outcome, 'hidden')
  assert.equal(s.economy.electronics, 0.6)
  assert.ok(s.flags.power_lie)
  await tab('character')
  s = await shot('character-levelup')
  assert.ok(s.character.level > 1)
  await setup({ inventory: { q_package: 1 } })
  await page.evaluate(() => window.__archon.G().set({ dialogue: { npc: 'max', node: 'found' } }))
  await click('Держи сто. И не пей на посту.')
  await tab('quests')
  s = await shot('package-complete')
  assert.equal(s.quests.side_package.status, 'done')
  assert.equal(s.money, 200)
  assert.equal(s.rep.settlers, 3)
  if (process.env.SHOT_BASELINE) assert.deepEqual(report.states, JSON.parse(readFileSync(join(process.env.SHOT_BASELINE, 'report.json'), 'utf8')).states)
  assert.deepEqual(report.errors, [])
  console.log('PROGRESSION QUESTS BROWSER OK: 11 кадров навыков/перков/квестов/уровня, настоящие кнопки и эффекты')
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  await browser.close()
}
