// Isolated production physics/render fixture, NOT a streamed traversal proof.
// Setup puts a ramp above the world to exclude incidental rocks/buildings. After
// release there are no pose/velocity corrections: the real buggy physics drives it.
import { runtimeFallQA } from './buggy-fall-fixture.mjs'
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
const out = resolve(process.argv[2] ?? 'preview/buggy-jumps')
mkdirSync(out, { recursive: true })
const libs = join(tmpdir(), 'al2023', 'lib')
if (!existsSync(join(libs, 'libnspr4.so'))) {
  const { inflate } = await import(new URL('./lambdafs.js', import.meta.resolve('@sparticuz/chromium')).href)
  await inflate(join(process.cwd(), 'node_modules/@sparticuz/chromium/bin/al2023.tar.br'))
}
process.env.LD_LIBRARY_PATH = [libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')
process.env.FONTCONFIG_PATH ??= join(tmpdir(), 'fonts')
const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage'],
  defaultViewport: { width: 1360, height: 840 },
  executablePath: await chromium.executablePath(),
  headless: true,
  protocolTimeout: 600000,
})
const report = { errors: [], runs: [] }
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => report.errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text())
  })
  await page.goto(process.env.SHOT_URL ?? 'http://127.0.0.1:4173/', { waitUntil: 'networkidle2', timeout: 120000 })
  await page.waitForFunction(() => window.__archon?.engine?.ready, { timeout: 120000 })
  for (const [slope, speed] of [
    [0.1, 14],
    [0.2, 22],
  ]) {
    await page.evaluate(
      ({ slope, speed }) => {
        const { engine, X, G } = window.__archon
        engine.ready = false
        engine.newGame(G().character)
        G().set({ intro: false, locked: true, paused: false, time: 9.633 })
        const b = [...X.phys.owners.values()].find((o) => o.kind === 'vehicle' && o.part !== 'boat').ref
        // Scene geometry uses the same vertices/indices as the actual ramp collision.
        let sample
        b.model.group.traverse((o) => {
          if (o.isMesh && !sample) sample = o
        })
        const tile = (z0, z1, y0, y1) => {
          const vertices = new Float32Array([180, y0, z0, 220, y0, z0, 180, y1, z1, 220, y1, z1]),
            indices = new Uint32Array([0, 2, 1, 1, 2, 3])
          X.phys.staticTrimesh(vertices, indices, { kind: 'terrain' })
          const g = new sample.geometry.constructor()
          g.setAttribute('position', new sample.geometry.attributes.position.constructor(vertices, 3))
          g.setIndex(Array.from(indices))
          g.computeVertexNormals()
          const material = sample.material.clone()
          material.color.set('#807b66')
          material.metalness = 0
          material.roughness = 0.9
          const mesh = new sample.constructor(g, material)
          mesh.receiveShadow = true
          X.scene.add(mesh)
        }
        tile(150, 200, 50, 50)
        tile(200, 208, 50, 50 + 8 * slope)
        tile(208, 330, 50, 50)
        b.physics.body.setTranslation({ x: 200, y: 50.9, z: 185 }, true)
        b.physics.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true)
        b.physics.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
        b.physics.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
        const neutral = { throttle: 0, steer: 0, brake: false, parking: false }
        for (let i = 0; i < 180; i++) {
          b.physics.step(1 / 60, { ...neutral, parking: true })
          X.phys.step()
        }
        b.physics.body.setLinvel({ x: 0, y: 0, z: speed }, true)
        window.__jumpQA = { b, neutral, phase: 0, t: 0, air: false, previousY: b.physics.body.translation().y }
      },
      { slope, speed },
    )
    const states = []
    for (const name of ['approach', 'takeoff', 'apex', 'landed']) {
      const state = await page.evaluate((name) => {
        const { engine, X } = window.__archon,
          qa = window.__jumpQA,
          { b, neutral } = qa
        let reached = false
        for (let i = 0; i < 600; i++) {
          b.physics.step(1 / 60, neutral)
          X.phys.step()
          qa.t += 1 / 60
          const p = b.physics.body.translation(),
            air = ![0, 1, 2, 3].some((i) => b.physics.controller.wheelIsInContact(i)),
            vy = b.physics.body.linvel().y
          if (name === 'approach' && p.z > 197) reached = true
          if (name === 'takeoff' && air && p.z > 208) {
            reached = true
            qa.air = true
          }
          if (name === 'apex' && qa.air && vy <= 0) reached = true
          if (name === 'landed' && qa.air && !air && p.z > 212) reached = true
          if (reached) break
        }
        b.prev.copy(b.physics.body.translation())
        b.current.copy(b.prev)
        b.prevQ.copy(b.physics.body.rotation())
        b.currentQ.copy(b.prevQ)
        const eye = b.current.clone().add({ x: 6, y: 1.8, z: -6 }),
          target = b.current.clone(),
          p = X.player
        p.pos.copy(eye).add({ x: 0, y: -0.7, z: 0 })
        p.prev.copy(p.pos)
        const d = target.sub(eye)
        p.yaw = Math.atan2(-d.x, -d.z)
        p.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z))
        engine.eyeY = 0.7
        engine.render(1 / 60, 1, false)
        return {
          name,
          reached,
          t: qa.t,
          position: b.current.toArray(),
          rotation: b.currentQ.toArray(),
          velocity: b.physics.body.linvel(),
          angularVelocity: b.physics.body.angvel(),
          contacts: [0, 1, 2, 3].map((i) => b.physics.controller.wheelIsInContact(i)),
        }
      }, name)
      assert.ok(state.reached, `${name} must occur physically`)
      states.push(state)
      await page.screenshot({ path: join(out, `${slope}-${speed}-${name}.png`) })
    }
    report.runs.push({ slope, speed, states })
  }
  report.runtimeFalls = await runtimeFallQA(page, out)
  assert.deepEqual(report.errors, [])
  console.log('BUGGY JUMP CHROMIUM OK', JSON.stringify(report))
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2))
  await browser.close()
}
