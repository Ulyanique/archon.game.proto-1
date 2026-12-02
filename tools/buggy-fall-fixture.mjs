// Full production fixed-step integration, unlike the isolated ramp fixture.
// One explicit initial placement at altitude, then only normal engine steps:
// runtime streaming, input gates, drag, gravity, real terrain/obstacle collisions.
import assert from 'node:assert/strict'
import { join } from 'node:path'

export async function runtimeFallQA(page, out) {
  const results = []
  const modes = [
    { name: 'cold-starved', prefetched: false, updateStreaming: false },
    { name: 'cold-streamed', prefetched: false, updateStreaming: true },
    { name: 'prefetched', prefetched: true, updateStreaming: true },
  ]
  for (const mode of modes) {
    await page.evaluate((mode) => {
      const { prefetched, updateStreaming } = mode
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
      const qa = {
        ...mode,
        b,
        frame: 0,
        completions: [],
        samples: [],
        failures: [],
        updateMs: [],
        updateSpikes: [],
        phaseSpikes: [],
        buildPhaseSpikes: [],
        buildPhaseStats: {},
        physicsPhaseSpikes: [],
        physicsPhaseStats: {},
        phaseCalls: [],
        activateSpikes: [],
        colliderSpikes: [],
        queuedActivationSpikes: [],
        landed: false,
      }
      qa.physicsBuildObserver = X.world.physicsBuildObserver
      X.world.physicsBuildObserver = (chunk, phase, ms) => {
        const stats = (qa.physicsPhaseStats[phase] ??= { calls: 0, totalMs: 0, maxMs: 0 })
        stats.calls++
        stats.totalMs += ms
        stats.maxMs = Math.max(stats.maxMs, ms)
        if (ms > 3) qa.physicsPhaseSpikes.push({ frame: qa.frame, chunk: chunk.key, phase, ms })
      }
      qa.buildPhaseObserver = X.world.buildPhaseObserver
      X.world.buildPhaseObserver = (chunk, phase, ms) => {
        const stats = (qa.buildPhaseStats[phase] ??= { calls: 0, totalMs: 0, maxMs: 0 })
        stats.calls++
        stats.totalMs += ms
        stats.maxMs = Math.max(stats.maxMs, ms)
        if (ms > 3) qa.buildPhaseSpikes.push({ frame: qa.frame, chunk: chunk.key, phase, ms })
      }
      for (const method of ['buildPhysicsData', 'build', 'activatePhys']) {
        const original = X.world[method].bind(X.world)
        qa[method] = original
        X.world[method] = (...args) => {
          const start = performance.now(),
            result = original(...args),
            ms = performance.now() - start
          if (method === 'buildPhysicsData') {
            // This fixture's x=60,z=80 path crosses into forecast chunk 1,1.
            const chunk = args[0],
              pathProgress = chunk?.key === '1,1' && qa.frame <= 6
                ? {
                    terrainReady: !!chunk.verts && !!chunk.idx,
                    roadGeometryReady: chunk.roadGeometryReady,
                    colliderCount: chunk.cols.length,
                    activationProgress: { ...chunk.physBuild },
                  }
                : {}
            qa.phaseCalls.push({ frame: qa.frame, chunk: chunk?.key, ms, complete: result, phys: chunk?.phys, ...pathProgress })
          }
          if (ms > 5)
            qa.phaseSpikes.push({
              method,
              frame: qa.frame,
              ms,
              chunk: args[0]?.key,
              vertices: args[0]?.verts?.length,
              indices: args[0]?.idx?.length,
              specs: args[0]?.specs?.length,
            })
          return result
        }
      }
      qa.onActivate = X.world.onActivate
      X.world.onActivate = (chunk) => {
        const start = performance.now()
        qa.onActivate(chunk)
        const ms = performance.now() - start
        if (ms > 2) qa.activateSpikes.push({ chunk: chunk.key, ms, specs: chunk.specs.length })
      }
      for (const method of ['staticTrimesh', 'staticBox', 'staticBall']) {
        const original = X.phys[method].bind(X.phys)
        qa[method] = original
        X.phys[method] = (...args) => {
          const start = performance.now(),
            collider = original(...args),
            ms = performance.now() - start
          if (ms > 2) qa.colliderSpikes.push({ method, ms, vertices: args[0]?.length, indices: args[1]?.length })
          return collider
        }
      }
      qa.queueUpdate = engine.chunkActivations.update.bind(engine.chunkActivations)
      engine.chunkActivations.update = (...args) => {
        const start = performance.now(),
          count = qa.queueUpdate(...args),
          ms = performance.now() - start
        if (ms > 5) qa.queuedActivationSpikes.push({ frame: qa.frame, ms, count })
        return count
      }
      qa.update = X.world.update.bind(X.world)
      X.world.update = (...args) => {
        const start = performance.now(),
          result = qa.update(...args)
        const ms = performance.now() - start
        qa.updateMs.push(ms)
        if (ms > 8) qa.updateSpikes.push({ frame: qa.frame, ms, chunks: X.world.chunks.size, position: [args[0], args[1]] })
        return result
      }
      qa.ensure = X.world.ensurePhysicsCoverage.bind(X.world)
      X.world.ensurePhysicsCoverage = (...args) => {
        const start = performance.now(),
          count = qa.ensure(...args)
        qa.completions.push({ frame: qa.frame, count, ms: performance.now() - start })
        if (count > 4) qa.failures.push('unbounded emergency footprint')
        return count
      }
      window.__runtimeFallQA = qa
    }, mode)
    const states = []
    try {
      for (const end of [15, 60, 120, 480]) {
        const state = await page.evaluate((end) => {
          const { engine, X } = window.__archon,
            qa = window.__runtimeFallQA,
            { b } = qa,
            body = b.physics.body
          while (qa.frame < end && (!qa.landed || qa.frame < qa.contactFrame + 120)) {
            if (qa.updateStreaming) X.world.update(X.player.pos.x, X.player.pos.z, 1)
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
        await page.screenshot({ path: join(out, `runtime-${mode.name}-${state.frame}.png`) })
      }
      const result = await page.evaluate(() => {
        const qa = window.__runtimeFallQA
        return {
          name: qa.name,
          prefetched: qa.prefetched,
          samples: qa.samples,
          completions: qa.completions,
          failures: qa.failures,
          landed: qa.landed,
          maxUpdateMs: Math.max(...qa.updateMs, 0),
          updateCalls: qa.updateMs.length,
          updateSpikes: qa.updateSpikes,
          phaseSpikes: qa.phaseSpikes,
          buildPhaseSpikes: qa.buildPhaseSpikes,
          buildPhaseStats: qa.buildPhaseStats,
          physicsPhaseSpikes: qa.physicsPhaseSpikes,
          physicsPhaseStats: qa.physicsPhaseStats,
          phaseCalls: qa.phaseCalls,
          activateSpikes: qa.activateSpikes,
          colliderSpikes: qa.colliderSpikes,
          queuedActivationSpikes: qa.queuedActivationSpikes,
        }
      })
      results.push({ ...result, states })
      assert.deepEqual(result.failures, [], 'full runtime must not disable/anchor the fall')
      assert.ok(result.landed, 'full runtime must physically land on generated terrain')
      assert.ok(states.at(-1).velocity.y > -5, 'real collision must arrest the fall after impact')
      if (mode.prefetched) assert.equal(result.completions.length, 0, 'ordinary prefetched fall has no emergency synchronous work')
      else if (!mode.updateStreaming) assert.ok(result.completions.length > 0, 'starved cold boundary must exercise the former freeze')
      else
        assert.ok(
          result.completions.length <= 1,
          'regular streaming should leave at most one bounded emergency boundary, not freeze or cascade',
        )
      assert.ok(result.maxUpdateMs < 40, 'incremental streaming keeps measured cold preparation below the documented safety ceiling')
    } finally {
      await page.evaluate(() => {
        window.__archon.X.world.ensurePhysicsCoverage = window.__runtimeFallQA.ensure
        window.__archon.X.world.buildPhaseObserver = window.__runtimeFallQA.buildPhaseObserver
        window.__archon.X.world.physicsBuildObserver = window.__runtimeFallQA.physicsBuildObserver
        const { X, engine } = window.__archon,
          qa = window.__runtimeFallQA
        engine.chunkActivations.update = qa.queueUpdate
        X.world.update = qa.update
        X.world.onActivate = qa.onActivate
        for (const method of ['staticTrimesh', 'staticBox', 'staticBall']) X.phys[method] = qa[method]
        for (const method of ['buildPhysicsData', 'build', 'activatePhys']) X.world[method] = qa[method]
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
