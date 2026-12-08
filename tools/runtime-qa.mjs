// Реальные события клавиатуры, физические шаги, дверь, подбор и React-диалог.
// node tools/runtime-qa.mjs [outDir]; SHOT_URL — адрес production preview.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { drainChunkActivations } from './browser-session.mjs'

const out = resolve(process.argv[2] ?? 'preview/runtime')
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
  defaultViewport: { width: 1024, height: 640, deviceScaleFactor: 1 },
  executablePath: await chromium.executablePath(),
  headless: true,
  protocolTimeout: 600000,
})
const report = { errors: [] }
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
    Object.assign(G(), { intro: false, paused: false, locked: true })
    for (let i = 0; i < 90; i++) engine.fixedStep(1 / 60)
    engine.render(1, 1, true)
  })
  await page.addStyleTag({ content: '.intro-gate { display:none!important }' })
  const start = await page.evaluate(() => window.__archon.X.player.pos.z)
  await page.keyboard.down('KeyW')
  await page.evaluate(() => {
    const { engine, G } = window.__archon
    G().locked = true
    for (let i = 0; i < 60; i++) engine.fixedStep(1 / 60)
  })
  await page.keyboard.up('KeyW')
  report.walked = await page.evaluate((start) => start - window.__archon.X.player.pos.z, start)
  assert.ok(report.walked > 2, `W не двигает игрока: ${report.walked}`)
  const crouchKey = await page.evaluate(() => window.__archon.G().settings.bindings.crouch)
  await page.keyboard.down(crouchKey)
  report.crouched = await page.evaluate(() => {
    const { engine, G, X } = window.__archon
    G().locked = true
    engine.fixedStep(1 / 60)
    return X.player.crouch
  })
  await page.keyboard.up(crouchKey)
  report.stood = await page.evaluate(() => {
    const { engine, X } = window.__archon
    engine.fixedStep(1 / 60)
    return !X.player.crouch
  })
  assert.equal(report.crouched, true)
  assert.equal(report.stood, true)
  // Стартовая прогрузка у ворот не обязана включать северные здания хаба.
  await page.evaluate(() => window.__archon.X.world.warm(0, 0, 1))
  await drainChunkActivations(page)
  report.door = await page.evaluate(() => {
    const { engine, X, G } = window.__archon
    const d = X.doors.find((d) => !d.spec.lock && !d.spec.gate && !d.spec.openFlag)
    if (!d) throw new Error('Не найдена обычная дверь')
    const i = X.interactables.find((i) => i.id === 'd:' + d.id)
    if (!i) throw new Error('Не зарегистрировано взаимодействие двери')
    G().flags['door:' + d.id] = false
    for (let t = 0; t < 150; t++) engine.fixedStep(1 / 60)
    const prompts = [i.prompt()]
    i.act()
    for (let t = 0; t < 150; t++) engine.fixedStep(1 / 60)
    const opened = d.open
    prompts.push(i.prompt())
    i.act()
    for (let t = 0; t < 150; t++) engine.fixedStep(1 / 60)
    return { id: d.id, opened, closed: d.open, prompts }
  })
  assert.equal(report.door.opened, 1)
  assert.equal(report.door.closed, 0)
  report.pickup = await page.evaluate(() => {
    const { X, G } = window.__archon
    const p = X.props.find((p) => p.pickup && !p.dead)
    if (!p) throw new Error('Не найден предмет для подбора')
    const i = X.interactables.find((i) => i.id === 'pk:' + p.id)
    if (!i) throw new Error('Не найдено взаимодействие подбора')
    const { item, n } = p.pickup,
      before = G().inventory[item] ?? 0
    i.act()
    i.act()
    return { item, n, added: (G().inventory[item] ?? 0) - before, removed: !X.props.includes(p), dead: p.dead }
  })
  assert.equal(report.pickup.added, report.pickup.n)
  assert.ok(report.pickup.removed && report.pickup.dead)
  await page.evaluate(() => {
    const { X } = window.__archon
    const talk = X.interactables.find((i) => i.id === 'talk:npc:crowe')
    if (!talk) throw new Error('Не найден Кроу')
    talk.act()
  })
  await page.waitForFunction(() =>
    [...document.querySelectorAll('button')].some((b) => b.className.includes('row') && b.textContent.includes('1.')),
  )
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((b) => b.className.includes('row') && b.textContent.includes('1.'))
    if (!button) throw new Error('Не найдена реплика')
    button.click()
  })
  await page.waitForFunction(() => (window.__archon.G().dialogue?.history?.length ?? 0) >= 2)
  report.dialogue = await page.evaluate(() => {
    const { G, X, engine } = window.__archon
    engine.render(1, 1, true)
    return { ...G().dialogue, talking: X.actors.find((a) => a.npcId === 'crowe')?.talking }
  })
  assert.equal(report.dialogue.npc, 'crowe')
  assert.equal(report.dialogue.talking, true)
  await page.screenshot({ path: join(out, 'dialogue.png') })
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !window.__archon.G().dialogue)
  report.closedDialogue = await page.evaluate(() => !window.__archon.X.actors.find((a) => a.npcId === 'crowe')?.talking)
  assert.equal(report.closedDialogue, true)
  assert.deepEqual(report.errors, [])
  console.log('RUNTIME BROWSER OK: W, crouch/stand, открытие/закрытие двери, однократный подбор, React-реплика/история/закрытие диалога')
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  await browser.close()
}
