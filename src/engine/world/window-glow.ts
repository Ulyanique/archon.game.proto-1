import * as THREE from 'three'
import { hash2 } from '../noise'

/** Свет за занавесками: тёплая лампа, тусклая лампа, холодная трубка. Четвёртое окно тёмное. */
const TINTS = ['#ffb45e', '#e08a44', '#cfe0d2'] as const
const LEVELS = [1.5, 0.75, 0.9] as const

function glowMaterial(color: string, index: number) {
  const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.62, depthWrite: false, vertexColors: true })
  material.name = `window-glow:${index}`
  material.visible = false
  return material
}
export const windowGlowMats: readonly THREE.MeshBasicMaterial[] = TINTS.map(glowMaterial)
const base = TINTS.map((tint) => new THREE.Color(tint))

/** Одно и то же окно всегда горит одинаково; примерно каждое третье остаётся тёмным. */
export function windowGlowFor(x: number, y: number, z: number): THREE.MeshBasicMaterial | null {
  const pick = hash2(Math.round(x * 2), Math.round(z * 2 + y * 31), 7741)
  return pick < 0.34 ? null : windowGlowMats[pick < 0.68 ? 0 : pick < 0.88 ? 1 : 2]!
}

/** Плоскость видна только снаружи: изнутри комнаты у неё обратная сторона. Низ занавески светлее. */
export function windowGlowGeometry() {
  const geometry = new THREE.PlaneGeometry(1.34, 1.13, 2, 3), position = geometry.attributes.position!, color = new Float32Array(position.count * 3)
  for (let i = 0; i < position.count; i++) {
    const center = 1 - Math.abs(position.getX(i)) / 0.67, high = position.getY(i) / 1.13 + 0.5
    color.fill(0.42 + center * 0.4 + high * 0.18, i * 3, i * 3 + 3)
  }
  return geometry.setAttribute('color', new THREE.BufferAttribute(color, 3))
}

/** Окна загораются в сумерках и гаснут вместе с сетью посёлка. */
export function updateWindowGlow(night: number, power: number, flick: number) {
  const evening = Math.max(0, Math.min(1, (night - 0.25) / 0.45)), supply = power > 0.04 ? 0.55 + 0.45 * power : 0
  const level = evening * supply * (0.85 + 0.15 * flick)
  windowGlowMats.forEach((material, i) => {
    material.visible = level > 0.01
    material.opacity = 0.62 * Math.min(1, evening * 1.5)
    material.color.copy(base[i]!).multiplyScalar(LEVELS[i]! * level)
  })
}
