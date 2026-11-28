// Эталон e55765b: записан до переноса построителя и процедурного контекста.
import './stubs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { B } from '../src/engine/sites/builder'
import { buildProc } from '../src/engine/sites/procedural'
import { mulberry } from '../src/engine/noise'
import type { Site } from '../src/engine/terrain'
import type { Gap } from '../src/engine/sites/types'

const result: Record<string, string> = {}
let draws: number[] = []
const make = (type = 'hub', x = 384, z = -768, value = 173) => {
  const random = mulberry(value)
  draws = []
  const site: Site = {
    id: `test:${type}:${x}:${z}`,
    type,
    ci: x / 384,
    cj: z / 384,
    x,
    z,
    y0: 7.25,
    r: 30,
    name: 'Эталон',
  }
  return new B(site, () => {
    const v = random()
    draws.push(v)
    return v
  })
}
const record = (key: string, b: B, returned?: unknown) => {
  result[key] = createHash('sha256')
    .update(
      JSON.stringify({
        specs: b.specs,
        shells: b.hubShells,
        n: b.n,
        draws,
        returned,
      }),
    )
    .digest('hex')
}
for (const type of ['hub', 'ruin']) {
  const b = make(type)
  record(type + ':id', b, [b.id(), b.id('c'), b.id(''), b.id('light-')])
  const add = b.add({ id: 'fixed', k: 'box', x: 1, y: 2, z: 3 })
  assert.strictEqual(add, b)
  record(type + ':add-explicit', b)
  b.add({ k: 'box', x: 1, y: 2, z: 3 })
  b.add({ id: undefined, k: 'box', x: 1, y: 2, z: 3 })
  record(type + ':add-auto-and-undefined', b)
  const steps: [string, () => unknown, boolean?][] = [
    ['box-default', () => b.box(1, 2, 3, 4, 5, 6, 'rust'), true],
    [
      'box-options',
      () =>
        b.box(-1, -2, -3, 1, 2, 3, 'dark', {
          ry: 0.7,
          solid: false,
          tilt: [0.1, 0.2],
        }),
      true,
    ],
    ['furn', () => b.furn('bed', 1, 2), true],
    ['furn-rotated', () => b.furn('chair', -3, 5, 0.2, 1.5), true],
    ['crate', () => b.crate(1, 2), true],
    ['crate-custom', () => b.crate(1, 2, -0.5, 1.7), true],
    ['barrel', () => b.barrel(1, 2), true],
    ['barrel-custom', () => b.barrel(1, 2, 1.5, 'blue'), true],
    ['lamp', () => b.lamp(4, 5), true],
    ['lamp-custom', () => b.lamp(4, 5, 'red', 2.7), true],
    ['ceil-lamp', () => b.ceilLamp(4, 5, 2.7), true],
    ['ceil-lamp-custom', () => b.ceilLamp(4, 5, 2.7, 'white'), true],
    ['container', () => b.container(1, 2, 3, 0.5, 'Ящик', [['a_9mm', 3]]), true],
    [
      'container-override',
      () =>
        b.container(1, 2, 3, 0.5, 'Ящик', [], {
          id: 'loot',
          x: 99,
          k: 'custom',
          locked: 2,
        }),
      true,
    ],
    ['terminal', () => b.terminal(1, 2, 0.5, 'proc:1:2'), true],
    ['terminal-height', () => b.terminal(1, 2, 0.5, 'proc:3:4', 1.5), true],
    ['door', () => b.door(1, 2, 3, 4, 0.5), true],
    ['door-override', () => b.door(1, 2, 3, 4, 0.5, { id: 'door', y: 99, locked: true }), true],
    ['device', () => b.device(1, 2, 'relay'), true],
    ['device-override', () => b.device(1, 2, 'relay', 1.5, { ly: 4, z: 99 }), true],
    ['npc-known', () => b.npc('kira', 99, 88), true],
    ['npc-unknown', () => b.npc('unknown', 99, 88), true],
    ['enemy', () => b.enemy('raider', 1, 2), true],
    [
      'enemy-patrol',
      () =>
        b.enemy('hound', 1, 2, {
          patrol: [
            [-1, 3],
            [4, -5],
          ],
          y: 99,
          alert: true,
        }),
      true,
    ],
    ['pickup', () => b.pickup('a_9mm', 3, 1, 2), true],
    ['pickup-height', () => b.pickup('m_bandage', 2, 1, 2, 1.5), true],
    ['secret', () => b.secret(1, 2, 3, 4, 5, 0.5), true],
    ['secret-override', () => b.secret(1, 2, 3, 4, 5, 0.5, { id: 'hidden', x: 99 }), true],
    ['rock', () => b.rock(1, 2, 3), true],
    ['tent', () => b.tent(4, 5, 0.7)],
  ]
  for (const [name, run, chain] of steps) {
    const value = run()
    if (chain) assert.strictEqual(value, b)
    else assert.equal(value, undefined)
    record(type + ':' + name, b)
  }
}
const gaps: Gap[][] = [
  [],
  [{ c: 0, w: 2.6 }],
  [
    { c: 2, w: 1, bottom: 1, top: 2.2 },
    { c: -2, w: 2, top: 2.8 },
  ],
  [{ c: 0, w: 0.02, top: 3.98 }],
  [{ c: 0, w: 20, bottom: 0, top: 6 }],
  [
    { c: 1, w: 4 },
    { c: -1, w: 4 },
  ],
]
for (const axis of ['x', 'z'] as const)
  for (const height of [0.02, 2.8, 4])
    for (const [i, opening] of gaps.entries()) {
      const b = make()
      const original = JSON.stringify(opening)
      assert.equal(b.wall(axis, 3, -5, 5, height, 0.4, 'concrete', opening), undefined)
      assert.equal(JSON.stringify(opening), original, 'Сортировка не меняет входные проёмы')
      record(`wall:${axis}:${height}:${i}`, b)
    }
for (const type of ['hub', 'ruin'])
  for (const door of ['n', 's', 'e', 'w', null] as const)
    for (const [i, options] of [
      {},
      { roof: false, floor: false },
      { t: 0.25, doorW: 1.8, doorH: 2.2, roofMat: 'rust' },
      {
        skip: { n: true, e: true },
        gaps: { s: [{ c: 2, w: 1, bottom: 1, top: 2.3 }] },
      },
    ].entries()) {
      const b = make(type)
      const start = b.specs.length
      assert.equal(b.building(1, -2, 10, 8, 4, door, 'brick', options), undefined)
      if (type === 'hub') {
        assert.strictEqual(b.hubShells[0].options, options)
        b.hubShells[0].specs.forEach((sp, j) => assert.strictEqual(sp, b.specs[start + j]))
      } else assert.equal(b.hubShells.length, 0)
      record(`building:${type}:${door}:${i}`, b)
    }
for (const type of ['ruin', 'camp', 'bunker', 'outpost', 'lab', 'hamlet', 'unknown'])
  for (const [x, z] of [
    [0, 0],
    [384, -768],
    [-2304, 1536],
  ])
    for (const seed of [0, 1, 173, 1927, 9999]) {
      const b = make(type, x, z, seed)
      assert.equal(buildProc(b), undefined)
      record(`proc:${type}:${x}:${z}:${seed}`, b)
    }
// Проверяем не только результат генерации, но и тип fluent API у наследников.
class Probe extends B {
  adds = 0
  walls = 0
  override add(...args: Parameters<B['add']>) {
    this.adds++
    return super.add(...args)
  }
  override wall(...args: Parameters<B['wall']>) {
    this.walls++
    return super.wall(...args)
  }
}
const probe = new Probe(make().s, () => 0.5)
const chains: Probe[] = [
  probe.add({ k: 'box', x: 0, y: 0, z: 0 }),
  probe.box(0, 0, 0, 1, 1, 1, 'rust'),
  probe.furn('bed', 0, 0),
  probe.crate(0, 0),
  probe.barrel(0, 0),
  probe.lamp(0, 0),
  probe.ceilLamp(0, 0, 3),
  probe.container(0, 0, 0, 0, 'Ящик', []),
  probe.terminal(0, 0, 0, 'proc:1:2'),
  probe.door(0, 0, 2, 3, 0),
  probe.device(0, 0, 'relay'),
  probe.npc('unknown'),
  probe.enemy('hound', 0, 0),
  probe.pickup('a_9mm', 1, 0, 0),
  probe.secret(0, 0, 0, 2, 3, 0),
  probe.rock(0, 0, 1),
]
chains.forEach((b) => assert.strictEqual(b, probe))
const beforeAdds = probe.adds
probe.building(0, 0, 10, 8, 4, 's')
assert.equal(probe.walls, 4, 'Рецепт вызывает переопределённый wall')
assert.ok(probe.adds > beforeAdds, 'Рецепты вызывают переопределённый add')
const fixture = new URL('./fixtures/site-builder.json', import.meta.url)
if (process.env.RECORD_SITE_BUILDER === '1') writeFileSync(fixture, JSON.stringify(result, null, 2) + '\n')
assert.deepEqual(result, JSON.parse(readFileSync(fixture, 'utf8')))
console.log(`SITE BUILDER OK: ${Object.keys(result).length} точных контрактов примитивов, проёмов, оболочек, объектов, ID и procedural RNG`)
