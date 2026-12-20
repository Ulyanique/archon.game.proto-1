// Эталон f20a3cc: live bindings, модели и анимация до переноса кода.
import './stubs'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import * as THREE from 'three'
import { X, type PlayerState } from '../src/engine/ctx'
import { WEAPONS } from '../src/game/data'
import { useGame } from '../src/game/store'
import * as vm from '../src/engine/player/weapons/view-model'
import * as facade from '../src/engine/player/weapons'
import { node, hash, seed, randomCalls, originalRandom } from './environment/harness'
const result: Record<string, string> = {}
const record = (key: string, value: unknown) => {
  result[key] = hash(value)
}
const pose = () => ({
  id: vm.vm?.id,
  position: vm.vm?.group.position.toArray(),
  rotation: vm.vm?.group.rotation.toArray(),
  target: vm.vmPos.toArray(),
  visible: vm.vm?.group.visible,
  flash: vm.vm?.flash.visible,
  flashRot: vm.vm?.flash.rotation.toArray(),
  flashT: vm.flashT,
  swap: X.player.swap,
  swing: X.player.swing,
  recoil: X.player.recoil,
  rng: randomCalls,
})
try {
  X.scene = new THREE.Scene()
  X.camera = new THREE.PerspectiveCamera()
  X.player = {
    moving: false,
    sprint: false,
    aiming: false,
    swap: 0,
    reload: 0,
    reloadTotal: 1,
    swing: 0,
    recoil: 0,
    held: null,
    dead: false,
    legT: 0,
  } as PlayerState
  X.now = 2.5
  seed()
  vm.initViewModel()
  assert.strictEqual(vm.vmRoot, facade.vmRoot)
  assert.strictEqual(vm.vmPos, facade.vmPos)
  assert.strictEqual(vm.VM_TUNE, facade.VM_TUNE)
  record('init', { tree: node(X.scene), rootLayer: vm.vmRoot.layers.mask, rng: randomCalls })
  for (const id of [...Object.keys(WEAPONS), 'fists']) {
    useGame.setState({ equipped: { weapon: id, armor: null } })
    const old = vm.vm,
      events: unknown[] = []
    old?.flash.geometry.addEventListener('dispose', () => events.push(['flash-geometry', vm.vm === old]))
    ;(old?.flash.material as THREE.Material | undefined)?.addEventListener('dispose', () => events.push(['flash-material', vm.vm === old]))
    seed()
    vm.ensureVM()
    assert.strictEqual(facade.vm, vm.vm)
    const current = vm.vm
    vm.ensureVM()
    assert.strictEqual(vm.vm, current)
    const layers: unknown[] = []
    vm.vmRoot.traverse((o) => layers.push([o.type, o.layers.mask, o.frustumCulled]))
    record('model:' + id, { tree: node(vm.vmRoot), pose: pose(), events, layers })
    for (const mode of ['idle', 'walk', 'sprint', 'aim', 'reload', 'melee', 'held', 'dead'])
      for (const dt of [0, 1 / 120, 1 / 60, 0.2]) {
        Object.assign(X.player, {
          moving: mode === 'walk' || mode === 'sprint',
          sprint: mode === 'sprint',
          aiming: mode === 'aim',
          swap: 0.6,
          reload: mode === 'reload' ? 0.7 : 0,
          reloadTotal: 1.2,
          swing: mode === 'melee' ? 0.17 : 0,
          recoil: 0.8,
          held: mode === 'held' ? {} : null,
          dead: mode === 'dead',
          legT: 2.3,
        })
        vm.vm!.group.position.set(0.1, -0.2, -0.4)
        vm.vm!.group.rotation.set(0.2, -0.1, 0.3)
        vm.flashMuzzle()
        assert.equal(facade.flashT, 0.05)
        seed()
        vm.updateViewModel(dt)
        assert.equal(facade.flashT, vm.flashT)
        record(`${id}:${mode}:${dt}`, pose())
      }
  }
  // Re-init намеренно не сбрасывает модель/вспышку: сохраняем прежнюю семантику.
  const old = vm.vm,
    oldPos = vm.vmPos,
    oldT = vm.flashT
  seed()
  vm.initViewModel()
  assert.strictEqual(vm.vm, old)
  assert.strictEqual(vm.vmPos, oldPos)
  assert.equal(vm.flashT, oldT)
  record('reinit', { tree: node(X.scene), pose: pose() })
  const tune = structuredClone(vm.VM_TUNE)
  try {
    vm.VM_TUNE.hip[0] = 0.31
    vm.VM_TUNE.rot[1] = 0.4
    Object.assign(X.player, { held: null, dead: false, moving: false })
    seed()
    vm.updateViewModel(0.1)
    record('live-tuning', pose())
  } finally {
    Object.assign(vm.VM_TUNE, tune)
  }
  const fixture = new URL('./fixtures/view-model-runtime.json', import.meta.url)
  if (process.env.RECORD_VIEW_MODEL === '1') writeFileSync(fixture, JSON.stringify(result, null, 2) + '\n')
  else
    assert.deepEqual(
      result,
      JSON.parse(readFileSync(fixture, 'utf8')),
      'Изменены view-model, live bindings, RNG, порядок освобождения или анимация',
    )
  console.log(`VIEW MODEL RUNTIME OK: ${Object.keys(result).length} точных контрактов f20a3cc`)
} finally {
  Math.random = originalRandom
}
