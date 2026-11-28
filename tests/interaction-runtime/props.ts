// Эталон 58bfd4a: записан до выделения стадий движения, диалогов, дверей и props.
import '../stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { X } from '../../src/engine/ctx'
import { registerPickup, removeProp, renderProps, spawnDrop, spawnProp, stepPropLogic, syncProps } from '../../src/engine/interact/props'

import { record, reset } from './harness'

export function testProps() {
  for (const variant of [
    'crate',
    'barrel',
    'grenade',
    'item',
    'unknown',
    'saved',
    'removed',
    'pickup',
    'drop',
    'expired',
    'fallen',
    'fuse',
  ]) {
    reset(true)
    if (variant === 'saved') X.propMods.qa = [6, 2, -4]
    if (variant === 'removed') X.propMods.qa = [0, -9999, 0]
    const p = spawnProp(
      'qa',
      ['crate', 'barrel', 'grenade', 'item', 'unknown'].includes(variant)
        ? variant
        : variant === 'fuse'
          ? 'grenade'
          : variant === 'expired'
            ? 'item'
            : 'crate',
      'fuel',
      2,
      1,
      3,
      1.2,
      'test',
    )
    if (variant === 'drop') spawnDrop('a_9mm', 3, new THREE.Vector3(2, 1, 3), new THREE.Vector3(1, 2, 3))
    const poses: unknown[] = []
    if (p) {
      if (variant === 'pickup') {
        p.pickup = { item: 'a_9mm', n: 3, quest: 'main_power' }
        registerPickup(p, 'test')
        calls.push(['prompt', X.interactables[0].prompt()])
        X.interactables[0].act()
        X.interactables[0]?.act()
      }
      if (!p.dead) {
        p.body.setTranslation({ x: 4, y: variant === 'fallen' ? -500 : 2, z: 5 }, true)
        syncProps()
        renderProps(0.35)
        poses.push([p.mesh.position.toArray(), p.mesh.quaternion.toArray(), p.home, p.mass, p.hp, p.explosive])
        if (variant === 'expired') X.now = 1000
        if (variant === 'fuse') p.fuse = 0.01
        stepPropLogic(0.1)
      }
    }
    record(`prop:${variant}`, [
      poses,
      X.props.map((p) => [p.id, p.kind, p.body.translation(), p.body.linvel(), p.pickup, p.fuse, p.dead]),
      X.interactables.map((i) => [i.id, i.prompt()]),
      X.propMods,
      X.fxMeshes.map((f) => f.kind),
      X.noises,
    ])
    for (const p of [...X.props]) {
      removeProp(p)
      removeProp(p)
    }
    assert.equal(X.props.length, 0)
  }
}

import { calls } from './harness'
