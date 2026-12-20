import assert from 'node:assert/strict'
import * as THREE from 'three'
import { AudioCueGate } from '../src/engine/audio/voice-gate'
import { AudioManagerImpact } from '../src/engine/audio/manager-methods/impact'
import { AudioManagerShot } from '../src/engine/audio/manager-methods/shot'
import { AudioManager } from '../src/engine/audio/manager'

const gate = new AudioCueGate(3)
assert.equal(gate.allow('a', 0, 100, 0, 2), true)
assert.equal(gate.allow('a', 0, 100, 0, 2), true)
assert.equal(gate.allow('a', 0, 100, 0, 2), false, 'per-cue voice cap blocks a third overlapping cue')
assert.equal(gate.allow('b', 0, 100), true)
assert.equal(gate.activeCount, 3)
assert.equal(gate.allow('c', 0, 50), false, 'global cap prevents additional voice allocation')
assert.equal(gate.allow('urgent', 0, 50, 20, 1, true), true, 'priority cues can bypass the global cap')
assert.equal(gate.allow('urgent', 10, 50, 20, 1, true), false, 'priority still respects its own cooldown')
assert.equal(gate.allow('a', 100, 100, 20, 2), true, 'expired voices are pruned')

const manager = new AudioManager()
manager.ready = true
manager.ctx = { currentTime: 2 } as AudioContext
let outputs = 0
manager.synthesis.out = () => {
  outputs++
  return {} as AudioNode
}
manager.synthesis.noise = () => {}
manager.synthesis.tone = () => {}
for (let i = 0; i < 12; i++) AudioManagerImpact.call(manager, new THREE.Vector3(), 'flesh')
assert.equal(outputs, 6, 'combat impacts share a bounded per-cue voice allowance')
const originalRandom = Math.random
try {
  let draws = 0
  Math.random = () => {
    draws++
    return 0.5
  }
  AudioManagerImpact.call(manager, new THREE.Vector3(), 'flesh')
  assert.equal(draws, 2, 'a dropped impact preserves the RNG draws its procedural noise would have used')
  ;(manager.ctx as any).currentTime += 0.2
  AudioManagerImpact.call(manager, new THREE.Vector3(), 'flesh')
  assert.equal(outputs, 7, 'new impact voices are admitted after earlier cues expire')

  const shots = new AudioManager()
  shots.ready = true
  shots.ctx = { currentTime: 5 } as AudioContext
  let shotOutputs = 0
  shots.synthesis.out = () => {
    shotOutputs++
    return {} as AudioNode
  }
  shots.synthesis.noise = () => {}
  shots.synthesis.tone = () => {}
  for (let i = 0; i < 9; i++) AudioManagerShot.call(shots, 'rifle')
  assert.equal(shotOutputs, 8)
  assert.equal(draws, 6, 'a dropped rifle cue preserves both noise layers’ random draws')
} finally {
  Math.random = originalRandom
}

console.log('AUDIO CUE GATE OK: caps, priority, cooldown, combat integration and RNG isolation')
