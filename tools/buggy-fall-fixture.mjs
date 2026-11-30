// Full production fixed-step integration, unlike the isolated ramp fixture.
// One explicit initial placement at altitude, then only normal engine steps:
// runtime streaming, input gates, drag, gravity, real terrain/obstacle collisions.
import assert from 'node:assert/strict'
import { join } from 'node:path'

export async function runtimeFallQA(page, out) {
  const results = []
  for (const prefetched of [false, true]) {
    await page.evaluate((prefetched) => {
      const { engine, X, G } = window.__archon
      engine.ready = false
      engine.newGame(G().character)
      G().set({ intro: false, paused: false, locked: true })
      const b = [...X.phys.owners.values()].find((o) => o.kind === 'vehicle' && o.part !== 'boat').ref
      X.world.clearAll()
      X.world.warm(60, 80, prefetched ? 1 : 0)
      const body = b.physics.body
      body.setTranslation({ x: 60, y: 100, z: 80 }, true)
      body.setRotation({ x: 0, y: Math.sin(Math.PI / 4), z: 0, w: Math.cos(Math.PI / 4) }, true)
      body.setLinvel({ x: 22, y: -8, z: 0 }, true)
      body.setAngvel({ x: 0, y: 0, z: 0 }, true)
      b.current.copy(body.translation())
      b.prev.copy(b.current)
      b.currentQ.copy(body.rotation())
      b.prevQ.copy(b.currentQ)
      X.player.pos.copy(b.current)
      X.player.prev.copy(X.player.pos)
      b.occupied = true
      b.physics.setDriverPresent(true)
      b.cameraMode = 'chase'
      X.player.col.setEnabled(false)
      X.player.yaw = Math.PI / 2
      X.player.pitch = -0.25
      const qa = { b, prefetched, frame: 0, completions: [], samples: [], failures: [], landed: false }
      qa.ensure = X.world.ensurePhysicsCoverage.bind(X.world)
      X.world.ensurePhysicsCoverage = (...args) => {
        const start = performance.now(),
          count = qa.ensure(...args)
        qa.completions.push({ frame: qa.frame, count, ms: performance.now() - start })
        if (count > 4) qa.failures.push('unbounded emergency footprint')
        return count
      }
      window.__runtimeFallQA = qa
    }, prefetched)
    const states = []
    try {
      for (const end of [15, 60, 120, 480]) {
        const state = await page.evaluate((end) => {
          const { engine, X } = window.__archon,
            qa = window.__runtimeFallQA,
            { b } = qa,
            body = b.physics.body
          while (qa.frame < end && (!qa.landed || qa.frame < qa.contactFrame + 120)) {
            if (qa.prefetched) X.world.update(X.player.pos.x, X.player.pos.z, 1)
            const before = { ...body.linvel() },
              p0 = { ...body.translation() }
            engine.fixedStep(1 / 60)
            qa.frame++
            const p = body.translation(),
              v = body.linvel()
            if (!body.isEnabled() || b.suspended) qa.failures.push(`body disabled at ${qa.frame}`)
            const contacts = [0, 1, 2, 3].some((i) => b.physics.controller.wheelIsInContact(i))
            if (qa.frame <= 120 && (contacts || v.y >= before.y - 0.14 || p.y >= p0.y - 0.1))
              qa.failures.push(`fall anchored at ${qa.frame}`)
            if (qa.frame <= 120 && Math.abs(before.x) - Math.abs(v.x) >= 0.06) qa.failures.push(`air brake at ${qa.frame}`)
            qa.samples.push({
              frame: qa.frame,
              x: p.x,
              y: p.y,
              vx: v.x,
              vy: v.y,
              enabled: body.isEnabled(),
              suspended: b.suspended,
              contacts,
            })
            if (contacts && qa.frame > 120 && !qa.landed) {
              qa.landed = true
              qa.contactFrame = qa.frame
            }
          }
          engine.render(1 / 60, 1, false)
          return { frame: qa.frame, position: { ...body.translation() }, velocity: { ...body.linvel() }, landed: qa.landed }
        }, end)
        states.push(state)
        await page.screenshot({ path: join(out, `runtime-${prefetched ? 'prefetch' : 'cold'}-${state.frame}.png`) })
      }
      const result = await page.evaluate(() => {
        const qa = window.__runtimeFallQA
        return { prefetched: qa.prefetched, samples: qa.samples, completions: qa.completions, failures: qa.failures, landed: qa.landed }
      })
      results.push({ ...result, states })
      assert.deepEqual(result.failures, [], 'full runtime must not disable/anchor the fall')
      assert.ok(result.landed, 'full runtime must physically land on generated terrain')
      assert.ok(states.at(-1).velocity.y > -5, 'real collision must arrest the fall after impact')
      if (prefetched) assert.equal(result.completions.length, 0, 'ordinary prefetched fall has no emergency synchronous work')
      else assert.ok(result.completions.length > 0, 'cold boundary must exercise the former freeze')
    } finally {
      await page.evaluate(() => {
        window.__archon.X.world.ensurePhysicsCoverage = window.__runtimeFallQA.ensure
      })
    }
  }
  return results
}

/** Deliberate missing-data injection after a real driving route, not a seamless-route claim. */
export async function evictCollisionDuringMotionQA(page, steps = 60) {
  return page.evaluate((steps) => {
    const { engine, X } = window.__archon
    window.__restoreWorldUpdate = X.world.update.bind(X.world)
    X.world.update = () => {}
    X.world.clearAll()
    const ensure = X.world.ensurePhysicsCoverage.bind(X.world),
      qa = { chunks: 0, peakMs: 0, violations: [] },
      b = [...X.phys.owners.values()].find((o) => o.kind === 'vehicle' && o.part !== 'boat').ref
    X.world.ensurePhysicsCoverage = (...args) => {
      const start = performance.now(),
        count = ensure(...args)
      qa.chunks += count
      qa.peakMs = Math.max(qa.peakMs, performance.now() - start)
      if (count > 4) qa.violations.push('unbounded immediate coverage')
      return count
    }
    try {
      for (let i = 0; i < steps; i++) {
        const p = { ...b.physics.body.translation() },
          v = b.physics.body.linvel()
        engine.fixedStep(1 / 60)
        if (b.suspended || !b.physics.body.isEnabled()) qa.violations.push('active body disabled')
        if (!X.world.physicsCoverageReady(p.x, p.z, 2, v.x / 60, v.z / 60)) qa.violations.push('integrated without collision coverage')
      }
    } finally {
      X.world.ensurePhysicsCoverage = ensure
    }
    return qa
  }, steps)
}
