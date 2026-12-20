// Эталон 32295a8: зафиксирован до выделения районов сайтов, стадий чанка и фабрик актёров.
import './stubs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import * as THREE from 'three'
import { B } from '../src/engine/sites/builder'
import { buildHub } from '../src/engine/sites/hub'
import { buildArchive } from '../src/engine/sites/archive'
import { chunkSpecs } from '../src/engine/sites/chunks'
import { siteSpecCache, siteSpecsFor } from '../src/engine/sites/catalog'
import { mulberry } from '../src/engine/noise'
import { siteForCell, type Site } from '../src/engine/terrain'
import { X } from '../src/engine/ctx'
import { Physics } from '../src/engine/physics'
import { createPlayer } from '../src/engine/player/body'
import * as spawning from '../src/engine/actors/spawning'
import { type Spec } from '../src/engine/sites'
import { ENEMIES } from '../src/game/data'
import { NPCS } from '../src/game/story'
import { bus } from '../src/game/logic'
import { G, newCharacter, useGame } from '../src/game/store'

const result: Record<string, string> = {}
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const record = (name: string, value: unknown) => {
  result[name] = hash(value)
}
const originalRandom = Math.random
let randomCalls = 0
const seed = () => {
  const r = mulberry(1927)
  randomCalls = 0
  Math.random = () => {
    randomCalls++
    return r()
  }
}
let calls: unknown[] = []
const off = bus.on('dialogueOpen', (id) => calls.push(['dialogueOpen', id]))
const firstPhysics = await Physics.create()
let phys = firstPhysics
const reset = () => {
  phys.world.free()
  phys = new Physics()
  Math.random = originalRandom
  X.phys = phys
  X.scene = new THREE.Scene()
  X.actors = []
  X.interactables = []
  X.now = 10
  createPlayer(10, 2, 20)
  calls = []
  useGame.setState({
    character: newCharacter(),
    flags: {},
    quests: {},
    dialogue: null,
    menu: null,
    notes: [],
    log: [],
    inventory: {},
    money: 0,
    rep: { settlers: 0, machines: -10, cult: 0, raiders: 0 },
    companion: { id: 'kira', active: false, present: false, waiting: false, approval: 0 },
    note: (text, kind) => {
      calls.push(['note', text, kind])
    },
  })
}
const snapshot = () => ({
  actors: X.actors.map((a) => ({
    id: a.id,
    name: a.name,
    kind: a.kind,
    model: a.model.kind,
    scale: a.scale,
    height: a.height,
    cOff: a.cOff,
    hp: a.hp,
    maxHp: a.maxHp,
    def: a.def,
    npc: a.npc,
    npcId: a.npcId,
    chunk: a.chunk,
    tier: a.tier,
    dmgMul: a.dmgMul,
    guard: a.guard,
    raid: a.raid,
    alertSpec: a.alertSpec,
    wander: a.wander,
    hover: a.hover,
    patrol: a.patrol,
    idleT: a.idleT,
    pos: a.pos.toArray(),
    prev: a.prev.toArray(),
    home: a.home.toArray(),
    body: a.body.translation(),
    collider: [a.col.shapeType(), a.col.radius(), a.col.halfHeight(), a.col.friction()],
    hostile: a.hostile,
    talking: a.talking,
    geometry: (() => {
      const rows: unknown[] = []
      a.group.traverse((o) => {
        const m = o as THREE.Mesh
        const bytes = (array: ArrayBufferView) =>
          createHash('sha256')
            .update(new Uint8Array(array.buffer, array.byteOffset, array.byteLength))
            .digest('hex')
        const geometry = m.geometry
          ? [
              Object.entries(m.geometry.attributes).map(([name, attr]) => [
                name,
                attr.itemSize,
                attr.normalized,
                bytes(attr instanceof THREE.BufferAttribute ? attr.array : attr.data.array),
              ]),
              m.geometry.index ? bytes(m.geometry.index.array) : null,
            ]
          : null
        const materials = (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).map((material) => {
          const colored = material as THREE.MeshStandardMaterial
          return [
            material.type,
            colored.color?.getHex(),
            colored.emissive?.getHex(),
            colored.emissiveIntensity,
            colored.roughness,
            colored.metalness,
            material.opacity,
            material.transparent,
            material.side,
          ]
        })
        rows.push([o.type, o.position.toArray(), o.quaternion.toArray(), o.scale.toArray(), geometry, materials])
      })
      return hash(rows)
    })(),
  })),
  interactions: X.interactables.map((i) => [i.id, i.chunk, i.kind, i.radius, i.pos().toArray(), i.prompt()]),
  ownerIds: [...phys.owners.values()].map((o) => [o.kind, o.ref?.id]),
  scene: X.scene.children.length,
  flags: G().flags,
  rep: G().rep,
  dialogue: G().dialogue,
  calls,
  randomCalls,
})
try {
  // Общий B и его r/n/specs: проверяем порядок присвоения ID, RNG и следующий результат RNG.
  for (const [name, build] of Object.entries({ hub: buildHub, archive: buildArchive }))
    for (const [x, z, y0] of [
      [0, 0, 0],
      [384, -768, 12.5],
      [-1024, 256, -4.2],
    ])
      for (const n of [0, 173, 1927]) {
        const s: Site = { id: 'test:' + name, ci: 0, cj: 0, x, z, y0, r: 70, type: name, name }
        const r = mulberry(n)
        let draws = 0
        const b = new B(s, () => {
          draws++
          return r()
        })
        build(b)
        record(`site:${name}:${x}:${z}:${n}`, [b.specs, b.hubShells, b.n, draws, r()])
        assert.equal(new Set(b.specs.map((s) => s.id)).size, b.specs.length, 'ID спецификаций уникальны')
      }
  const kinds = new Set<string>()
  for (let x = -12; x <= 12; x++)
    for (let z = -12; z <= 12; z++) {
      const specs = chunkSpecs(x, z)
      specs.forEach((s) => kinds.add(s.k))
      record(`chunk:${x}:${z}`, specs)
      assert.deepEqual(chunkSpecs(x, z), specs, 'Порядок запроса чанков не влияет на генерацию')
    }
  for (const k of ['rock', 'enemy', 'wire', 'container', 'pickup', 'prop', 'box']) assert.ok(kinds.has(k), `Покрыт генератор ${k}`)
  siteSpecCache.clear()
  for (let x = 12; x >= -12; x--)
    for (let z = 12; z >= -12; z--) {
      assert.equal(hash(chunkSpecs(x, z)), result[`chunk:${x}:${z}`], 'Обратный порядок загрузки даёт тот же исходный чанк')
    }
  const hub = siteForCell(0, 0)!
  const cached = siteSpecsFor(hub)
  assert.equal(siteSpecsFor(hub), cached, 'Сохраняется identity кэша сайта')
  siteSpecCache.clear()
  assert.deepEqual(siteSpecsFor(hub), cached, 'Очистка кэша не меняет спецификации')
  for (const type of [...Object.keys(ENEMIES), 'unknown'])
    for (const variant of ['normal', 'far', 'guard', 'dead', 'archive-dead', 'pad-patrol']) {
      reset()
      const spec: Spec = { id: 'enemy:' + type, k: 'enemy', type, x: variant === 'far' ? 1800 : 12, y: 3, z: -4 }
      if (variant === 'guard' || variant === 'archive-dead') spec.guard = 'archive'
      if (variant === 'dead') useGame.setState({ flags: { ['dead:' + spec.id]: true } })
      if (variant === 'archive-dead') useGame.setState({ flags: { archive_dead: true } })
      if (variant === 'pad-patrol')
        Object.assign(spec, {
          pad: true,
          raid: true,
          alert: true,
          wander: true,
          patrol: [
            [1, 2],
            [3, 4],
          ],
        })
      const before = spawning.counter
      seed()
      const a = spawning.spawnEnemy(spec, 'test')
      assert.equal(spawning.counter - before, a ? 1 : 0, 'Счётчик увеличивается только при создании')
      if (a) assert.equal(phys.owners.get(a.col.handle)?.ref, a)
      record(`enemy:${type}:${variant}`, snapshot())
      spawning.removeActorsOfChunk('other')
      if (a) assert.equal(X.actors[0], a)
      spawning.removeActorsOfChunk('test')
      assert.equal(X.actors.length, 0)
      assert.equal(phys.owners.size, 1, 'Коллайдер игрока не удалён')
    }
  for (const npc of [...Object.keys(NPCS), 'unknown'])
    for (const variant of ['normal', 'dead-npc', 'dead-spec', 'generic', 'hostile', 'recruited']) {
      reset()
      const spec: Spec = { id: 'npc-test:' + npc, k: 'npc', npc, x: 5, y: 1, z: -3 }
      if (variant === 'dead-npc' || variant === 'generic') useGame.setState({ flags: { ['dead:' + npc]: true } })
      if (variant === 'generic') Object.assign(spec, { generic: true, name: 'Местный житель' })
      if (variant === 'dead-spec') useGame.setState({ flags: { ['dead:' + spec.id]: true } })
      if (variant === 'hostile') useGame.setState({ flags: { ['hostile:' + npc]: true } })
      if (variant === 'recruited') useGame.setState({ companion: { ...G().companion, active: true } })
      const before = spawning.counter
      seed()
      const a = spawning.spawnNpc(spec, 'town')
      assert.equal(spawning.counter - before, a ? 1 : 0)
      if (a) {
        assert.equal(phys.owners.get(a.col.handle)?.ref, a)
        const i = X.interactables[0]
        i.act()
        a.pos.x += 2
        assert.equal(i.pos().x, a.pos.x, 'Prompt следует за живой позицией NPC')
        bus.emit('dialogueClose')
        assert.equal(a.talking, false)
        bus.emit('hostile', npc)
        assert.equal(a.hostile, true)
      }
      record(`npc:${npc}:${variant}`, snapshot())
    }
  for (const active of [false, true]) {
    reset()
    seed()
    useGame.setState({ companion: { ...G().companion, active } })
    const before = spawning.counter
    const a = spawning.spawnCompanion()
    assert.ok(a)
    assert.equal(spawning.spawnCompanion(), null)
    assert.equal(spawning.counter, before + 1)
    X.interactables[0].act()
    record(`companion:${active}`, snapshot())
    spawning.removeCompanion()
    spawning.removeCompanion()
    assert.equal(X.actors.length, 0)
    assert.equal(X.interactables.length, 0)
    assert.equal(phys.owners.size, 1)
  }
  const fixture = new URL('./fixtures/generation-lifecycle.json', import.meta.url)
  if (process.env.RECORD_GENERATION === '1') writeFileSync(fixture, JSON.stringify(result, null, 2) + '\n')
  else
    assert.deepEqual(
      result,
      JSON.parse(readFileSync(fixture, 'utf8')),
      'Изменились процедурная последовательность или жизненный цикл актёров',
    )
  console.log(`GENERATION/LIFECYCLE OK: ${Object.keys(result).length} точных контрактов 32295a8`)
} finally {
  Math.random = originalRandom
  off()
  phys.world.free()
}
