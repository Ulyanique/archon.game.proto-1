import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import type { Actor } from '../src/engine/actors/actor'
import { X } from '../src/engine/ctx'
import { lampGain, skyLight, updatePlayerLight } from '../src/engine/light/exposure'
import { LanternField } from '../src/engine/light/lanterns'
import { holdAtLight } from '../src/engine/light/shy'
import { litLanterns, playerLight, resetLight, SAFE_RADIUS, sightInLight, visibilityOf } from '../src/engine/light/state'
import { Physics } from '../src/engine/physics'
import { createPlayer } from '../src/engine/player/body'
import { LANTERN_HOURS, LANTERN_ITEM, MAX_LANTERNS, hoursLeft, placedLanterns, withPlaced, withRefilled, withTaken } from '../src/game/lanterns'
import { count } from '../src/game/logic'
import { G, useGame } from '../src/game/store'

// ── заметность ──
assert.equal(sightInLight(null, 1), 0.72, 'без расчёта света действует прежнее правило ночи')
assert.equal(sightInLight(1, 0), 1, 'днём дальность прежняя')
assert.ok(sightInLight(0.1, 1) < 0.72 && sightInLight(0.95, 1) > 0.9, 'в темноте видно хуже, под лампой почти как днём')
assert.ok(lampGain(70, 26, 3) > lampGain(70, 26, 8) && lampGain(70, 26, 26) === 0 && lampGain(0, 26, 1) === 0)
assert.ok(skyLight(0, false, false) === 1 && skyLight(1, false, false) < 0.2 && skyLight(0, true, true) < 0.1)
assert.deepEqual([0.1, 0.5, 0.9].map(visibilityOf), ['dark', 'dim', 'lit'])

// ── заряд ──
const at = { x: 0, y: 0, z: 0, ry: 0 }
assert.equal(withPlaced({}, at, 5, 0), null, 'нет фонаря — нечего ставить')
let flags = withPlaced({}, at, 5, 2)!
const [one] = placedLanterns(flags)
assert.equal(hoursLeft(one, 5), LANTERN_HOURS)
assert.equal(hoursLeft(one, 9), LANTERN_HOURS - 4)
assert.equal(hoursLeft(one, 500), 0)
flags = withTaken(flags, one.id, 9)!
assert.equal(placedLanterns(flags).length, 0)
flags = withPlaced(flags, at, 9, 2)!
assert.equal(hoursLeft(placedLanterns(flags)[0], 9), LANTERN_HOURS, 'сначала ставится полный')
flags = withPlaced(flags, at, 9, 1)!
assert.equal(hoursLeft(placedLanterns(flags)[1], 9), LANTERN_HOURS - 4, 'перестановка не накручивает часы')
assert.notEqual(placedLanterns(flags)[0].id, placedLanterns(flags)[1].id)
flags = withRefilled(flags, placedLanterns(flags)[1].id, 30)!
assert.equal(hoursLeft(placedLanterns(flags)[1], 30), LANTERN_HOURS)
assert.equal(withTaken(flags, 'нет такого', 1), null)
let full: Record<string, unknown> = {}
for (let i = 0; i < MAX_LANTERNS; i++) full = withPlaced(full, at, 1, 1)!
assert.equal(withPlaced(full, at, 1, 1), null, 'число фонарей ограничено')
assert.deepEqual(placedLanterns({ lanterns: [null, 'мусор', { id: 'a', x: NaN }, { id: 'b', ...at, until: 3 }] }).map((item) => item.id), ['b'], 'битые записи сохранения пропускаются')

// ── фонарь в мире ──
X.phys = await Physics.create()
X.scene = new THREE.Scene()
X.now = 10
X.interactables = []
createPlayer(0, 1, 0)
X.phys.staticBox(0, -0.05, 0, 30, 0.05, 30, 0, { kind: 'static' })
const wall = X.phys.staticBox(0, 1, -0.9, 2, 2, 0.1, 0, { kind: 'static' })
X.phys.world.step()
useGame.setState({ screen: 'game', time: 22, flags: {}, inventory: { [LANTERN_ITEM]: 1, e_battery: 1 } })
const field = new LanternField()
field.place()
const lantern = placedLanterns(G().flags)[0]
assert.ok(lantern && Math.abs(lantern.y) < 0.02, 'стоит на полу')
assert.ok(lantern.z > -0.8, 'перед стеной, а не внутри неё')
assert.equal(count(LANTERN_ITEM), 0)
assert.equal(litLanterns.length, 1)
const model = X.scene.getObjectByName(lantern.id)!
assert.ok(model)
const item = () => X.interactables.find((entry) => entry.id === lantern.id)!
assert.match(item().prompt()!, /Забрать фонарь \(заряда на 10 ч\)/)
useGame.setState({ time: 40 })
field.update(1)
assert.equal(litLanterns.length, 0, 'батарея села')
assert.equal(item().prompt(), 'Заменить батарею в фонаре')
item().act()
assert.equal(count('e_battery'), 0)
assert.equal(litLanterns.length, 1)
field.reset()
assert.equal(X.scene.getObjectByName(lantern.id), undefined)
field.update(1)
assert.ok(X.scene.getObjectByName(lantern.id), 'после загрузки фонарь появляется из сохранения')
item().act()
assert.equal(count(LANTERN_ITEM), 1)
assert.equal(X.interactables.length, 0)
field.place()
X.phys.world.removeCollider(wall, false)

// ── заметность по настоящим лампам ──
updatePlayerLight(1, [], () => false)
assert.equal(playerLight.level, null, 'без атмосферы расчёт молчит и не падает')
X.atmo = { night: 1 } as typeof X.atmo
const lamp = new THREE.PointLight(0xffffff, 13, 15, 1.6)
lamp.position.set(0, 2.2, 3)
const settle = (lamps: THREE.PointLight[]) => { for (let i = 0; i < 20; i++) updatePlayerLight(1, lamps, () => false); return playerLight.level! }
X.phys.world.step()
const dark = settle([]), lit = settle([lamp])
assert.ok(dark < 0.2 && lit > 0.6, `под лампой заметнее: ${dark.toFixed(2)} → ${lit.toFixed(2)}`)
const screen = X.phys.staticBox(0, 1.5, 1.4, 3, 2, 0.1, 0, { kind: 'static' })
X.phys.world.step()
assert.ok(settle([lamp]) < lit - 0.25, 'за стеной лампа почти не выдаёт')
X.phys.world.removeCollider(screen, false)

// ── звери ──
const walked: [number, number][] = []
const beast = (id: string, x: number) => ({ def: { id }, pos: new THREE.Vector3(x, 0, 0), lastHurt: -99, strafe: 1, meleeWindup: 1, walkTo: (tx: number, tz: number) => { walked.push([tx, tz]); return false }, faceTarget: () => {} }) as unknown as Actor
Object.assign(playerLight, { level: 0.8, dark: true })
const hound = beast('hound', SAFE_RADIUS + 0.5)
assert.equal(holdAtLight(hound, 0.1, 6), true, 'гончак не входит в круг')
assert.equal(hound.meleeWindup, 0, 'и не бьёт через границу')
assert.ok(Math.hypot(walked[0][0] - litLanterns[0].x, walked[0][1] - litLanterns[0].z) > SAFE_RADIUS, 'обходит снаружи')
assert.equal(holdAtLight(beast('raider', SAFE_RADIUS), 0.1, 6), false, 'людям свет не мешает')
assert.equal(holdAtLight(beast('hound', 30), 0.1, 6), false, 'издалека подходит как обычно')
hound.lastHurt = X.now - 1
assert.equal(holdAtLight(hound, 0.1, 6), false, 'раненый перестаёт бояться')
hound.lastHurt = -99
playerLight.dark = false
assert.equal(holdAtLight(hound, 0.1, 6), false, 'днём фонарь не пугает')
playerLight.dark = true
X.player.pos.x = 40
assert.equal(holdAtLight(hound, 0.1, 6), false, 'круг защищает только того, кто в нём стоит')
resetLight()
assert.ok(playerLight.level === null && litLanterns.length === 0)
X.phys.world.free()
console.log('LIGHT OK: заметность, заряд, установка, загрузка, повадки зверей')
