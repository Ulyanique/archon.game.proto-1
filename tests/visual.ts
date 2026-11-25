// Регрессии рендера: то, что видно только на живом кадре, но ловится по свойствам сцены.
// Каждый пункт — конкретный визуальный баг, найденный скриншот-стендом (tools/shot.mjs).
import './stubs'
import * as THREE from 'three'
import { Atmosphere, MegaManager } from '../src/engine/world'
import { weaponModel, furnitureMesh } from '../src/engine/models'
import { WEAPONS } from '../src/game/data'

let fails = 0
const ok = (c: boolean, name: string, info = '') => { if (c) console.log('ok  ', name, info); else { fails++; console.log('FAIL', name, info) } }

// ── 1. Небо не может быть «сырым» ShaderMaterial ──────────────────────────
// Раньше в шейдере не было ACES/sRGB, и небо в 09:30 было почти чёрным.
const scene = new THREE.Scene()
const atmo = new Atmosphere(scene, 0)
const domeMat = atmo.dome.material as THREE.ShaderMaterial
const src = domeMat.fragmentShader
ok(/aces\(/.test(src), 'небо: тональная компрессия ACES в шейдере')
ok(/toSRGB\(/.test(src), 'небо: sRGB-кодирование в шейдере')
ok(/gl_FragColor = vec4\(toSRGB/.test(src), 'небо: результат проходит через sRGB')

// звёзды днём не видны, ночью — видны
atmo.update(new THREE.Vector3(), 12, 0, 1)
const starDay = (atmo.stars.material as THREE.PointsMaterial).opacity
atmo.update(new THREE.Vector3(), 1, 0, 1)
const starNight = (atmo.stars.material as THREE.PointsMaterial).opacity
ok(starDay < 0.02, 'звёзды не видны в полдень', starDay.toFixed(3))
ok(starNight > 0.3, 'звёзды видны ночью', starNight.toFixed(3))

// отражённый свет: стены не должны оставаться без заполнения
const dayAmb = (() => { atmo.update(new THREE.Vector3(), 12, 0, 1); return atmo.amb.intensity })()
const nightAmb = (() => { atmo.update(new THREE.Vector3(), 1, 0, 1); return atmo.amb.intensity })()
ok(dayAmb > 0.4, 'днём есть заполняющий (ambient) свет', dayAmb.toFixed(2))
ok(nightAmb < dayAmb, 'ночью заполнение слабее', `${nightAmb.toFixed(2)} < ${dayAmb.toFixed(2)}`)
const dayHemi = (() => { atmo.update(new THREE.Vector3(), 12, 0, 1); return atmo.hemi.intensity })()
ok(dayHemi > 0.8, 'днём hemisphere достаточно силён для вертикальных стен', dayHemi.toFixed(2))

// небо и облака двигаются вместе с камерой — иначе «край мира» виден
const cam = new THREE.Vector3(120, 40, -80)
atmo.update(cam, 10, 0, 1)
ok(atmo.dome.position.distanceTo(cam) < 0.001, 'купол неба следует за камерой')
ok(Math.abs(atmo.clouds.position.x - cam.x) < 0.001 && atmo.clouds.position.y > cam.y, 'облачный слой над камерой')
ok(Number.isFinite(atmo.clouds.rotation.z), 'облака вращаются без NaN')

// ── 2. Оружие: отдельный слой, руки на месте ──────────────────────────────
for (const w of [WEAPONS.w_pistol, WEAPONS.w_shotgun, WEAPONS.w_smg, WEAPONS.w_rifle]) {
  if (!w) continue
  const { group, muzzle, hands } = weaponModel(w)
  let meshes = 0
  group.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes++ })
  ok(meshes >= 5, `модель «${w.id}» детализирована`, `${meshes} деталей`)
  ok(hands.children.length >= 1, `модель «${w.id}» с руками`, `${hands.children.length} рук`)
  // дуло впереди модели (отрицательный Z) и в кадре перед камерой
  const mz = new THREE.Vector3(); muzzle.getWorldPosition(mz)
  ok(mz.z < -0.15, `дуло «${w.id}» направлено вперёд`, mz.z.toFixed(2))
}

// ── 3. Мега-структуры: силуэт тёмный, но не чёрный ────────────────────────
const mega = new MegaManager(new THREE.Scene(), { add() {}, remove() {} } as any)
mega.update(0, 0, new THREE.Color('#9a9384'), 0)
const sil = mega.silMat.color
const fogC = new THREE.Color('#9a9384')
ok(sil.r < fogC.r * 0.8, 'силуэт мега-структуры темнее дымки', `${sil.getHexString()} vs ${fogC.getHexString()}`)
ok(sil.getHex() !== 0x000000, 'силуэт не абсолютно чёрный')
ok(mega.built.size > 0, 'мега-структуры строятся', `${mega.built.size} шт`)

// ── 4. Мебель: набор предметов существует и не пустой ────────────────────
const kinds = ['table', 'chair', 'shelf', 'bed', 'lockerbank', 'desk', 'cratebox', 'stove', 'barrelfire']
let furnOk = 0
for (const k of kinds) {
  const g = furnitureMesh(k)
  if (!g) { ok(false, `мебель «${k}» существует`); continue }
  let n = 0
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) n++ })
  if (n >= 2) furnOk++
  else ok(false, `мебель «${k}» детализирована`, `${n} деталей`)
}
ok(furnOk === kinds.length, 'все предметы мебели собраны из нескольких деталей', `${furnOk}/${kinds.length}`)
ok(furnitureMesh('nope') === null, 'неизвестный тип мебели не создаёт пустую группу')

// очаг должен давать свет, иначе огонь — просто картинка
const fireGrp = furnitureMesh('barrelfire')!
let fireLights = 0
fireGrp.traverse((o) => { if ((o as THREE.PointLight).isLight) fireLights++ })
ok(fireLights >= 1, 'очаг даёт источник света', `${fireLights}`)


console.log(fails === 0 ? '\nVISUAL OK' : `\nVISUAL FAIL: ${fails}`)
if (fails > 0) process.exit(1)
