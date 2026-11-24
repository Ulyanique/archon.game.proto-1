// Процедурные модели: люди, роботы, звери, объекты мира, оружие от первого лица
import * as THREE from 'three'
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
  eye?: THREE.Mesh; muzzle: THREE.Object3D; height: number; kind: string; gun?: THREE.Object3D
}

export function humanoid(o: { color: string; accent: string; skin: string; scale?: number; robot?: boolean; heavy?: boolean }): ActorModel {
  const g = new THREE.Group()
  const robot = !!o.robot
  const body = std(o.color, { r: robot ? 0.5 : 0.9, m: robot ? 0.7 : 0.05 })
  const acc = std(o.accent, { r: 0.7, m: robot ? 0.5 : 0.05 })
  const skin = std(o.skin, { r: 0.8 })
  const bulk = o.heavy ? 1.25 : 1
  g.add(bx(body, 0.52 * bulk, 0.6, 0.3 * bulk, 0, 1.15, 0))
  g.add(bx(acc, 0.46 * bulk, 0.2, 0.27, 0, 0.8, 0))
  g.add(bx(acc, 0.54 * bulk, 0.1, 0.32 * bulk, 0, 1.4, 0))
  const head = new THREE.Group(); head.position.set(0, 1.55, 0)
  let eye: THREE.Mesh | undefined
  if (robot) {
    head.add(bx(body, 0.28, 0.24, 0.28))
    eye = bx(std(o.accent, { e: o.accent, ei: 2.2 }), 0.2, 0.06, 0.04, 0, 0.02, 0.15); head.add(eye)
  } else {
    head.add(sp(skin, 0.13, 0, 0.05, 0)); head.add(bx(acc, 0.28, 0.08, 0.28, 0, 0.14, 0))
  }
  g.add(head)
  const mkLeg = (x: number) => { const p = new THREE.Group(); p.position.set(x, 0.85, 0); p.add(bx(body, 0.17, 0.82, 0.19, 0, -0.41, 0)); p.add(bx(acc, 0.2, 0.1, 0.3, 0, -0.82, 0.04)); g.add(p); return p }
  const mkArm = (x: number) => { const p = new THREE.Group(); p.position.set(x, 1.42, 0); p.add(bx(robot ? body : acc, 0.13, 0.62, 0.15, 0, -0.3, 0)); p.add(bx(skin, 0.11, 0.1, 0.11, 0, -0.65, 0)); g.add(p); return p }
  const legs = [mkLeg(-0.13), mkLeg(0.13)]
  const arms = [mkArm(-0.34 * bulk), mkArm(0.34 * bulk)]
  const gun = new THREE.Group(); gun.position.set(0, -0.62, 0.1); gun.add(bx(std('#1b1d1f', { m: 0.6 }), 0.07, 0.1, 0.5, 0, 0, 0.18)); arms[1].add(gun)
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, 0.45); gun.add(muzzle)
  arms[1].rotation.x = -1.2
  g.scale.setScalar(o.scale ?? 1)
  return { group: g, legs, arms, head, eye, muzzle, height: 1.75 * (o.scale ?? 1), kind: 'humanoid', gun }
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
export function weaponModel(w: WeaponDef): { group: THREE.Group; muzzle: THREE.Object3D } {
  // Параметры подобраны под «оружейный» свет в player.ts: высокий metalness в тёмной сцене
  // превращал оружие в чёрный силуэт, поэтому металл ниже, шероховатость выше.
  const g = new THREE.Group(); const body = std(w.color, { r: 0.62, m: 0.35 }), dark = std('#22262a', { r: 0.7, m: 0.25 })
  const muzzle = new THREE.Object3D()
  const add = (o: THREE.Mesh) => { o.castShadow = false; g.add(o); return o }
  switch (w.type) {
    case 'melee':
      if (w.id === 'fists') { add(bx(std('#c8a08a'), 0.1, 0.1, 0.16, 0.0, 0, 0)); add(bx(std('#c8a08a'), 0.1, 0.1, 0.16, -0.34, -0.05, 0.05)) }
      else { add(bx(body, 0.035, 0.035, 0.7, 0, 0, -0.25)); add(bx(body, 0.035, 0.12, 0.035, 0, -0.06, -0.6)); add(bx(dark, 0.045, 0.045, 0.2, 0, 0, 0.1)) }
      break
    case 'throw': add(bx(body, 0.07, 0.1, 0.07, 0, 0, 0)); break
    case 'pistol': add(bx(body, 0.05, 0.07, 0.24, 0, 0, -0.1)); add(bx(dark, 0.045, 0.13, 0.06, 0, -0.09, 0.0)); muzzle.position.set(0, 0.01, -0.24); break
    case 'energy': add(bx(body, 0.09, 0.11, 0.36, 0, 0, -0.1)); add(bx(std('#4aff8a', { e: '#4aff8a', ei: 2 }), 0.05, 0.05, 0.2, 0, 0.065, -0.1)); add(bx(dark, 0.05, 0.12, 0.06, 0, -0.1, 0.05)); add(bx(dark, 0.12, 0.04, 0.04, 0, 0, -0.3)); muzzle.position.set(0, 0, -0.35); break
    case 'shotgun': add(bx(body, 0.06, 0.08, 0.7, 0, 0, -0.25)); add(bx(dark, 0.05, 0.05, 0.5, 0, -0.06, -0.33)); add(bx(std('#4a3a2a'), 0.06, 0.12, 0.3, 0, -0.04, 0.2)); muzzle.position.set(0, 0, -0.62); break
    case 'sniper': add(bx(body, 0.06, 0.09, 0.95, 0, 0, -0.3)); add(bx(dark, 0.05, 0.06, 0.3, 0, 0.1, -0.2)); add(bx(dark, 0.04, 0.04, 0.15, 0, 0.1, -0.05)); add(bx(std('#3a3a3a'), 0.06, 0.15, 0.3, 0, -0.04, 0.3)); muzzle.position.set(0, 0, -0.8); break
    default: add(bx(body, 0.06, 0.09, w.len, 0, 0, -w.len / 2 + 0.1)); add(bx(dark, 0.05, 0.12, 0.07, 0, -0.1, 0.05)); add(bx(dark, 0.04, 0.16, 0.05, 0, -0.1, -0.1)); add(bx(std('#4a3a2a'), 0.06, 0.1, 0.25, 0, -0.02, 0.28)); muzzle.position.set(0, 0, -w.len)
  }
  g.add(muzzle)
  return { group: g, muzzle }
}
