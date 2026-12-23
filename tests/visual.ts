// Регрессии рендера: то, что видно только на живом кадре, но ловится по свойствам сцены.
// Каждый пункт — конкретный визуальный баг, найденный скриншот-стендом (tools/shot.mjs).
import './stubs'
import * as THREE from 'three'
import { Atmosphere, MegaManager, lampMats, indoorHubMat, lampEnabled, lampIntensity, lampColor } from '../src/engine/world'
import { chunkSpecs } from '../src/engine/sites'
import { Engine } from '../src/engine/engine'
import { X } from '../src/engine/ctx'
import { G } from '../src/game/store'
import { weaponModel, furnitureMesh, disposeWeaponModel, barrelMesh } from '../src/engine/models'
import { addWeaponWear } from '../src/engine/models/weapons/wear'
import { buildRock, rockBedOffset } from '../src/engine/world/chunk-build/rock'
import { WEAPONS } from '../src/game/data'

let fails = 0
const ok = (c: boolean, name: string, info = '') => { if (c) console.log('ok  ', name, info); else { fails++; console.log('FAIL', name, info) } }

// ── 1. Небо не может быть «сырым» ShaderMaterial ──────────────────────────
// Прямой рендер и HDR должны преобразовывать линейное небо ровно один раз.
const scene = new THREE.Scene()
const atmo = new Atmosphere(scene, 0)
const domeMat = atmo.dome.material as THREE.ShaderMaterial
const src = domeMat.fragmentShader
ok(src.includes('#include <tonemapping_fragment>'), 'небо: стандартный tone mapping chunk')
ok(src.includes('#include <colorspace_fragment>'), 'небо: стандартный output color chunk')
ok(!/vec3 (aces|toSRGB)\(/.test(src), 'небо: нет запечённого ACES/sRGB перед OutputPass')

// звёзды днём не видны, ночью — видны
atmo.update(new THREE.Vector3(), 12, 0, 1)
const starDay = (atmo.stars.material as THREE.PointsMaterial).opacity
atmo.update(new THREE.Vector3(), 1, 0, 1)
const starNight = (atmo.stars.material as THREE.PointsMaterial).opacity
ok(starDay < 0.02, 'звёзды не видны в полдень', starDay.toFixed(3))
ok(starNight > 0.3, 'звёзды видны ночью', starNight.toFixed(3))

// Процедурный шторм согласованно меняет небо, облака и прямой солнечный свет.
atmo.storm = 0
atmo.update(new THREE.Vector3(), 12, 0, 1)
const clearSun = atmo.sun.intensity
const clearTop = atmo.uniforms.top.value.clone()
const clearCloud = (atmo.clouds.material as THREE.MeshBasicMaterial).color.clone()
const clearCloudOpacity = (atmo.clouds.material as THREE.MeshBasicMaterial).opacity
atmo.storm = 0.8
atmo.update(new THREE.Vector3(), 12, 0, 1)
const stormCloud = (atmo.clouds.material as THREE.MeshBasicMaterial).color
ok(atmo.sun.intensity < clearSun, 'шторм смягчает прямой солнечный свет')
const colorDistance = (a: THREE.Color, b: THREE.Color) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b)
ok(colorDistance(atmo.uniforms.top.value, clearTop) > 0.05, 'шторм меняет цвет неба')
ok(colorDistance(stormCloud, clearCloud) > 0.05, 'штормовые облака приобретают стальной оттенок')
ok((atmo.clouds.material as THREE.MeshBasicMaterial).opacity > clearCloudOpacity, 'шторм уплотняет слой облаков')
atmo.storm = 0
atmo.update(new THREE.Vector3(), 12, 0, 1)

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

// Малые скалы получают мягкие волнистые осадочные уступы без изменения коллизии.
const bedProfile = Array.from({ length: 17 }, (_, i) => rockBedOffset(0.2, -0.9 + i * 0.1125, -0.4, 0.37))
ok(Math.max(...bedProfile) - Math.min(...bedProfile) > 0.06, 'скальные слои дают несколько мягких уступов по высоте')
ok(rockBedOffset(0.2, 0.3, -0.4, 0.37) === rockBedOffset(0.2, 0.3, -0.4, 0.37), 'профиль слоёв детерминирован')
const buildVisualRock = (seed: number) => {
  let geometry!: THREE.BufferGeometry
  buildRock({ s: { seed, r: 2, sq: 0.9, y: 3 }, lx: 0, lz: 0, push: (_material: string, geo: THREE.BufferGeometry) => (geometry = geo) } as any)
  return geometry
}
const rockA = buildVisualRock(0.37), rockB = buildVisualRock(0.37), rockOtherSeed = buildVisualRock(0.61)
ok(rockA.attributes.position.array.every(Number.isFinite), 'геометрия полосатой скалы остаётся конечной')
ok(rockA.attributes.position.array.every((value, i) => value === rockB.attributes.position.array[i]), 'одинаковый seed строит одинаковую скалу')
ok(rockA.attributes.position.array.some((value, i) => value !== rockOtherSeed.attributes.position.array[i]), 'разные seed дают разные очертания скал')
const rockUv = rockA.attributes.uv, rockV = Array.from({ length: rockUv.count }, (_, i) => rockUv.getY(i))
let worstUvSpan = 0
for (let i = 0; i < rockUv.count; i += 3) {
  const us = [rockUv.getX(i), rockUv.getX(i + 1), rockUv.getX(i + 2)]
  worstUvSpan = Math.max(worstUvSpan, Math.max(...us) - Math.min(...us))
}
ok(worstUvSpan < 0.6, 'цилиндрическая развертка не растягивается на шве')
ok(Math.min(...rockV) >= 0 && Math.max(...rockV) <= 0.21, 'UV скалы сохраняют укладку слоёв от основания к вершине')
rockA.dispose(); rockB.dispose(); rockOtherSeed.dispose()

// ── 2. Оружие: отдельный слой, руки на месте ──────────────────────────────
const wearSteel = new THREE.MeshStandardMaterial({ color: '#4a5054' })
const wearParts: THREE.Mesh[] = []
addWeaponWear(WEAPONS.w_rifle, wearSteel, (mesh) => (wearParts.push(mesh), mesh))
ok(wearParts.length === 4 && wearParts.every((part) => part.material === wearSteel && part.userData.weaponWear), 'износ оружия — четыре стальные отметины, не отдельный материал')
const energyWear: THREE.Mesh[] = []
addWeaponWear(WEAPONS.w_plasma, wearSteel, (mesh) => (energyWear.push(mesh), mesh))
ok(energyWear.length === 0, 'чистая плазменная модель не получает потёртости')
const rustyBarrel = barrelMesh('rust'), rustyBarrelMaterial = rustyBarrel.material as THREE.MeshStandardMaterial
ok(!!rustyBarrelMaterial.map && rustyBarrelMaterial.roughness >= 0.8, 'ржавая бочка использует зернистую коррозионную фактуру')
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
// Бюджет разнесён: само оружие и руки — разные вещи. У двухруких моделей
// (auto/rifle/shotgun/sniper) вторая поддерживающая рука добавляет ~3,5 тыс.
// треугольников, поэтому общий лимит 6000 больше не имеет смысла.
for (const w of Object.values(WEAPONS)) {
  const model = weaponModel(w)
  let meshes = 0, triangles = 0, handTriangles = 0, finite = true, owned = 0, disposed = 0, materialDisposed = false
  model.group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    meshes++
    const geo = o.geometry, pos = geo.attributes.position
    triangles += (geo.index?.count ?? pos.count) / 3
    for (let i = 0; i < pos.array.length; i++) finite &&= Number.isFinite(pos.array[i])
    if (geo.userData.weaponOwned) { owned++; geo.addEventListener('dispose', () => { disposed++ }) }
    if (!Array.isArray(o.material)) o.material.addEventListener('dispose', () => { materialDisposed = true })
  })
  model.hands.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    const geo = o.geometry
    handTriangles += (geo.index?.count ?? geo.attributes.position.count) / 3
  })
  const weaponTriangles = triangles - handTriangles
  ok(finite && triangles > 500, `геометрия «${w.id}»: конечна и не пуста`, `${triangles} треугольников`)
  ok(weaponTriangles > 20 && weaponTriangles < 6000, `оружие «${w.id}»: в бюджете`, `${weaponTriangles} треугольников`)
  ok(handTriangles <= 8000, `руки «${w.id}»: в бюджете`, `${handTriangles} треугольников`)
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
ok(mega.built.size === 0, 'в стартовой пустыне нет городских мега-структур', `${mega.built.size} шт`)
// Построение всех трёх моделей в городе и их выгрузку проверяет test:desert.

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

// Внутренний аварийный свет не зависит от внешней сети; панель и свет — вместе.
const inside = { kind: 'hub' as const, indoor: true }, outside = { kind: 'hub' as const }
ok(lampEnabled(inside, 0) && !lampEnabled(outside, 0), 'отключение сети гасит улицу, но не интерьер')
ok(lampIntensity(inside, 0, 0, 0) === lampIntensity(inside, 1, 1, 20) && lampIntensity(inside, 0, 0, 0) > 0, 'аварийный свет стабилен при отключении и мерцании сети')
ok(lampIntensity(outside, 0, 1, 0) === 0 && lampIntensity(outside, 1, 1, 0) > 0, 'уличный свет по-прежнему управляется сетью')
const oldEmission = lampMats.hub.emissiveIntensity
lampMats.hub.emissiveIntensity = 0
ok(indoorHubMat !== lampMats.hub && indoorHubMat.emissiveIntensity > 1, 'потолочная панель не использует мигающий материал улицы')
lampMats.hub.emissiveIntensity = oldEmission
// Реальный updateLights должен применять политику, а не только экспортировать её.
const lighting = new Engine()
lighting.lamps = Array.from({ length: 8 }, () => new THREE.PointLight(0xffffff, 0))
lighting.flash = new THREE.SpotLight()
X.player = { pos: new THREE.Vector3(), flash: false } as any
X.phys = { raycast: () => null } as any
X.world = { lampsNear: () => [
  { ...outside, x: 1, y: 4, z: 0, d: 1 },
  { ...inside, x: 0, y: 3, z: 0, d: 0 },
] } as any
X.now = Math.PI / 2
const oldPower = G().flags.power
G().flags.power = 0
lighting.updateLights(1)
ok(lighting.assigned.length === 1 && lighting.assigned[0].indoor === true && lighting.lamps[0].intensity > 0, 'движок оставляет потолочный свет при power=0')
ok(lampMats.red.emissiveIntensity >= 0, 'эмиссия красных панелей не уходит в отрицательные значения')
if (oldPower === undefined) delete G().flags.power; else G().flags.power = oldPower
const relaySpecs = chunkSpecs(-6, 0)
ok(relaySpecs.some((s) => s.k === 'lamp' && s.ceil && s.kind === 'white'), 'в релейной нейтральный рабочий свет, не зелёная заливка')
const white = new THREE.Color(lampColor.white)
ok(Math.max(white.r, white.g, white.b) / Math.min(white.r, white.g, white.b) < 2, 'рабочий свет не искажает цвет материалов до монохрома')

console.log(fails === 0 ? '\nVISUAL OK' : `\nVISUAL FAIL: ${fails}`)
if (fails > 0) process.exit(1)
