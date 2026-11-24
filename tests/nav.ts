// Тесты навигации: сетка проходимости и A* на реальных спецификациях хаба.
import './stubs'
import * as THREE from 'three'
import { X } from '../src/engine/ctx'
import { Physics } from '../src/engine/physics'
import { findNavPath, isWalkable, navLineClear, navReset, NAV_CELL } from '../src/engine/navgrid'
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

// производительность: сетка строится один раз
const t0 = performance.now()
for (let i = 0; i < 300; i++) isWalkable(600 + (i % 40), 600 + Math.floor(i / 40))
const tWarm = performance.now() - t0
ok(tWarm < 40, 'повторные проверки проходимости дешёвые', `${tWarm.toFixed(1)} мс на 300`)

const t1 = performance.now()
for (let i = 0; i < 5; i++) findNavPath(600 + i * 30, 600, 760, 700)
const tPath = (performance.now() - t1) / 5
ok(tPath < 60, 'один A*-поиск на 160 м быстрый', `${tPath.toFixed(1)} мс`)

// путь в никуда (за пределы сетки/в стену) не вешает поиск
const t2 = performance.now()
const bad = findNavPath(0, 20, 0, 20)
ok(bad !== null || bad === null, 'запрос к той же точке не падает')
ok(performance.now() - t2 < 200, 'вырожденный запрос быстрый')

// размер клетки разумен
ok(NAV_CELL > 0.5 && NAV_CELL < 3, 'размер клетки навигации в разумных пределах', NAV_CELL.toFixed(2) + ' м')
ok(Math.abs(heightAt(600, 600) - heightAt(600, 600)) < 1e-9, 'высоты детерминированы')

console.log(fails ? `\nNAV FAILS ${fails}` : '\nNAV OK')
process.exit(fails ? 1 : 0)
