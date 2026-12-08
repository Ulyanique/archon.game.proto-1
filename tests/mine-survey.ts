import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { MINE_LOAD_WATTS, MINE_SURVEY } from '../src/game/data/mine-survey'
import { minePower, toggleMinePower } from '../src/game/logic/mine-survey'
import { applyEffects, advanceTime } from '../src/game/logic'
import { G, useGame } from '../src/game/store'
import { TERMINALS } from '../src/game/story'
import { Physics } from '../src/engine/physics'
import { X } from '../src/engine/ctx'
import { World } from '../src/engine/world/streaming'
import { mineStations, spawnMineWorksite } from '../src/engine/subsurface/worksite'
import { mineEnd, mineSections } from '../src/engine/subsurface/layout'
import { mineMaterials, updateMineLampMaterial } from '../src/engine/subsurface/materials'
import { lampEnabled } from '../src/engine/world/lighting'
import { despawnChunk } from '../src/engine/interact/despawning'
import { chunkObjs } from '../src/engine/interact/registry'

useGame.setState({ time: 12, flags: {}, quests: {}, screen: 'game', paused: false })
assert.equal(MINE_LOAD_WATTS, 13, 'две 6-ваттные лампы + 1 Вт контроллера')
assert.deepEqual(minePower(), { on: false, wh: 120, enabled: false, hours: 120 / 13 })
assert.equal(toggleMinePower(), true)
assert.equal(minePower().enabled, true)
advanceTime(2)
assert.equal(minePower().wh, 94, 'Вт × игровые часы, не реальные секунды')
assert.equal(toggleMinePower(), true)
const off = minePower().wh
advanceTime(20)
assert.equal(minePower().wh, off, 'выключенный щит не расходует заряд')
const save = JSON.parse(JSON.stringify({ flags: G().flags, time: G().time }))
useGame.setState({ flags: {}, time: 0 })
useGame.setState(save)
assert.equal(minePower().wh, off, 'сохранённый остаток не сбрасывается в исходные 120 Вт·ч')
toggleMinePower()
advanceTime(20)
assert.equal(minePower().wh, 0)
assert.equal(minePower().enabled, false)
assert.equal(toggleMinePower(), true, 'можно разомкнуть выключатель разряженной батареи')
assert.equal(toggleMinePower(), false, 'повторное включение не создаёт энергию')
assert.equal(minePower().wh, 0)
for (const raw of [{ on: true }, { on: true, wh: Infinity, at: 0 }, { on: true, wh: 120, at: NaN }, null]) {
  useGame.setState({ flags: { 'mine:face-power': raw } })
  assert.equal(minePower().enabled, false, 'повреждённое состояние не даёт бесконечный заряд')
  assert.equal(minePower().wh, 0)
}
assert.equal(lampEnabled({ kind: 'white', indoor: true, circuit: 'mine-face' }, 1), false, 'нет неявного аварийного питания')
assert.equal(
  lampEnabled({ kind: 'white', indoor: true, circuit: 'mine-face' }, 0, { 'mine-face': true }),
  true,
  'контур не зависит от хаба',
)
const materials = mineMaterials()
updateMineLampMaterial(false)
assert.equal(materials.lamp.emissiveIntensity, 0)
assert.equal(materials.faceLamp.emissiveIntensity, 0)
updateMineLampMaterial(true)
assert.ok(materials.faceLamp.emissiveIntensity > 2)
assert.equal(materials.lamp.emissiveIntensity, 0, 'старые диффузоры не светятся вместе с рабочими')
assert.equal(materials.wayfinding.emissiveIntensity, 1) // default value is irrelevant with black emissive
assert.equal(materials.wayfinding.emissive.getHex(), 0, 'стрелки — краска, не отдельный вечный источник')

// Authored equipment follows physical chunk activation, never duplicates or survives unload.
X.scene = new THREE.Scene()
X.phys = await Physics.create()
X.world = new World(X.scene, X.phys)
X.interactables = []
X.props = []
X.actors = []
X.doors = []
X.lifts = []
X.propMods = {}
X.world.onActivate = (c) => spawnMineWorksite(c.cx, c.cz, c.key)
X.world.onDeactivate = (c) => despawnChunk(c.key)
useGame.setState({ flags: {}, quests: {}, time: 12, terminal: null })
const station = (id: string) => X.interactables.find((i) => i.id === `mine:${id}`)!
for (const d of mineStations) {
  const s = mineSections[d.section]
  X.world.warm(s.x, s.z, 1)
  assert.ok(station(d.id), `зарегистрирована точка ${d.id}`)
}
assert.equal(X.interactables.filter((i) => i.id.startsWith('mine:')).length, 3)
const board = station('board')
board.act()
assert.equal(G().quests.side_mine.stage, 'go')
assert.equal(G().terminal?.id, 'mine_board')
assert.equal(TERMINALS.mine_board.medium, 'paper')
assert.equal(TERMINALS.mine_record.medium, 'paper')
station('power').act()
const switchMesh = X.scene.getObjectByName('switch-handle')!
assert.ok(switchMesh && Math.abs(switchMesh.rotation.z - Math.PI / 2) < 1e-8, 'рукоятка щита видимо поворачивается')
assert.equal(minePower().enabled, true)
assert.equal(G().quests.side_mine.stage, 'lit')
station('record').act()
assert.equal(G().terminal?.id, 'mine_record')
const xp = G().character.xp
applyEffects(TERMINALS.mine_record.entries[0].eff)
assert.equal(G().quests.side_mine.status, 'done')
assert.ok(G().flags['mine:record'])
assert.equal(G().character.xp, xp + 80)
applyEffects(TERMINALS.mine_record.entries[0].eff)
assert.equal(G().character.xp, xp + 80, 'запись нельзя фармить повторным чтением')
station('board').act()
assert.equal(G().quests.side_mine.status, 'done', 'ранняя точка не откатывает задание')
useGame.setState({ terminal: null })
for (const d of mineStations) {
  const s = mineSections[d.section],
    p = station(d.id).pos()
  assert.ok(p.y > s.y + 1 && p.y < s.y + 1.4, 'панель в пределах человеческой досягаемости')
  const origin = new THREE.Vector3(s.x, s.y + 1.15, s.z),
    dir = p.clone().sub(origin).normalize()
  X.phys.step()
  const hit = X.phys.raycast(origin, dir, 10, undefined, (c) => X.phys.owners.get(c.handle)?.part === 'mine-equipment')
  assert.ok(hit && hit.dist < 3.1 + (d.id === 'board' ? 4 : 0), 'корпус имеет существенную коллизию со стороны прохода')
}
const count = chunkObjs.size
assert.ok(count > 0)
X.world.clearAll()
assert.equal(X.interactables.filter((i) => i.id.startsWith('mine:')).length, 0)
assert.equal(chunkObjs.size, 0)
assert.equal(X.phys.world.colliders.len(), 0, 'выгрузка оборудования не оставляет коллайдеров')
assert.equal(minePower().enabled, true)
advanceTime(1)
assert.equal(minePower().wh, 107, 'контур расходует энергию даже без загруженных чанков')
X.world.warm(mineEnd.x, mineEnd.z, 1)
assert.equal(X.interactables.filter((i) => i.id.startsWith('mine:')).length, 2, 'у забоя снова ровно две станции на правильной высоте')
assert.ok(station('record').pos().y < 120, 'гермокарман не появляется на поверхности')
assert.equal(minePower().wh, 107, 'повторная активация не заряжает батарею')
assert.equal(X.scene.getObjectByName('switch-handle')!.rotation.z, Math.PI / 2, 'рукоятка восстанавливается при активации')
X.world.clearAll()
X.phys.world.free()
console.log(
  'MINE SURVEY OK: конечные Вт·ч/игровые часы/выключение/разряд/сейв; изолированный свет/эмиссия; маршрут/запись/80XP один раз; стриминг/коллизия/освобождение',
)
