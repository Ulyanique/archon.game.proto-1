import assert from 'node:assert/strict'

/** Explicit collider-only fault fixture, not natural scenery or a driven route.
 * Kept separate from the normal route; no vehicle/player pose or velocity writes.
 */
export async function blockedEgressFixture(page, shot, kind, harbor) {
  await page.evaluate(
    ({ kind, harbor }) => {
      const { X, engine } = window.__archon
      const b = [...X.phys.owners.values()].find(
        (o) => o.kind === 'vehicle' && (kind === 'boat' ? o.part === 'boat' : o.part !== 'boat'),
      )?.ref
      if (!b?.occupied) throw new Error('egress fixture requires an occupied vehicle')
      const walls =
        kind === 'boat'
          ? [X.phys.staticBox(harbor.x + 14, harbor.y + 1, harbor.z + 1.5, 5, 1, 0.025, 0, { kind: 'static' })]
          : [-1, 1].map((side) => {
              const p = b.local(side * 0.85, 0.35, -0.4)
              return X.phys.staticBox(p.x, p.y, p.z, 0.025, 1, 2.5, b.yaw(), { kind: 'static' })
            })
      window.__egressWalls = walls
      engine.fixedStep(1 / 60) // update Rapier queries through the real simulation
    },
    { kind, harbor },
  )
  const seated = () =>
    page.evaluate((kind) => {
      const { X } = window.__archon
      const b = [...X.phys.owners.values()].find(
        (o) => o.kind === 'vehicle' && (kind === 'boat' ? o.part === 'boat' : o.part !== 'boat'),
      )?.ref
      return {
        occupied: b.occupied,
        mass: b.physics.body.mass(),
        enabled: X.player.col.isEnabled(),
        player: X.player.pos.toArray(),
        prev: X.player.prev.toArray(),
        body: X.player.body.translation(),
        vehicle: b.physics.body.translation(),
        velocity: b.physics.body.linvel(),
      }
    }, kind)
  try {
    const before = await seated()
    await page.keyboard.press('KeyE')
    assert.deepEqual(await seated(), before, `${kind}: E must not cross an intermediate thin wall or alter the seat`)
    await shot('fault-egress-thin-walls')
    return { kind, rejected: true, unchanged: true, colliderOnly: true }
  } finally {
    await page.evaluate(() => {
      const { X } = window.__archon
      for (const wall of window.__egressWalls ?? []) X.phys.removeCollider(wall)
      delete window.__egressWalls
    })
  }
}
