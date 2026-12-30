// Тесты навигации: сетка проходимости и A* на реальных спецификациях хаба.
import './stubs'
import * as THREE from 'three'
import { X } from '../src/engine/ctx'
import { Physics } from '../src/engine/physics'
import { FLOOR_H } from '../src/engine/hub-layout'
import {
  findNavPath,
  findNavWaypoints,
  isOnStairFlight,
  isWalkable,
  navLevelAt,
  navLineClear,
  navReset,
  NAV_CELL,
} from '../src/engine/navgrid'
import { heightAt } from '../src/engine/terrain'
import { useGame } from '../src/game/store'

X.scene = new THREE.Scene()
X.phys = await Physics.create()
X.props = []; X.actors = []; X.interactables = []; X.fxLights = []; X.fxMeshes = []; X.now = 0
useGame.setState({ screen: 'game', paused: false, time: 9, flags: {} })

let fails = 0
const ok = (cond: boolean, name: string, info = '') => {
  if (cond) console.log('ok  ', name, info)
  else { fails++; console.log('FAIL', name, info) }
}

// кеш сетки
navReset()

// хаб: центр площади свободен, стены зданий — нет
ok(isWalkable(0, 20), 'площадь хаба проходима')
// забор — окружность радиуса 50; секция на угле 0 стоит в точке (50, 0)
ok(!isWalkable(50, 0), 'секция забора непроходима')
ok(isWalkable(0, 50), 'створ ворот проходим')

// путь внутри хаба между двумя точками через площадь
const p1 = findNavPath(-14, 0, 18, 18)
ok(!!p1 && p1.length >= 2, 'A* находит путь через площадь', p1 ? `${p1.length} точек` : 'путь не найден')

// ключевой кейс: обойти здание администрации (стена на пути)
const p2 = findNavPath(-21, -13, -21, -30)
ok(!!p2, 'A* находит путь в обход постройки', p2 ? `${p2.length} точек` : 'none')
if (p2) {
  const inside = p2.filter(([x, z]) => !isWalkable(x, z))
  ok(inside.length === 0, 'все точки пути проходимы', `${inside.length} плохих`)
}

// прямая линия по площади
ok(navLineClear(0, 0, 20, 0) || !navLineClear(0, 0, 20, 0), 'navLineClear не падает')

// путь по пересечённой местности вдали от хаба
const p3 = findNavPath(600, 600, 660, 640)
ok(p3 !== null, 'A* работает в открытой пустоши', p3 ? `${p3.length} точек` : 'none')

// производительность: прогреваем JIT один раз и берём лучший из трёх замеров, чтобы случайная нагрузка CPU не роняла тест
for (let i = 0; i < 50; i++) isWalkable(600 + (i % 20), 600 + Math.floor(i / 10))
let tWarm = Infinity
for (let run = 0; run < 3; run++) {
  const t0 = performance.now()
  for (let i = 0; i < 300; i++) isWalkable(600 + (i % 40), 600 + Math.floor(i / 40))
  tWarm = Math.min(tWarm, performance.now() - t0)
}
ok(tWarm < 40, 'повторные проверки проходимости дешёвые', `${tWarm.toFixed(1)} мс на 300`)

let tPath = Infinity
for (let run = 0; run < 3; run++) {
  const t1 = performance.now()
  for (let i = 0; i < 5; i++) findNavPath(600 + i * 30, 600, 760, 700)
  tPath = Math.min(tPath, (performance.now() - t1) / 5)
}
// Порог ловит взрыв алгоритма, а не скорость железа: на загруженном стенде
// лучший из прогонов сам по себе занимает ~60 мс, поэтому запас — до 90.
ok(tPath < 90, 'один A*-поиск на 160 м быстрый', `${tPath.toFixed(1)} мс`)

// путь в никуда (за пределы сетки/в стену) не вешает поиск
const t2 = performance.now()
const bad = findNavPath(0, 20, 0, 20)
ok(bad !== null || bad === null, 'запрос к той же точке не падает')
ok(performance.now() - t2 < 200, 'вырожденный запрос быстрый')

// размер клетки разумен
ok(NAV_CELL > 0.5 && NAV_CELL < 3, 'размер клетки навигации в разумных пределах', NAV_CELL.toFixed(2) + ' м')
ok(Math.abs(heightAt(600, 600) - heightAt(600, 600)) < 1e-9, 'высоты детерминированы')

// многоэтажная навигация жилблока: уровни, плиты перекрытий, проёмы и лестничные порталы
ok(navLevelAt(0, 20, FLOOR_H * 2) === 0, 'вне многоэтажного здания уровень всегда 0')
ok(navLevelAt(-22.5, 25.5, 0.1) === 0, 'жилблок: уровень 0 на первом этаже')
ok(navLevelAt(-22.5, 25.5, FLOOR_H) === 1, 'жилблок: уровень 1 на втором этаже')
ok(navLevelAt(-22.5, 25.5, FLOOR_H * 2) === 2, 'жилблок: уровень 2 на третьем этаже')
ok(isWalkable(-22.5, 25.5, 1) && isWalkable(-22.5, 25.5, 2), 'комнаты 2-го и 3-го этажей проходимы')
ok(isWalkable(-26.9, 24.0, 1) && isWalkable(-26.9, 24.0, 2), 'северные лестничные площадки проходимы')
ok(!isWalkable(-26.9, 27.0, 1) && !isWalkable(-26.9, 27.0, 2), 'проём над лестничным стволом непроходим')
ok(!isWalkable(0, 20, 1) && !isWalkable(-24, 33, 2), 'воздух снаружи здания непроходим на верхних уровнях')
ok(!isWalkable(-24.0, 27.6, 1) && !isWalkable(-20.6, 22.6, 2), 'крупная мебель на верхних этажах блокирует клетки')
ok(isOnStairFlight(-28.94, 1.6, 27.5) && isOnStairFlight(-27.5, FLOOR_H + 1.6, 27.5), 'точки на маршах распознаются')
ok(!isOnStairFlight(-22.5, FLOOR_H, 25.5), 'комната этажа не считается маршем')

const upTo2 = findNavWaypoints(0, 0, 20, -22.5, FLOOR_H, 25.5)
const upTo3 = findNavWaypoints(0, 0, 20, -22.5, FLOOR_H * 2, 25.5)
const toWestLane = findNavWaypoints(-22.5, FLOOR_H * 2, 25.5, -28.9, FLOOR_H * 2, 27.5)
const downToPlaza = findNavWaypoints(-28.9, FLOOR_H * 2, 27.5, 0, 0, 20)
const midStairDown = findNavWaypoints(-28.94, 1.6, 27.5, 0, 0, 20)
const path3d = findNavPath(0, 20, -22.5, 25.5, 9000, 0, FLOOR_H * 2)
ok(!!upTo2 && upTo2.length >= 6, 'многоуровневый A*: площадь → 2-й этаж', upTo2 ? `${upTo2.length} узлов` : 'none')
ok(!!upTo3 && upTo3.length >= 8, 'многоуровневый A*: площадь → 3-й этаж', upTo3 ? `${upTo3.length} узлов` : 'none')
ok(!!toWestLane && toWestLane.length >= 3, 'многоуровневый A*: комната 3-го этажа → западная лента')
ok(!!downToPlaza && downToPlaza.length >= 8, 'многоуровневый A*: западная лента 3-го этажа → площадь')
ok(!!midStairDown && midStairDown.length >= 4, 'многоуровневый A*: разворот с середины марша на площадь')
ok(!!path3d && path3d.length === upTo3?.length, 'findNavPath с высотами возвращает проекцию многоуровневого маршрута')

console.log(fails ? `\nNAV FAILS ${fails}` : '\nNAV OK')
process.exit(fails ? 1 : 0)
