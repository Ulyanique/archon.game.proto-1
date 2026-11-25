// Регрессии рендера: то, что видно только на живом кадре, но ловится по свойствам сцены.
// Каждый пункт — конкретный визуальный баг, найденный скриншот-стендом (tools/shot.mjs).
import './stubs'
import * as THREE from 'three'
import { Atmosphere, MegaManager } from '../src/engine/world'
import { weaponModel, furnitureMesh, disposeWeaponModel } from '../src/engine/models'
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

// Хват и насечки детализированы геометрией, но слиты по материалам.
for (const w of Object.values(WEAPONS)) {
  const model = weaponModel(w)
  let meshes = 0, triangles = 0, finite = true, owned = 0, disposed = 0, materialDisposed = false
  model.group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    meshes++
    const geo = o.geometry, pos = geo.attributes.position
    triangles += (geo.index?.count ?? pos.count) / 3
    for (let i = 0; i < pos.array.length; i++) finite &&= Number.isFinite(pos.array[i])
    if (geo.userData.weaponOwned) { owned++; geo.addEventListener('dispose', () => { disposed++ }) }
    if (!Array.isArray(o.material)) o.material.addEventListener('dispose', () => { materialDisposed = true })
  })
  ok(finite && triangles > 500 && triangles < 6000, `геометрия «${w.id}»: конечна и в бюджете`, `${triangles} треугольников`)
  ok(meshes <= (w.type === 'sniper' ? 9 : 8), `детали «${w.id}» слиты по материалу`, `${meshes} draw calls`)
  disposeWeaponModel(model.group)
  ok(owned > 0 && disposed === owned && !materialDisposed, `смена «${w.id}» освобождает буферы, но не общую палитру`)
}
const pistol = weaponModel(WEAPONS.w_pistol)
pistol.group.updateMatrixWorld(true)
const gunParts = pistol.group.children.filter((o) => o instanceof THREE.Mesh)
const through = (origin: THREE.Vector3, direction: THREE.Vector3, distance: number) => new THREE.Raycaster(origin, direction, 0, distance).intersectObjects(gunParts, false)
ok(through(new THREE.Vector3(0, 0.063, 0.06), new THREE.Vector3(0, 0, -1), 0.06).length === 0, 'целик пистолета имеет настоящий просвет')
ok(through(new THREE.Vector3(0.017, 0.063, 0.06), new THREE.Vector3(0, 0, -1), 0.06).length > 0, 'стойка целика не исчезла при слиянии')
ok(through(new THREE.Vector3(0.1, -0.063, -0.068), new THREE.Vector3(-1, 0, 0), 0.2).length === 0, 'спусковая скоба не закрыта сплошным блоком')
ok(through(new THREE.Vector3(0.1, -0.063, -0.08), new THREE.Vector3(-1, 0, 0), 0.2).length > 0, 'обод спусковой скобы существует')
disposeWeaponModel(pistol.group)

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
