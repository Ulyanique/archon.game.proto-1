// Реальные караван/торговец/засада/аномалия в production Chromium.
// node tools/events-qa.mjs [outDir]; SHOT_URL — адрес production preview.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/events')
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
const report = { errors: [], events: [] }
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => report.errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text())
  })
  await page.goto(process.env.SHOT_URL ?? 'http://127.0.0.1:4173/', { waitUntil: 'networkidle2', timeout: 120000 })
  await page.waitForFunction(() => window.__archon?.engine?.ready, { timeout: 120000 })
  report.atmosphere = await page.evaluate(() => {
    const { X } = window.__archon
    return {
      environment: !!X.scene.environment,
      sharedEnvironment: X.scene.environment === X.atmo.envMap,
      stars: X.atmo.stars.geometry.getAttribute('position').count,
      uniforms: X.atmo.dome.material.uniforms === X.atmo.uniforms,
    }
  })
  assert.deepEqual(report.atmosphere, { environment: true, sharedEnvironment: true, stars: 1500, uniforms: true })
  for (const kind of ['caravan', 'trader', 'ambush', 'anomaly']) {
    const item = await page.evaluate((kind) => {
      const { engine, X, G } = window.__archon
      engine.ready = false
      engine.newGame(G().character)
      G().set({ intro: false, paused: false, locked: true })
      X.now = 10
      X.world.warm(448, 448, 1)
      const random = Math.random
      let seed = 173
      Math.random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        return seed / 4294967296
      }
      try {
        engine.events.materialize(kind, 3, 3)
      } finally {
        Math.random = random
      }
      const ev = engine.events.spawned.get('3,3')
      const actors = () => X.actors.filter((a) => a.id.startsWith('ev:'))
      const props = () => X.props.filter((p) => p.id.startsWith('ev:'))
      const n = actors().length,
        m = props().length
      X.player.pos.set(ev.x + 10, 2, ev.z)
      engine.events.update()
      engine.events.update()
      const near = engine.events.near
      if (actors().length !== n || props().length !== m) throw Error('Повторный спавн')
      const ground = actors()[0]?.pos.y ?? props()[0]?.body.translation().y ?? 0
      const p = X.player
      p.pos.set(ev.x + 20, ground + 2.5, ev.z + 25)
      p.prev.copy(p.pos)
      p.body.setTranslation(p.pos, true)
      p.vel.set(0, 0, 0)
      p.yaw = Math.atan2(20, 25)
      p.pitch = Math.atan2(-2.2, Math.hypot(20, 25))
      p.swap = 0
      p.recoil = 0
      engine.eyeY = 0.7
      engine.dust.visible = false
      engine.render(0.1, 1, true)
      return {
        kind,
        actors: n,
        props: m,
        near: near?.kind,
        cooldown: G().flags['evt_t:' + kind],
        time: G().time,
        entry: G().flags.evt_log.at(-1),
        duplicate: false,
      }
    }, kind)
    assert.equal(item.near, kind)
    assert.equal(item.cooldown, item.time)
    assert.equal(item.entry.kind, kind)
    if (kind === 'caravan') {
      assert.equal(item.actors, 2)
      assert.equal(item.props, 4)
    }
    if (kind === 'trader') {
      assert.equal(item.actors, 1)
      assert.equal(item.props, 1)
    }
    if (kind === 'ambush') {
      assert.ok(item.actors >= 2 && item.actors <= 4)
      assert.equal(item.props, 0)
    }
    if (kind === 'anomaly') {
      assert.equal(item.actors, 0)
      assert.equal(item.props, 3)
    }
    await page.addStyleTag({ content: '.intro-gate{display:none!important}' })
    await page.screenshot({ path: join(out, kind + '.png') })
    report.events.push(item)
  }
  assert.deepEqual(report.errors, [])
  console.log('EVENTS BROWSER OK: 4 события, актёры/предметы, журнал/cooldown и защита от повторного спавна')
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  await browser.close()
}
