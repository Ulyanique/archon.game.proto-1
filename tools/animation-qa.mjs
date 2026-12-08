// Chromium: настоящий Actor.render, 11 фиксированных поз гуманоидной модели.
// node tools/animation-qa.mjs [outDir]; SHOT_URL/SHOT_BASELINE — preview/эталон.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { drainChunkActivations } from './browser-session.mjs'

const out = resolve(process.argv[2] ?? 'preview/animation')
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
    '--disable-accelerated-2d-canvas',
    '--js-flags=--max-old-space-size=768',
    '--renderer-process-limit=1',
  ],
  defaultViewport: { width: 1024, height: 640, deviceScaleFactor: 1 },
  executablePath: await chromium.executablePath(),
  headless: true,
  protocolTimeout: 600_000,
})
const report = { errors: [], poses: [], exactMatches: [] }
try {
  assert.notEqual(out, process.env.SHOT_BASELINE && resolve(process.env.SHOT_BASELINE))
  const page = await browser.newPage()
  page.on('pageerror', (e) => report.errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text())
  })
  await page.goto(process.env.SHOT_URL ?? 'http://127.0.0.1:4173/', { waitUntil: 'networkidle2', timeout: 120000 })
  await page.waitForFunction(() => window.__archon?.engine?.ready, { timeout: 120000 })
  await page.evaluate(() => {
    const { engine, G, X } = window.__archon
    engine.ready = false
    engine.newGame(G().character)
    G().set({ intro: false, paused: false, locked: true })
    // newGame прогревает пустыню вокруг (0,0,58), а Тим — NPC хаба. Синхронный
    // warm(0,0,1) строит 3×3 чанка хаба и через onActivate ставит его жителей
    // в очередь активаций (как это делает routines-qa).
    X.world.clearAll()
    X.world.viewR = 2
    X.world.warm(0, 0, 1)
  })
  await drainChunkActivations(page)
  await page.evaluate(() => {
    const { engine, X } = window.__archon
    for (let i = 0; i < 90; i++) engine.fixedStep(1 / 60)
    const actor = X.actors.find((a) => a.npcId === 'tim')
    if (!actor || !actor.routine) throw new Error('Нет настоящего NPC Тима с расписанием')
    globalThis.__qaActor = actor
    globalThis.__qaRoutine = actor.routine
    for (const child of X.scene.children) child.visible = child === actor.group || child.isLight || child === X.camera
    actor.pos.set(0, 0, 0)
    actor.prev.copy(actor.pos)
    X.player.pos.set(2, 0, 4)
    X.camera.position.set(2.8, 1.6, 3.5)
    X.camera.fov = 40
    X.camera.lookAt(0, 1, 0)
    X.camera.updateProjectionMatrix()
    X.atmo.update(X.camera.position, 9.5, 0, 2)
    X.renderer.setClearColor(0x22292c, 1)
    X.scene.fog = null
  })
  await page.addStyleTag({ content: '#root{visibility:hidden!important}#game{visibility:visible!important}' })
  for (const mode of ['idle', 'walk', 'run', 'aim', 'fire', 'reload', 'hit', 'downed', 'death', 'carry', 'inspect']) {
    const pose = await page.evaluate((mode) => {
      const { X } = window.__archon,
        a = globalThis.__qaActor,
        routine = globalThis.__qaRoutine
      a.anim.reset()
      a.runtime.routineBlend = 0
      a.runtime.routineArm = 0
      a.kind = 'npc'
      a.hostile = false
      a.talking = false
      a.dead = mode === 'death'
      a.downed = mode === 'downed' ? 1 : 0
      a.state = mode === 'aim' || mode === 'fire' || mode === 'reload' ? 'engage' : 'idle'
      a.speedNow = mode === 'walk' ? 1.4 : mode === 'run' ? 4 : 0
      a.reloadT = mode === 'reload' ? 0.8 : 0
      a.attackAnim = 0
      a.firedNow = false
      a.dist = 3
      a.prevYaw = a.yaw = 0
      a.routine = mode === 'carry' || mode === 'inspect' ? routine : undefined
      routine.phase = 'activity'
      routine.elapsed = 1.25
      routine.carrying = mode === 'carry'
      if (mode === 'inspect') {
        // Собственный объект расписания стенда, без изменения игрового каталога.
        a.routine = { def: { id: 'inspect-qa' }, elapsed: 1.25, carrying: false, action: 'inspect' }
      }
      for (let frame = 0; frame < 24; frame++) {
        X.now = frame / 60
        a.lastHurt = mode === 'hit' ? X.now : -99
        a.firedNow = mode === 'fire'
        a.render(1, 1 / 60)
      }
      X.renderer.render(X.scene, X.camera)
      const tree = (o) => ({
        name: o.name,
        type: o.type,
        pos: o.position.toArray(),
        rot: o.rotation.toArray(),
        scale: o.scale.toArray(),
        visible: o.visible,
        children: o.children.map(tree),
      })
      return { mode, tree: tree(a.group), anim: { ...a.anim }, cargo: a.runtime.cargo?.visible ?? false, clipboard: a.runtime.clipboard?.visible ?? false }
    }, mode)
    assert.ok(pose.tree.children.length > 0)
    if (mode === 'carry') assert.ok(pose.cargo)
    if (mode === 'inspect') assert.ok(pose.clipboard)
    const bytes = await page.screenshot({ path: join(out, mode + '.png') })
    report.poses.push(pose)
    if (process.env.SHOT_BASELINE) {
      const a = PNG.sync.read(readFileSync(join(process.env.SHOT_BASELINE, mode + '.png'))),
        b = PNG.sync.read(bytes)
      assert.equal(a.width, b.width)
      assert.equal(a.height, b.height)
      assert.ok(a.data.equals(b.data), mode + ': изменились пиксели позы NPC')
      report.exactMatches.push(mode)
    }
  }
  if (process.env.SHOT_BASELINE) assert.deepEqual(report.poses, JSON.parse(readFileSync(join(process.env.SHOT_BASELINE, 'report.json'), 'utf8')).poses)
  assert.deepEqual(report.errors, [])
  console.log('ANIMATION BROWSER OK: 11 поз настоящего Actor.render, PNG/кости/аксессуары/автомат')
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  await browser.close()
}
