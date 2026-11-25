// Процедурные модели: люди, роботы, звери, объекты мира, оружие от первого лица
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mat, boxGeo } from './materials'
import type { WeaponDef } from '../game/data'

const cache = new Map<string, THREE.MeshStandardMaterial>()
export const std = (color: string, o: Partial<{ r: number; m: number; e: string; ei: number }> = {}) => {
  const key = color + (o.r ?? '') + (o.m ?? '') + (o.e ?? '')
  let m = cache.get(key)
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.8, metalness: o.m ?? 0.1, emissive: o.e ?? '#000', emissiveIntensity: o.ei ?? 1 }); cache.set(key, m) }
  return m
}
const BOX = new THREE.BoxGeometry(1, 1, 1)
const SPH = new THREE.SphereGeometry(1, 14, 10)
const CYL = new THREE.CylinderGeometry(1, 1, 1, 14)
const bx = (m: THREE.Material, sx: number, sy: number, sz: number, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(BOX, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.castShadow = true; return o }
const sp = (m: THREE.Material, r: number, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(SPH, m); o.scale.setScalar(r); o.position.set(x, y, z); o.castShadow = true; return o }
const cy = (m: THREE.Material, r: number, h: number, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(CYL, m); o.scale.set(r, h, r); o.position.set(x, y, z); o.castShadow = true; return o }

export interface ActorModel {
  group: THREE.Group; legs: THREE.Object3D[]; arms: THREE.Object3D[]; head?: THREE.Object3D; pivot?: THREE.Object3D
  /** голени (сгиб в колене); для не-гуманоидов может отсутствовать */
  knees?: THREE.Object3D[]
  eye?: THREE.Mesh; muzzle: THREE.Object3D; height: number; kind: string; gun?: THREE.Object3D
}

export function humanoid(o: { color: string; accent: string; skin: string; scale?: number; robot?: boolean; heavy?: boolean }): ActorModel {
  const g = new THREE.Group()
  const robot = !!o.robot
  const body = std(o.color, { r: robot ? 0.5 : 0.9, m: robot ? 0.7 : 0.05 })
  const acc = std(o.accent, { r: 0.72, m: robot ? 0.5 : 0.05 })
  const skin = std(o.skin, { r: 0.8 })
  const dark = std('#2a2724', { r: 0.9, m: 0.1 })
  const boot = std('#232120', { r: 0.95 })
  const bulk = o.heavy ? 1.25 : 1
  const sh = 0.24 * bulk // полуширина плеч
  // таз и пояс
  g.add(bx(dark, 0.36 * bulk, 0.2, 0.26 * bulk, 0, 0.92, 0))
  g.add(bx(acc, 0.4 * bulk, 0.06, 0.28 * bulk, 0, 1.02, 0))
  // торс: грудь шире живота, плюс нагрудная пластина
  g.add(bx(body, 0.42 * bulk, 0.42, 0.26 * bulk, 0, 1.27, 0))
  g.add(bx(body, 0.5 * bulk, 0.22, 0.3 * bulk, 0, 1.44, 0))
  g.add(bx(acc, 0.34 * bulk, 0.26, 0.06, 0, 1.36, 0.145))          // бронепластина
  g.add(bx(dark, 0.16, 0.1, 0.3 * bulk, 0, 1.3, -0.16))            // рюкзак/ранец
  if (o.heavy) { g.add(bx(acc, 0.5 * bulk, 0.3, 0.1, 0, 1.5, -0.1)); g.add(bx(acc, 0.12, 0.12, 0.12, 0.24 * bulk, 1.46, 0.05)) }
  // плечи-«наплечники»
  g.add(bx(acc, 0.16 * bulk, 0.14, 0.24 * bulk, -sh * 1.05, 1.5, 0))
  g.add(bx(acc, 0.16 * bulk, 0.14, 0.24 * bulk, sh * 1.05, 1.5, 0))
  // шея и голова
  g.add(bx(skin, 0.12, 0.1, 0.12, 0, 1.6, 0))
  const head = new THREE.Group(); head.position.set(0, 1.7, 0)
  let eye: THREE.Mesh | undefined
  if (robot) {
    head.add(bx(body, 0.26, 0.24, 0.26))
    head.add(bx(acc, 0.1, 0.06, 0.06, 0, 0.04, 0.14))              // «визор»
    eye = bx(std(o.accent, { e: o.accent, ei: 2.2 }), 0.2, 0.05, 0.03, 0, 0.02, 0.14); head.add(eye)
    head.add(bx(dark, 0.08, 0.16, 0.08, 0.14, -0.02, -0.06))       // антенна
  } else {
    head.add(bx(skin, 0.2, 0.2, 0.2))                              // череп
    head.add(bx(skin, 0.14, 0.07, 0.07, 0, -0.12, 0.09))           // челюсть
    head.add(bx(skin, 0.05, 0.05, 0.05, 0, -0.03, 0.11))           // нос
    head.add(bx(dark, 0.055, 0.022, 0.02, -0.045, 0.03, 0.105))    // глаза (раздельные — читается лицо)
    head.add(bx(dark, 0.055, 0.022, 0.02, 0.045, 0.03, 0.105))
    head.add(bx(dark, 0.15, 0.03, 0.03, 0, 0.055, 0.1))            // брови/тень козырька
    head.add(bx(acc, 0.22, 0.06, 0.21, 0, 0.1, 0))                 // шапка/капюшон
    head.add(bx(acc, 0.21, 0.03, 0.03, 0, 0.075, 0.11))            // козырёк
    if (o.heavy) head.add(bx(dark, 0.24, 0.05, 0.24, 0, 0.05, 0.02)) // маска
  }
  g.add(head)
  // ноги: бедро + голень + ботинок
  // Нога из двух сегментов: бедро (качается в тазобедренном) и голень (сгибается в колене).
  // Без второго сегмента походка читалась как «ходули» — колено не сгибалось.
  const knees: THREE.Group[] = []
  const mkLeg = (x: number) => {
    const p = new THREE.Group(); p.position.set(x, 0.9, 0)
    p.add(bx(body, 0.17, 0.4, 0.19, 0, -0.2, 0))                   // бедро
    const knee = new THREE.Group(); knee.position.set(0, -0.4, 0)
    knee.add(bx(acc, 0.14, 0.1, 0.16, 0, -0.02, 0.02))             // колено
    knee.add(bx(dark, 0.15, 0.34, 0.17, 0, -0.2, 0))               // голень
    knee.add(bx(boot, 0.17, 0.13, 0.28, 0, -0.4, 0.05))            // ботинок
    p.add(knee); knees.push(knee)
    g.add(p); return p
  }
  const mkArm = (x: number) => {
    const p = new THREE.Group(); p.position.set(x, 1.46, 0)
    p.add(bx(robot ? body : acc, 0.13, 0.3, 0.15, 0, -0.16, 0))    // плечо
    p.add(bx(dark, 0.11, 0.24, 0.13, 0, -0.4, 0.01))               // предплечье
    p.add(bx(skin, 0.1, 0.1, 0.11, 0, -0.55, 0.02))                // кисть
    g.add(p); return p
  }
  const legs = [mkLeg(-0.13 * bulk), mkLeg(0.13 * bulk)]
  const arms = [mkArm(-sh), mkArm(sh)]
  const gun = new THREE.Group(); gun.position.set(0, -0.55, 0.12)
  gun.add(bx(std('#22262a', { m: 0.3, r: 0.7 }), 0.07, 0.11, 0.52, 0, 0, 0.2))
  gun.add(bx(std('#33383c', { m: 0.3, r: 0.6 }), 0.05, 0.14, 0.1, 0, -0.1, 0.05))
  gun.add(bx(std('#4a3a2a', { r: 0.9 }), 0.06, 0.09, 0.2, 0, 0.02, -0.1))
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, 0.48); gun.add(muzzle)
  arms[1].add(gun)
  // поза «оружие у бедра»: рука опущена вперёд, а не вытянута горизонтально —
  // горизонтальный хват в анимации читался как «рука-штанга»
  arms[1].rotation.x = -1.02
  arms[1].rotation.z = -0.08
  arms[0].rotation.z = 0.14
  arms[0].rotation.x = -0.25
  g.scale.setScalar(o.scale ?? 1)
  return { group: g, legs, arms, knees, head, eye, muzzle, height: 1.85 * (o.scale ?? 1), kind: 'humanoid', gun }
}

export function hound(color: string, accent: string, scale = 1): ActorModel {
  const g = new THREE.Group(); const b = std(color, { r: 0.9 }), a = std(accent, { e: accent, ei: 1.8 })
  g.add(bx(b, 0.42, 0.4, 1.0, 0, 0.65, 0)); g.add(bx(b, 0.3, 0.28, 0.36, 0, 0.82, 0.62)); g.add(bx(a, 0.22, 0.05, 0.04, 0, 0.86, 0.81))
  g.add(bx(b, 0.14, 0.14, 0.7, 0, 0.7, -0.75)); g.add(bx(std('#556650'), 0.06, 0.3, 0.5, 0, 0.9, 0.0))
  const legs: THREE.Object3D[] = []
  for (const [x, z] of [[-0.18, 0.35], [0.18, 0.35], [-0.18, -0.35], [0.18, -0.35]]) { const p = new THREE.Group(); p.position.set(x, 0.55, z); p.add(bx(b, 0.12, 0.55, 0.14, 0, -0.27, 0)); g.add(p); legs.push(p) }
  const muzzle = new THREE.Object3D(); g.add(muzzle); g.scale.setScalar(scale)
  return { group: g, legs, arms: [], muzzle, height: 1.0 * scale, kind: 'beast' }
}

/** Роевик: низкий многолапый зверь с биолюминесцентным брюхом. */
export function swarmBeast(color: string, accent: string, scale = 1): ActorModel {
  const g = new THREE.Group(); const b = std(color, { r: 0.85 }), a = std(accent, { e: accent, ei: 1.6 })
  g.add(bx(b, 0.62, 0.3, 0.7, 0, 0.42, 0))
  g.add(bx(a, 0.4, 0.06, 0.5, 0, 0.3, 0.04))
  for (let i = 0; i < 3; i++) g.add(bx(a, 0.1, 0.05, 0.14, 0, 0.5, 0.12 - i * 0.2))
  const legs: THREE.Object3D[] = []
  // шесть лап: по три с каждой стороны, разнесены по фалангам
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    const p = new THREE.Group()
    p.position.set(side * 0.28, 0.36, 0.24 - i * 0.24)
    p.add(bx(b, 0.07, 0.42, 0.08, side * 0.14, -0.2, 0))
    g.add(p); legs.push(p)
  }
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.42, 0.4); g.add(muzzle)
  g.scale.setScalar(scale)
  return { group: g, legs, arms: [], muzzle, height: 0.62 * scale, kind: 'beast' }
}

export function drone(color: string, accent: string): ActorModel {
  const g = new THREE.Group(); const b = std(color, { r: 0.4, m: 0.8 }), a = std(accent, { e: accent, ei: 2.4 })
  const pivot = new THREE.Group(); g.add(pivot)
  pivot.add(sp(b, 0.34)); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.04, 6, 20), b); ring.rotation.x = Math.PI / 2; pivot.add(ring)
  const eye = sp(a, 0.12, 0, 0, 0.3); pivot.add(eye)
  pivot.add(bx(b, 0.1, 0.1, 0.5, 0.34, 0, 0)); pivot.add(bx(b, 0.1, 0.1, 0.5, -0.34, 0, 0))
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, -0.1, 0.4); pivot.add(muzzle)
  return { group: g, legs: [], arms: [], pivot, eye: eye as THREE.Mesh, muzzle, height: 0.7, kind: 'drone' }
}

export function turret(color: string, accent: string): ActorModel {
  const g = new THREE.Group(); const b = std(color, { r: 0.5, m: 0.8 }), a = std(accent, { e: accent, ei: 2.4 })
  g.add(bx(b, 0.9, 0.5, 0.9, 0, 0.25, 0)); g.add(cy(b, 0.3, 0.5, 0, 0.7, 0))
  const pivot = new THREE.Group(); pivot.position.y = 1.1; g.add(pivot)
  pivot.add(bx(b, 0.55, 0.38, 0.6)); const barrel = bx(std('#15171a', { m: 0.8 }), 0.09, 0.09, 0.8, 0.12, 0, 0.6); pivot.add(barrel); pivot.add(bx(std('#15171a', { m: 0.8 }), 0.09, 0.09, 0.8, -0.12, 0, 0.6))
  const eye = bx(a, 0.2, 0.1, 0.05, 0, 0.1, 0.31); pivot.add(eye)
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, 1.0); pivot.add(muzzle)
  return { group: g, legs: [], arms: [], pivot, eye: eye as THREE.Mesh, muzzle, height: 1.4, kind: 'turret' }
}

// ───── предметы мира ─────
export function crateMesh(size = 1, kind = 'rust') {
  const m = new THREE.Mesh(boxGeo(1, 1, 1, 1.2), kind === 'mil' ? mat('green') : mat('rust')); m.scale.set(size, size, size)
  m.castShadow = m.receiveShadow = true
  const f = new THREE.Mesh(BOX, std('#2a2a2a', { m: 0.7 })); f.scale.set(1.02, 0.08, 1.02); m.add(f.clone()); const f2 = f.clone(); f2.position.y = 0.46; m.add(f2); const f3 = f.clone(); f3.position.y = -0.46; m.add(f3)
  return m
}
export function barrelMesh(kind: string) {
  const color = kind === 'fuel' ? '#c8681a' : kind === 'rad' ? '#a8a020' : '#6a4a3a'
  const m = new THREE.Mesh(CYL, std(color, { r: 0.6, m: 0.6 })); m.scale.set(0.3, 0.9, 0.3); m.castShadow = true
  for (const y of [-0.3, 0.3]) { const r = new THREE.Mesh(CYL, std('#1a1a1a', { m: 0.7 })); r.scale.set(1.04, 0.07, 1.04); r.position.y = y; m.add(r) }
  if (kind === 'rad') { const t = new THREE.Mesh(BOX, std('#111')); t.scale.set(0.5, 0.35, 1.05); t.position.z = 0.2; m.add(t) }
  return m
}
export function pickupMesh(cat: string) {
  const colors: Record<string, string> = { weapon: '#3a3f44', ammo: '#b08a3a', medicine: '#d8d8d0', food: '#6a8a4a', water: '#4a8aa0', component: '#7a6a5a', electronics: '#3a6a5a', document: '#c8c0a0', artifact: '#9a5ab0', key: '#d0b030', quest: '#d0b030', tool: '#a07a30', armor: '#4a5a44', clothes: '#5a4a5a' }
  const m = new THREE.Mesh(BOX, std(colors[cat] ?? '#888', { r: 0.6, m: 0.3, e: colors[cat] ?? '#888', ei: 0.25 })); m.scale.set(0.3, 0.2, 0.22); m.castShadow = true
  return m
}
export function lockerMesh() {
  const g = new THREE.Group()
  g.add(bx(mat('green'), 0.9, 1.2, 0.6, 0, 0.6, 0)); g.add(bx(std('#222'), 0.04, 0.3, 0.04, 0.3, 0.7, 0.32)); g.add(bx(std('#caa030', { e: '#caa030', ei: 0.7 }), 0.14, 0.05, 0.02, -0.2, 1.0, 0.31))
  return g
}
export function terminalMesh() {
  const g = new THREE.Group(); const screen = std('#102018', { e: '#42ff9a', ei: 1.2, r: 0.3 })
  g.add(bx(std('#1a1c1e', { m: 0.7, r: 0.5 }), 0.8, 0.95, 0.55, 0, 0.475, 0)); const s = bx(screen, 0.62, 0.38, 0.05, 0, 1.0, 0.18); s.rotation.x = -0.3; g.add(s)
  g.add(bx(std('#2a2c2e'), 0.6, 0.06, 0.25, 0, 0.84, 0.3)); const l = new THREE.PointLight(0x42ff9a, 0.6, 5); l.position.set(0, 1.0, 0.7); g.add(l)
  return { g, screen: s, light: l }
}
export function doorMesh(w: number, h: number) {
  const g = new THREE.Group()
  g.add(bx(mat('metal'), w, h, 0.4, 0, h / 2, 0)); const hz = bx(mat('hazard'), w * 0.9, 0.35, 0.44, 0, h * 0.18, 0); g.add(hz); g.add(bx(std('#111'), 0.12, 0.5, 0.5, w * 0.3, h * 0.55, 0))
  g.traverse((o) => { (o as THREE.Mesh).receiveShadow = true })
  return g
}
/** Интерьерная мебель. Статичная геометрия, сливается в чанк — без коллайдеров
 *  у мелочи, крупные предметы получают коробку отдельно (см. world.ts). */
export function furnitureMesh(kind: string): THREE.Group | null {
  const g = new THREE.Group()
  // Источник света мебели помечается: world.ts выносит его в пул ламп (сцена не должна
  // создавать отдельный источник на каждый предмет в обход ограниченного пула).
  const markLight = (l: THREE.PointLight, kind: string) => { l.userData.lampKind = kind; g.add(l) }
  const wood = std('#5a4632', { r: 0.92 })
  const woodDark = std('#3d3024', { r: 0.95 })
  const steel = std('#5c636a', { r: 0.6, m: 0.35 })
  const dark = std('#26282b', { r: 0.85, m: 0.2 })
  const cloth = std('#6b6350', { r: 0.98 })
  const rust = std('#7a5340', { r: 0.9, m: 0.1 })
  switch (kind) {
    case 'table': {
      g.add(bx(wood, 1.5, 0.08, 0.9, 0, 0.74, 0))                       // столешница
      for (const [x, z] of [[-0.66, -0.36], [0.66, -0.36], [-0.66, 0.36], [0.66, 0.36]]) g.add(bx(steel, 0.07, 0.72, 0.07, x, 0.37, z))
      g.add(bx(steel, 1.3, 0.05, 0.7, 0, 0.16, 0))                      // нижняя связка
      // на столе: кружка, бумаги, лампа
      g.add(cy(std('#d8d2c0'), 0.05, 0.11, 0.4, 0.83, 0.2))
      g.add(bx(std('#cfc7ae'), 0.3, 0.01, 0.22, -0.35, 0.79, 0.1))
      g.add(cy(dark, 0.02, 0.3, -0.5, 0.94, -0.24)); g.add(cy(std('#ffd9a0', { e: '#ffd9a0', ei: 0.8 }), 0.09, 0.1, -0.5, 1.1, -0.24))
      const tableLight = new THREE.PointLight(0xffd7a0, 5, 4.5, 2)
      tableLight.position.set(-0.5, 1.03, -0.24); markLight(tableLight, 'task')
      break
    }
    case 'chair': {
      g.add(bx(cloth, 0.46, 0.07, 0.46, 0, 0.45, 0))
      g.add(bx(steel, 0.05, 0.44, 0.05, 0.19, 0.22, 0.19)); g.add(bx(steel, 0.05, 0.44, 0.05, -0.19, 0.22, 0.19))
      g.add(bx(steel, 0.05, 0.44, 0.05, 0.19, 0.22, -0.19)); g.add(bx(steel, 0.05, 0.44, 0.05, -0.19, 0.22, -0.19))
      g.add(bx(cloth, 0.46, 0.5, 0.06, 0, 0.72, -0.2))                   // спинка
      break
    }
    case 'shelf': {
      for (const y of [0.1, 0.62, 1.14]) g.add(bx(steel, 1.6, 0.05, 0.42, 0, y, 0))
      g.add(bx(steel, 0.05, 1.7, 0.42, -0.78, 0.85, 0)); g.add(bx(steel, 0.05, 1.7, 0.42, 0.78, 0.85, 0))
      g.add(bx(woodDark, 1.6, 1.7, 0.04, 0, 0.85, -0.2))
      // банки/коробки на полках
      for (let i = 0; i < 9; i++) {
        const x = -0.62 + (i % 5) * 0.3, y = i < 5 ? 0.2 : 0.72
        g.add(bx(i % 3 ? rust : cloth, 0.2, 0.24, 0.22, x, y + 0.12, 0.02))
      }
      break
    }
    case 'bed': {
      g.add(bx(steel, 0.9, 0.14, 2.0, 0, 0.42, 0))                       // рама
      g.add(bx(cloth, 0.82, 0.16, 1.9, 0, 0.56, 0))                      // матрас
      g.add(bx(std('#8a8270'), 0.7, 0.12, 0.35, 0, 0.66, -0.72))          // подушка
      g.add(bx(std('#4c5440'), 0.84, 0.1, 1.0, 0, 0.66, 0.36))            // одеяло
      for (const [x, z] of [[-0.38, -0.9], [0.38, -0.9], [-0.38, 0.9], [0.38, 0.9]]) g.add(bx(dark, 0.07, 0.36, 0.07, x, 0.18, z))
      break
    }
    case 'lockerbank': {
      // шкафчики: 3 секции, как в раздевалке
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * 0.62
        g.add(bx(mat('green'), 0.58, 1.9, 0.5, x, 0.95, 0))
        g.add(bx(dark, 0.02, 1.7, 0.02, x + 0.27, 0.95, 0.26))
        g.add(bx(std('#caa030', { e: '#caa030', ei: 0.5 }), 0.12, 0.04, 0.02, x, 1.05, 0.26))
      }
      break
    }
    case 'desk': {
      g.add(bx(woodDark, 1.8, 0.09, 0.8, 0, 0.76, 0))
      g.add(bx(steel, 0.5, 0.72, 0.7, -0.6, 0.38, 0))
      g.add(bx(steel, 0.06, 0.72, 0.6, 0.75, 0.38, 0))
      g.add(bx(dark, 0.42, 0.3, 0.06, 0, 0.95, -0.24)); g.add(bx(std('#2fa07a', { e: '#2fa07a', ei: 0.5 }), 0.36, 0.24, 0.02, 0, 0.95, -0.2))
      const ml = new THREE.PointLight(0x9affc8, 0.9, 3.2, 2); ml.position.set(0, 0.95, -0.1); markLight(ml, 'screen')
      g.add(bx(std('#c9c2ab'), 0.28, 0.01, 0.2, 0.55, 0.81, 0.1))
      // Настольная лампа: читаемый локальный ориентир вместо общего высветления.
      g.add(cy(dark, 0.09, 0.035, -0.62, 0.825, 0.12))
      g.add(cy(steel, 0.012, 0.38, -0.62, 1.02, 0.12))
      g.add(cy(steel, 0.1, 0.1, -0.62, 1.24, 0.12))
      g.add(cy(std('#ffe1ae', { e: '#ffe1ae', ei: 1.3 }), 0.083, 0.012, -0.62, 1.185, 0.12))
      const task = new THREE.PointLight(0xffd7a0, 8, 5.5, 2)
      task.position.set(-0.62, 1.14, 0.12); markLight(task, 'task')
      break
    }
    case 'cratebox': {
      g.add(bx(wood, 1.0, 0.9, 0.8, 0, 0.45, 0))
      g.add(bx(steel, 1.02, 0.07, 0.82, 0, 0.86, 0)); g.add(bx(steel, 1.02, 0.07, 0.82, 0, 0.06, 0))
      g.add(bx(woodDark, 0.3, 0.2, 0.02, 0, 0.5, 0.41))
      break
    }
    case 'stove': {
      g.add(bx(dark, 0.8, 0.9, 0.7, 0, 0.45, 0))
      g.add(bx(steel, 0.7, 0.1, 0.6, 0, 0.92, 0))
      g.add(cy(std('#c8681a', { e: '#ff6a14', ei: 0.7 }), 0.16, 0.04, 0, 0.98, 0))
      g.add(cy(steel, 0.06, 0.5, 0.2, 1.2, -0.25))
      const sl = new THREE.PointLight(0xff7a2a, 1.1, 3.4, 2); sl.position.set(0, 1.0, 0.1); markLight(sl, 'fire')
      break
    }
    case 'barrelfire': {
      // только сама бочка: пламя, искры и мерцающий свет собираются в World (updateFires)
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.9, 14), rust); shell.position.set(0, 0.45, 0); g.add(shell)
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 6, 14), steel); rim.rotation.x = Math.PI / 2; rim.position.y = 0.9; g.add(rim)
      const l = new THREE.PointLight(0xff9a4a, 14, 7, 2); l.position.set(0, 1.2, 0); markLight(l, 'fire')
      break
    }
    default: return null
  }
  g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true } })
  return g
}

export function deviceMesh(dev: string): { g: THREE.Group; size: [number, number, number]; light?: THREE.Mesh } {
  const g = new THREE.Group(); let size: [number, number, number] = [1, 1.4, 1]; let light: THREE.Mesh | undefined
  switch (dev) {
    case 'generator': {
      g.add(bx(mat('orange'), 2.6, 1.6, 1.4, 0, 0.8, 0)); g.add(cy(mat('metal'), 0.35, 1.2, -0.7, 2.0, 0)); g.add(cy(mat('metal'), 0.3, 1.0, 0.5, 1.9, 0))
      light = bx(std('#300', { e: '#ff7a1a', ei: 2 }), 0.2, 0.2, 0.05, 0.9, 1.3, 0.72); g.add(light); size = [2.6, 1.6, 1.4]; break
    }
    case 'vending': g.add(bx(std('#8a2a2a', { m: 0.4 }), 0.95, 1.9, 0.85, 0, 0.95, 0)); light = bx(std('#bfe', { e: '#9fe8ff', ei: 1.2 }), 0.7, 1.0, 0.05, 0, 1.2, 0.44); g.add(light); size = [0.95, 1.9, 0.85]; break
    case 'medstation': g.add(bx(mat('concrete'), 0.9, 1.7, 0.6, 0, 0.85, 0)); light = bx(std('#143', { e: '#44ff88', ei: 2 }), 0.4, 0.4, 0.05, 0, 1.3, 0.32); g.add(light); g.add(bx(std('#143', { e: '#44ff88', ei: 2 }), 0.15, 0.5, 0.05, 0, 1.3, 0.33)); size = [0.9, 1.7, 0.6]; break
    case 'intercom': g.add(bx(std('#222', { m: 0.7 }), 0.3, 0.45, 0.2, 0, 1.3, 0)); light = bx(std('#400', { e: '#ff3a2a', ei: 2.4 }), 0.08, 0.08, 0.03, 0, 1.45, 0.11); g.add(light); g.add(bx(std('#222', { m: 0.7 }), 0.1, 1.1, 0.1, 0, 0.55, -0.05)); size = [0.3, 1.5, 0.3]; break
    case 'breaker_ext': case 'breaker_main': g.add(bx(std('#3a3d40', { m: 0.7 }), 0.8, 1.3, 0.3, 0, 0.9, 0)); g.add(bx(std('#c33'), 0.1, 0.5, 0.1, 0, 1.0, 0.2)); light = bx(std('#300', { e: '#ff6a2a', ei: 2 }), 0.1, 0.1, 0.04, 0.25, 1.4, 0.16); g.add(light); size = [0.8, 1.3, 0.3]; break
    case 'jobs': {
      g.add(bx(std('#4a3a2a', { m: 0.9 }), 2.2, 1.4, 0.14, 0, 1.2, 0))
      g.add(bx(std('#2a2620', { m: 0.6 }), 2.06, 1.26, 0.06, 0, 1.2, 0.06))
      for (let i = 0; i < 4; i++) g.add(bx(std('#d8cba8', { m: 0.95 }), 0.42, 0.4, 0.02, -0.7 + (i % 2) * 1.4, 1.45 - Math.floor(i / 2) * 0.5, 0.1))
      light = bx(std('#320', { e: '#ffc856', ei: 1.6 }), 0.1, 0.1, 0.04, 0.95, 1.75, 0.12); g.add(light)
      size = [2.2, 1.9, 0.2]; break
    }
    case 'router': g.add(bx(std('#1a1c1e', { m: 0.7 }), 2.4, 1.0, 0.8, 0, 0.5, 0)); for (const x of [-0.7, 0, 0.7]) g.add(bx(std('#102018', { e: '#ffb040', ei: 1.4 }), 0.55, 0.35, 0.05, x, 1.1, 0.25)); light = bx(std('#300', { e: '#ffb040', ei: 2 }), 0.1, 0.1, 0.04, 1.0, 0.9, 0.42); g.add(light); size = [2.4, 1.2, 0.8]; break
    default: g.add(bx(std('#555'), 0.5, 0.5, 0.5, 0, 0.25, 0)); break
  }
  g.traverse((o) => { (o as THREE.Mesh).castShadow = true })
  return { g, size, light }
}

// ───── оружие от первого лица ─────
/** Рука: предплечье в рукаве, кисть в перчатке, большой палец и пальцы на рукояти.
 *  Без руки оружие читается как «летающая палка», поэтому она часть каждой модели. */
// Общая геометрия фаланг: скруглённые концы без отдельных сфер на каждом суставе.
const FINGER = new THREE.CapsuleGeometry(1, 1, 3, 6)
const SLEEVE = new THREE.CylinderGeometry(0.028, 0.05, 1, 8)
const UP = new THREE.Vector3(0, 1, 0)
function roundedSegment(m: THREE.Material, from: number[], to: number[], radius: number) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to)
  const delta = b.clone().sub(a)
  const mesh = new THREE.Mesh(FINGER, m)
  mesh.position.copy(a).add(b).multiplyScalar(0.5)
  mesh.scale.set(radius, delta.length() / 3 + radius * 0.4, radius)
  mesh.quaternion.setFromUnitVectors(UP, delta.normalize())
  return mesh
}

/** Сливаем статичные детали по материалу, не меняя положение кисти как целого.
 *  Насечки и фаланги не должны стоить отдельного draw call каждая. */
function batchWeaponParts(g: THREE.Group) {
  g.updateMatrixWorld(true)
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>()
  for (const o of [...g.children]) {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) continue
    let geo = o.geometry.clone().applyMatrix4(o.matrix)
    if (geo.index) { const flat = geo.toNonIndexed(); geo.dispose(); geo = flat }
    // ExtrudeGeometry имеет UV и normals, как и box/capsule; группы материалов не нужны.
    geo.clearGroups()
    const list = batches.get(o.material) ?? []
    list.push(geo); batches.set(o.material, list); g.remove(o)
  }
  for (const [material, pieces] of batches) {
    const geo = mergeGeometries(pieces, false)
    for (const p of pieces) p.dispose()
    if (!geo) throw new Error('Несовместимая геометрия оружия')
    geo.userData.weaponOwned = true
    const mesh = new THREE.Mesh(geo, material); mesh.castShadow = false
    g.add(mesh)
  }
}

function hand(skin: THREE.Material, glove: THREE.Material, o: { side?: 1 | -1 } = {}) {
  const g = new THREE.Group(), side = o.side ?? 1
  // Ладонь остаётся на рукояти; вниз поворачивается только предплечье, а не весь хват.
  const palm = new THREE.Mesh(FINGER, glove)
  palm.scale.set(0.021, 0.025, 0.033); palm.rotation.z = -side * 0.12
  g.add(palm)
  const wrist = new THREE.Vector3(0, -0.018, 0.008)
  // Локоть уходит назад к игроку и за нижний край, а не висит обрубком под цевьём.
  const elbow = side === -1 ? new THREE.Vector3(-0.14, -0.42, 0.55) : new THREE.Vector3(0.005, -0.35, 0.26)
  const sleeve = new THREE.Mesh(SLEEVE, glove)
  sleeve.position.copy(wrist).add(elbow).multiplyScalar(0.5)
  sleeve.scale.y = wrist.distanceTo(elbow)
  sleeve.quaternion.setFromUnitVectors(UP, wrist.clone().sub(elbow).normalize())
  g.add(sleeve)
  for (let i = 0; i < 4; i++) {
    const y = 0.043 - i * 0.024
    const index = i === 0
    const bend = [-side * 0.013, y, index ? -0.08 : -0.051]
    g.add(roundedSegment(glove, [side * 0.008, y, -0.018], bend, index ? 0.008 : 0.009))
    g.add(roundedSegment(skin, bend, [-side * (index ? 0.03 : 0.052), y - 0.004, index ? -0.086 : -0.049], 0.008))
  }
  // Большой палец ложится с противоположной стороны, а не торчит кубиком наружу.
  g.add(roundedSegment(glove, [-side * 0.008, 0.035, 0.025], [-side * 0.05, 0.047, 0.015], 0.012))
  g.add(roundedSegment(skin, [-side * 0.05, 0.047, 0.015], [-side * 0.062, 0.032, -0.02], 0.01))
  batchWeaponParts(g)
  return g
}

function bevelBox(m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) {
  const b = 0.003, hw = w / 2 - b, hh = h / 2 - b
  const shape = new THREE.Shape()
  shape.moveTo(-hw, -hh); shape.lineTo(hw, -hh); shape.lineTo(hw, hh); shape.lineTo(-hw, hh); shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 1, steps: 1, curveSegments: 1 })
  geo.translate(0, 0, -d / 2 + b)
  const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z)
  return mesh
}

/** Освобождаем только личные буферы модели: общая палитра и примитивы живут дальше. */
export function disposeWeaponModel(group: THREE.Object3D) {
  group.traverse((o) => {
    if (o instanceof THREE.Mesh && o.geometry.userData.weaponOwned) o.geometry.dispose()
  })
}

export function weaponModel(w: WeaponDef): { group: THREE.Group; muzzle: THREE.Object3D; hands: THREE.Object3D } {
  // Параметры подобраны под «оружейный» свет в player.ts: высокий metalness в тёмной сцене
  // превращал оружие в чёрный силуэт, поэтому металл ниже, шероховатость выше.
  const g = new THREE.Group()
  g.name = w.id
  const body = std(w.color, { r: 0.62, m: 0.35 }), dark = std('#22262a', { r: 0.7, m: 0.25 })
  const steel = std('#4a5054', { r: 0.45, m: 0.65 }), wood = std('#5a4230', { r: 0.85, m: 0.02 })
  const skin = std('#7d5f47', { r: 0.9 }), glove = std('#2b2822', { r: 0.92 })  // кожа темнее: не читается как белая перчатка
  const muzzle = new THREE.Object3D()
  const hands = new THREE.Group()
  const add = (o: THREE.Mesh) => { o.castShadow = false; g.add(o); return o }
  switch (w.type) {
    case 'melee':
      if (w.id === 'fists') {
        add(bx(skin, 0.095, 0.095, 0.14, 0.02, -0.02, -0.03)); add(bx(skin, 0.095, 0.095, 0.14, -0.3, -0.05, 0.04))
        muzzle.position.set(0, 0, -0.12)
      } else {
        add(bx(steel, 0.032, 0.032, 0.62, 0, 0, -0.28))                      // стержень
        add(bx(steel, 0.032, 0.11, 0.032, 0, -0.05, -0.56))                  // загнутый конец
        add(bx(wood, 0.05, 0.14, 0.05, 0, -0.02, 0.05))                      // рукоять
        muzzle.position.set(0, 0, -0.6)
      }
      break
    case 'throw': add(bx(body, 0.08, 0.11, 0.08, 0, 0, 0)); add(bx(dark, 0.03, 0.03, 0.05, 0, 0.06, 0)); muzzle.position.set(0, 0, -0.1); break
    case 'pistol':
      add(bevelBox(steel, 0.05, 0.072, 0.27, 0, 0.015, -0.1))                      // затвор
      add(bevelBox(body, 0.056, 0.048, 0.2, 0, -0.032, -0.07))                     // рамка
      add(bx(dark, 0.048, 0.14, 0.075, 0, -0.1, 0.03))                       // рукоять
      // Скоба с настоящим отверстием вместо сплошного блока.
      {
        const guard = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.003, 6, 16), dark)
        guard.rotation.y = Math.PI / 2; guard.position.set(0, -0.063, -0.055); add(guard)
      }
      add(bx(steel, 0.006, 0.022, 0.006, 0, -0.054, -0.049))                 // спуск
      // U-образный целик: в просвете остаётся видна мушка.
      add(bx(dark, 0.044, 0.005, 0.016, 0, 0.053, 0.02))
      for (const x of [-0.017, 0.017]) add(bx(dark, 0.01, 0.016, 0.016, x, 0.061, 0.02))
      // Насечки на затворе и окно выброса гильз.
      for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
        const cut = add(bx(dark, 0.0015, 0.04, 0.003, side * 0.025, 0.016, 0.021 - i * 0.009))
        cut.rotation.x = -0.18
      }
      add(bx(dark, 0.0015, 0.022, 0.045, 0.0255, 0.024, -0.11))
      add(bx(dark, 0.012, 0.016, 0.012, 0, 0.058, -0.2))                     // мушка
      add(bevelBox(steel, 0.05, 0.062, 0.03, 0, 0.015, -0.25))
      {
        const crown = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.003, 6, 16), steel)
        crown.position.set(0, 0.015, -0.267); add(crown)
        const bore = new THREE.Mesh(new THREE.CircleGeometry(0.009, 16), dark)
        bore.rotation.y = Math.PI; bore.position.set(0, 0.015, -0.266); add(bore)
      }
      muzzle.position.set(0, 0.015, -0.27)
      break
    case 'energy':
      add(bx(body, 0.09, 0.11, 0.34, 0, 0, -0.08))
      add(bx(std('#4aff8a', { e: '#4aff8a', ei: 2 }), 0.045, 0.045, 0.2, 0, 0.068, -0.08))
      add(bx(dark, 0.05, 0.12, 0.06, 0, -0.1, 0.05))
      add(bx(steel, 0.12, 0.038, 0.038, 0, 0.005, -0.28))
      add(bx(std('#4aff8a', { e: '#4aff8a', ei: 1.6 }), 0.032, 0.032, 0.03, 0, 0.005, -0.31))
      muzzle.position.set(0, 0.005, -0.33)
      break
    case 'shotgun':
      add(bx(body, 0.062, 0.08, 0.6, 0, 0.01, -0.2))                         // ствольная коробка
      add(bx(steel, 0.044, 0.044, 0.5, 0, -0.045, -0.33))                    // магазин-трубка
      add(bx(wood, 0.058, 0.062, 0.23, 0, -0.043, -0.6))                     // цевьё
      add(bx(wood, 0.06, 0.11, 0.26, 0, -0.05, 0.18))                        // приклад
      add(bx(dark, 0.012, 0.016, 0.012, 0, 0.052, -0.48))                    // мушка
      muzzle.position.set(0, 0.01, -0.64)
      break
    case 'sniper':
      add(bx(body, 0.06, 0.09, 0.88, 0, 0, -0.26))                           // ложа
      add(bx(steel, 0.032, 0.032, 0.46, 0, 0.035, -0.5))                     // ствол
      add(bx(dark, 0.05, 0.055, 0.3, 0, 0.1, -0.16))                         // прицел
      add(bx(std('#7fa6a0', { r: 0.15, m: 0.3 }), 0.038, 0.038, 0.02, 0, 0.1, -0.31)) // линза
      add(bx(dark, 0.045, 0.028, 0.05, 0, 0.1, 0.0))
      add(bx(wood, 0.06, 0.13, 0.28, 0, -0.045, 0.24))                       // приклад
      add(bx(steel, 0.018, 0.09, 0.018, 0.022, -0.1, -0.18))                 // сошки
      muzzle.position.set(0, 0.035, -0.74)
      break
    default:
      add(bx(body, 0.06, 0.09, w.len, 0, 0, -w.len / 2 + 0.1))
      add(bx(steel, 0.03, 0.03, w.len * 0.5, 0, 0.038, -w.len * 0.62))
      add(bx(dark, 0.05, 0.12, 0.07, 0, -0.1, 0.05))                         // рукоять
      add(bx(wood, 0.06, 0.1, 0.25, 0, -0.02, 0.28))                         // приклад
      add(bx(dark, 0.035, 0.09, 0.08, 0, -0.1, -w.len * 0.42))               // магазин
      add(bx(dark, 0.012, 0.016, 0.012, 0, 0.06, -w.len * 0.92))             // мушка
      muzzle.position.set(0, 0.02, -w.len)
  }
  batchWeaponParts(g)
  g.add(muzzle)
  // руки: правая на рукояти, левая — поддержка длинного оружия
  const r = hand(skin, glove, { side: 1 })
  // Ладонь у правой щёчки рукояти, фаланги огибают её спереди.
  r.name = 'right-hand'
  const stockGrip = w.type === 'shotgun' || w.type === 'sniper'
  r.position.set(0.038, stockGrip ? -0.09 : -0.108, stockGrip ? 0.13 : 0.035); r.rotation.set(0.08, 0.1, -0.05)
  hands.add(r)
  if (w.type === 'shotgun' || w.type === 'sniper' || w.type === 'auto' || w.type === 'rifle') {
    const l = hand(skin, glove, { side: -1 })
    l.name = 'left-hand'
    const supportZ = w.type === 'shotgun' ? -0.56 : w.type === 'sniper' ? -0.47 : -w.len * 0.66
    l.position.set(-0.037, -0.075, supportZ); l.rotation.set(0.16, -0.3, -0.14); l.scale.setScalar(0.92)
    hands.add(l)
  }
  g.add(hands)
  return { group: g, muzzle, hands }
}
