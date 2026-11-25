// Фон титульного экрана: сцена должна собираться без WebGL и не падать в animate.
import './stubs'
import * as THREE from 'three'
import { TitleBackdrop } from '../src/engine/titlebg'

let fails = 0
const ok = (c: boolean, name: string, info = '') => { if (c) console.log('ok  ', name, info); else { fails++; console.log('FAIL', name, info) } }

const t0 = performance.now()
const b = new TitleBackdrop()
await b.build()
const buildMs = performance.now() - t0
ok(b.ready, 'сцена фона собирается')
ok(buildMs < 3000, 'сборка сцены быстрая (не блокирует старт)', `${buildMs.toFixed(0)} мс`)

// считаем, что реально попало в сцену
let meshes = 0, lines = 0, points = 0, lights = 0
const mats = new Set<string>()
b.scene.traverse((o: any) => {
  if (o.isMesh) { meshes++; if (o.material?.uuid) mats.add(o.material.uuid) }
  else if (o.isLine) lines++
  else if (o.isPoints) points++
  else if (o.isLight) lights++
})
console.log('scene:', meshes, 'meshes,', lines, 'lines,', points, 'points,', lights, 'lights,', mats.size, 'materials')
ok(meshes > 40, 'в сцене достаточно геометрии', `${meshes} мешей`)
ok(lights >= 2, 'есть источники света (костёр, фонарь)', `${lights}`)
ok(points >= 1, 'есть атмосферная пыль/облака', `${points} систем частиц`)
ok(!!b.scene.fog, 'туман включён — глубина сцены')

// камера стоит над землёй и смотрит на закат
const ground = b.cam.position.y
ok(ground > 0, 'камера над уровнем моря', `${ground.toFixed(1)} м`)

// анимация: 240 кадров не должны падать и не должны давать NaN
const before = b.cam.position.clone()
for (let i = 0; i < 240; i++) b.update(1 / 60)
const p = b.cam.position
ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z), 'камера остаётся в конечных координатах')
ok(p.distanceTo(before) > 0.001, 'камера живёт: дрейфует даже без ввода', `${p.distanceTo(before).toFixed(3)} м`)
ok(Number.isFinite(b.atmo.night) && b.atmo.night >= 0 && b.atmo.night <= 1, 'время суток в допустимом диапазоне', b.atmo.night.toFixed(2))
// закат: солнце низко, ночь ещё не наступила
ok(b.atmo.elev < 0.35 && b.atmo.elev > -0.25, 'сцена на закате, а не в полдень', `elev ${b.atmo.elev.toFixed(2)}`)
ok(b.atmo.night < 0.75, 'видно достаточно света для титульного экрана', `night ${b.atmo.night.toFixed(2)}`)

// переключение «планов» меняет положение камеры
const p0 = b.cam.position.clone()
b.setView(1)
for (let i = 0; i < 300; i++) b.update(1 / 60)
ok(b.cam.position.distanceTo(p0) > 2, 'смена плана отводит камеру', `${b.cam.position.distanceTo(p0).toFixed(1)} м`)

// ресайз не ломает проекцию
b.resize(1920, 1080)
ok(Math.abs(b.cam.aspect - 16 / 9) < 1e-6, 'ресайз обновляет соотношение сторон', b.cam.aspect.toFixed(3))
b.resize(800, 1400)
ok(b.cam.aspect < 1, 'портретный аспект тоже поддерживается', b.cam.aspect.toFixed(3))

// При уменьшенной анимации фон стабилен; силуэт действительно находится в кадре.
b.setView(0); b.setReducedMotion(true); b.resize(1440, 900)
b.update(1)
const still = b.cam.position.clone()
const cloudRotation = b.atmo.clouds.rotation.z, fogDensity = b.atmo.fog.density
for (let i = 0; i < 30; i++) b.update(1 / 60)
ok(b.cam.position.distanceTo(still) < 1e-6, 'reduced motion останавливает дрейф камеры')
ok(b.atmo.clouds.rotation.z === cloudRotation && b.atmo.fog.density === fogDensity, 'reduced motion останавливает движение облаков и переход тумана')
b.cam.updateMatrixWorld(true); b.scene.updateMatrixWorld(true)
const spire = b.scene.getObjectByName('title-spire')
ok(!!spire, 'панорама содержит главный силуэт')
if (spire) {
  const center = new THREE.Box3().setFromObject(spire).getCenter(new THREE.Vector3()).project(b.cam)
  ok(center.x > 0 && center.x < 0.95 && Math.abs(center.y) < 0.95, 'силуэт расположен справа в кадре, а не вне экрана', center.toArray().map((v) => v.toFixed(2)).join(', '))
}

// освобождение ресурсов
const callbacks = { disposed: 0 }
b.scene.traverse((o: any) => { if (o.isMesh) o.geometry.addEventListener('dispose', () => callbacks.disposed++) })
b.dispose()
ok(!b.ready, 'после dispose сцена помечена как неготовая')
ok(b.scene.children.length === 0, 'сцена очищена — память не течёт', `${b.scene.children.length} объектов`)

// фон детерминирован: две сборки дают одинаковый рельеф
const a1 = new TitleBackdrop(), a2 = new TitleBackdrop()
await a1.build(); await a2.build()
const h1 = a1.cam.position.y.toFixed(4), h2 = a2.cam.position.y.toFixed(4)
ok(h1 === h2, 'фон детерминирован (одинаковый мир)', `${h1} / ${h2}`)
a1.dispose(); a2.dispose()

console.log(fails ? `\nTITLEBG FAILS ${fails}` : '\nTITLEBG OK')
process.exit(fails ? 1 : 0)
