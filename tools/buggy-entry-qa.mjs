// Visual comparison fixtures, not a continuous traversal proof.
// node tools/buggy-entry-qa.mjs [outDir]; SHOT_URL — адрес preview.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/buggy-entry')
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
  defaultViewport: { width: 1360, height: 840, deviceScaleFactor: 1 },
  executablePath: await chromium.executablePath(),
  headless: true,
  protocolTimeout: 600_000,
})

const report = { errors: [], views: [] }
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
    G().set({ intro: false, locked: true, paused: false, time: 9.633 })
    for (let i = 0; i < 180; i++) engine.fixedStep(1 / 60)
    // This is an inspection camera, not a walking route. Moving the kinematic
    // player capsule through a tyre must not shove the parked subject out of shot.
    window.__archon.X.player.col.setEnabled(false)
  })
  const cases = [
    { name: 'human-front', eye: [4.1, 1.7, 74], target: [1.3, 0.85, 67.8] },
    { name: 'front-detail', eye: [2.8, 1.08, 71.2], target: [1.5, 0.67, 69.0] },
    { name: 'wheel-detail', eye: [3.0, 0.65, 70.1], target: [2.03, 0.36, 68.98] },
    { name: 'nose-above', eye: [1.5, 2.25, 70.8], target: [1.5, 0.88, 69.0] },
    { name: 'cabin-oblique', eye: [-0.1, 1.95, 68.65], target: [1.65, 1.05, 67.85] },
    { name: 'seat-detail', eye: [2.85, 1.95, 68.8], target: [1.9, 1.05, 67.55] },
    { name: 'cockpit', eye: [1.9, 1.5, 67.74], target: [1.9, 1.45, 80] },
    { name: 'rear-detail', eye: [4.2, 1.7, 64], target: [1.5, 0.95, 66.9] },
    { name: 'side-profile', eye: [6.5, 1.5, 68], target: [1.5, 0.95, 68] },
    { name: 'suspension', eye: [3.5, 0.65, 70.5], target: [2.1, 0.5, 69.25] },
    { name: 'gate-closed', eye: [8, 1.7, 61], target: [0, 2.6, 50] },
    { name: 'gate-open', eye: [8, 1.7, 61], target: [0, 3.1, 50], open: true },
    { name: 'night-off', eye: [3.8, 1.7, 73.5], target: [1.4, 0.85, 68], night: true },
    { name: 'night-on', eye: [3.8, 1.7, 73.5], target: [1.4, 0.85, 68], night: true, lights: true },
  ]
  for (const view of cases) {
    const state = await page.evaluate((view) => {
      const { engine, X, G } = window.__archon,
        p = X.player,
        b = [...X.phys.owners.values()].find((o) => o.kind === 'vehicle' && o.part !== 'boat')?.ref
      G().set({ time: view.night ? 23 : 9.633, flags: { ...G().flags, gate_open: !!view.open } })
      for (let i = 0; i < 130; i++) engine.fixedStep(1 / 60)
      b.headlights = !!view.lights
      p.pos.set(view.eye[0], view.eye[1] - 0.7, view.eye[2])
      p.prev.copy(p.pos)
      p.body.setTranslation(p.pos, true)
      p.body.setNextKinematicTranslation(p.pos)
      const dx = view.target[0] - view.eye[0],
        dy = view.target[1] - view.eye[1],
        dz = view.target[2] - view.eye[2]
      p.yaw = Math.atan2(-dx, -dz)
      p.pitch = Math.atan2(dy, Math.hypot(dx, dz))
      engine.eyeY = 0.7
      engine.render(1 / 60, 1, false)
      let meshes = 0,
        triangles = 0
      b.model.group.traverse((o) => {
        if (o.isMesh) {
          meshes++
          triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3
        }
      })
      const gate = X.doors.find((d) => d.spec.gate)
      return {
        position: b.current.toArray(),
        meshes,
        triangles,
        headlights: b.headlights,
        emissive: b.model.lighting.front.emissiveIntensity,
        gateOpen: gate.open,
        gateY: gate.mesh.position.y,
      }
    }, view)
    assert.ok(state.meshes < 45 && state.triangles < 40000, 'existing vehicle geometry budget')
    assert.equal(state.emissive, view.lights ? 0.9 : 0)
    assert.equal(state.gateOpen, view.open ? 1 : 0)
    assert.ok(Math.abs(state.gateY - (view.open ? 3.1 : 0)) < 1e-6)
    assert.ok(Math.hypot(state.position[0] - 1.5, state.position[2] - 68) < 0.1, 'inspection fixture must not displace its parked subject')
    report.views.push({ name: view.name, ...state })
    await page.screenshot({ path: join(out, view.name + '.png') })
  }
  assert.deepEqual(report.errors, [])
  console.log('BUGGY ENTRY VISUAL QA OK', JSON.stringify(report))
} catch (e) {
  report.failure = String(e)
  throw e
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2))
  await browser.close()
}
