// Эталон 58bfd4a: записан до выделения стадий движения, диалогов, дверей и props.
import '../stubs'
import assert from 'node:assert/strict'
import { X } from '../../src/engine/ctx'
import { poseDoor, spawnDoor, updateDoors } from '../../src/engine/interact/doors'
import { G, useGame } from '../../src/game/store'

import { phys, record, reset } from './harness'

export function testDoors() {
  for (const mode of ['hinge', 'up', 'slide'])
    for (const variant of [
      'plain',
      'default-open',
      'gate',
      'key',
      'key-owned',
      'jam',
      'crowbar',
      'open-flag',
      'power',
      'lock-low',
      'lock-mid',
      'lock-high',
    ]) {
      reset(true)
      const spec = {
        id: 'test-door',
        k: 'door',
        x: 3,
        y: 0.2,
        z: 4,
        ry: 0.6,
        w: 1.6,
        h: 2.8,
        mode,
        name: 'Тестовая дверь',
        swing: -1,
        lock: undefined as Record<string, unknown> | undefined,
        openFlag: undefined as string | undefined,
      }
      if (variant === 'default-open') Object.assign(spec, { defaultOpen: true })
      if (variant === 'gate') Object.assign(spec, { gate: true })
      if (['key', 'key-owned'].includes(variant)) spec.lock = { key: 'k_archive', pick: 70 }
      if (variant === 'key-owned') {
        useGame.setState({ inventory: { k_archive: 1 } })
        spec.openFlag = 'archive_open'
      }
      if (variant === 'jam' || variant === 'crowbar') {
        spec.lock = { pick: 50, hack: 'archive_door' }
        useGame.setState({ flags: { 'jam:test-door': true } })
      }
      if (variant === 'crowbar')
        useGame.setState({ inventory: { w_crowbar: 1 }, character: { ...G().character, special: { ...G().character.special, S: 8 } } })
      if (variant === 'open-flag') {
        spec.openFlag = 'qa-open'
        useGame.setState({ flags: { 'qa-open': true } })
      }
      if (variant === 'power') {
        spec.lock = { power: 'archive_breaker', pick: 50 }
        useGame.setState({ flags: { archive_breaker_off: true } })
      }
      if (variant.startsWith('lock-')) {
        spec.lock = { pick: 50 }
        useGame.setState({
          character: { ...G().character, invested: { lockpick: variant === 'lock-high' ? 100 : variant === 'lock-mid' ? 25 : 0 } },
        })
      }
      spawnDoor(spec, 'test')
      const d = X.doors[0],
        i = X.interactables[0],
        poses: unknown[] = []
      for (let action = 0; action < 3; action++) {
        calls.push(['prompt', i.prompt(), i.pos().toArray()])
        i.act()
        for (let t = 0; t < 8; t++) {
          updateDoors(0.2)
          phys.step()
        }
        poses.push([d.open, d.mesh.position.toArray(), d.mesh.quaternion.toArray(), d.body.translation(), d.body.rotation()])
      }
      d.open = 0.3
      poseDoor(d, true)
      assert.equal(phys.owners.get(d.col.handle)?.kind, 'door')
      record(`door:${mode}:${variant}`, [poses, d.body.translation(), i.prompt(), X.noises])
    }
}

import { calls } from './harness'
