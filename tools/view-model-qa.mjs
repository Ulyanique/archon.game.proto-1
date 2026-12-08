// Chromium: 9 моделей оружия × 3 позы через настоящую view-model камеру.
// node tools/view-model-qa.mjs [outDir]; SHOT_URL задаёт production preview.
// Мир и DOM скрыты только в кадре стенда; рендер и модели взяты из production.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/view-model')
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
const report = { errors: [], models: [], exactMatches: [] }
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
    G().set({ intro: false, paused: false, locked: true })
  })
  await page.addStyleTag({ content: '#root{visibility:hidden!important}#game{visibility:visible!important}' })
  for (const id of ['w_pistol', 'w_smg', 'w_shotgun', 'w_rifle', 'w_sniper', 'w_plasma', 'w_crowbar', 'g_frag', 'fists'])
    for (const mode of ['idle', 'aim', 'reload']) {
      const item = await page.evaluate(
        ({ id, mode }) => {
          const { X, G, engine } = window.__archon,
            p = X.player
          G().set({ equipped: { ...G().equipped, weapon: id } })
          Object.assign(p, {
            moving: false,
            sprint: false,
            aiming: mode === 'aim',
            reload: mode === 'reload' ? 0.6 : 0,
            reloadTotal: 1.2,
            recoil: 0,
            swap: 0,
            swing: 0,
            held: null,
            dead: false,
            yaw: 0,
            pitch: 0,
          })
          p.pos.set(0, 0.95, 58)
          p.prev.copy(p.pos)
          p.body.setTranslation(p.pos, true)
          p.vel.set(0, 0, 0)
          X.now = 0.25
          engine.eyeY = 0.7
          engine.dust.visible = false
          const random = Math.random
          Math.random = () => 0.5
          try {
            engine.render(1, 1, true)
          } finally {
            Math.random = random
          }
          X.renderer.setRenderTarget(null)
          X.renderer.setClearColor(0x20262c, 1)
          X.renderer.clear(true, true, true)
          engine.renderViewModel()
          const root = X.camera.children.find((o) => o.isGroup && o.layers.mask === 4),
            g = root.children[0]
          let meshes = 0,
            layers = true
          g.traverse((o) => {
            if (o.isMesh) {
              meshes++
              layers &&= o.layers.mask === 4
            }
          })
          return {
            id,
            mode,
            position: g.position.toArray(),
            rotation: g.rotation.toArray(),
            meshes,
            layers,
            holders: root.children.length,
            visible: g.visible,
          }
        },
        { id, mode },
      )
      assert.ok(item.meshes > 0)
      assert.ok(item.layers)
      assert.equal(item.holders, 1)
      assert.ok(item.visible)
      const name = id + '-' + mode
      await page.screenshot({ path: join(out, name + '.png') })
      report.models.push(item)
      if (process.env.SHOT_BASELINE) {
        const a = PNG.sync.read(readFileSync(join(process.env.SHOT_BASELINE, name + '.png'))),
          b = PNG.sync.read(readFileSync(join(out, name + '.png')))
        assert.equal(a.width, b.width)
        assert.equal(a.height, b.height)
        assert.ok(a.data.equals(b.data), name + ': изменились пиксели оружия')
        report.exactMatches.push(name)
      }
    }
  if (process.env.SHOT_BASELINE) {
    const before = JSON.parse(readFileSync(join(process.env.SHOT_BASELINE, 'report.json'), 'utf8'))
    assert.deepEqual(report.models, before.models, 'Изменились поза, слои или количество meshes')
  }
  assert.deepEqual(report.errors, [])
  console.log('VIEW MODEL BROWSER OK: 9 моделей × idle/aim/reload, настоящая камера оружия, PNG/позы/слои')
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  await browser.close()
}
