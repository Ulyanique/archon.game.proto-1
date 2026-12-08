// Эталон 58bfd4a: записан до выделения стадий движения, диалогов, дверей и props.
import '../stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { X } from '../../src/engine/ctx'
import { Input } from '../../src/engine/player/input'
import { canStand, Carry, lookUpdate, stepPlayer, uiBlocked } from '../../src/engine/player/movement'
import { G, useGame, type GameState } from '../../src/game/store'

import { key, phys, player, record, reset } from './harness'

export function testMovement() {
  const motionCases = [
    'idle',
    'forward',
    'diagonal',
    'sprint',
    'crouch',
    'aim',
    'breath',
    'back',
    'pad',
    'jump',
    'fall',
    'overweight',
    'dead',
    'menu',
    'unlocked',
    'ceiling',
  ]
  for (const environment of ['floor', 'wall', 'step'])
    for (const dt of [1 / 60, 1 / 30])
      for (const mode of motionCases) {
        reset(true)
        phys.staticBox(0, -0.5, 0, 40, 0.5, 40, 0, { kind: 'terrain', surface: 'concrete' })
        if (environment === 'wall') phys.staticBox(0, 1.5, -2, 4, 1.5, 0.3, 0, { kind: 'static' })
        if (environment === 'step') phys.staticBox(0, 0.15, -2, 4, 0.15, 0.5, 0, { kind: 'static' })
        if (mode !== 'idle') key('forward')
        if (mode === 'diagonal') key('right')
        if (mode === 'back') {
          Input.keys.clear()
          key('back')
          key('left')
        }
        if (mode === 'sprint' || mode === 'breath') key('sprint')
        if (mode === 'crouch') key('crouch')
        if (mode === 'aim' || mode === 'breath') Input.mouse.add(2)
        if (mode === 'jump') key('jump')
        if (mode === 'pad') {
          Input.keys.clear()
          Input.pad.mx = 0.8
          Input.pad.mz = -0.8
          Input.pad.aim = true
        }
        if (mode === 'overweight') Carry.ratio = 2.5
        if (mode === 'dead') X.player.dead = true
        if (mode === 'menu') useGame.setState({ menu: 'inventory' })
        if (mode === 'unlocked') useGame.setState({ locked: false })
        if (mode === 'fall') {
          X.player.pos.y = 12
          X.player.prev.copy(X.player.pos)
          X.player.body.setTranslation(X.player.pos, true)
        }
        if (mode === 'ceiling') {
          key('crouch')
          phys.staticBox(0, 1.6, -1, 4, 0.1, 4, 0, { kind: 'static' })
        }
        phys.step()
        const frames: unknown[] = []
        for (let i = 0; i < 90; i++) {
          if (i === 30) {
            Input.keys.clear()
            Input.mouse.clear()
            Object.assign(Input.pad, { mx: 0, mz: 0, aim: false })
          }
          X.now += dt
          X.camera.position.copy(X.player.pos).add(new THREE.Vector3(0, 0.7, 0))
          stepPlayer(dt)
          phys.step()
          if (i % 15 === 0 || i === 89) frames.push(player())
        }
        record(`movement:${environment}:${dt}:${mode}`, [frames, canStand(), uiBlocked()])
      }
  for (const blocker of ['menu', 'dialogue', 'terminal', 'shop', 'jobsOpen', 'paused', 'gameOver', 'locked'] as const) {
    reset(true)
    useGame.setState({
      [blocker]:
        blocker === 'menu'
          ? 'inventory'
          : blocker === 'dialogue'
            ? { npc: 'crowe', node: 'start' }
            : blocker === 'terminal' || blocker === 'shop'
              ? { id: 'test' }
              : blocker === 'locked'
                ? false
                : true,
    } as Partial<GameState>)
    Input.dx = 14
    Input.dy = -9
    Input.pad.lx = 0.7
    Input.pad.ly = -0.4
    lookUpdate(0.1)
    assert.ok(uiBlocked())
    assert.equal(Input.dx, 0)
    assert.equal(Input.dy, 0)
    record(`blocked:${blocker}`, player())
  }
  for (const weapon of ['w_pistol', 'w_sniper'])
    for (const aiming of [false, true])
      for (const accel of [false, true])
        for (const invertY of [false, true]) {
          reset(true)
          useGame.setState({ equipped: { weapon, armor: null }, settings: { ...G().settings, sens: 1.7, sensAim: 0.7, accel, invertY } })
          X.player.aiming = aiming
          Input.dx = 80
          Input.dy = -100
          Input.pad.lx = 0.6
          Input.pad.ly = -0.2
          lookUpdate(0.2)
          record(`look:${weapon}:${aiming}:${accel}:${invertY}`, player())
        }
}
