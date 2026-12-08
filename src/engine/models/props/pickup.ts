import * as THREE from 'three'
import { BOX, std } from '../primitives'

export function pickupMesh(cat: string) {
  const colors: Record<string, string> = {
    weapon: '#3a3f44',
    ammo: '#b08a3a',
    medicine: '#d8d8d0',
    food: '#6a8a4a',
    water: '#4a8aa0',
    component: '#7a6a5a',
    electronics: '#3a6a5a',
    document: '#c8c0a0',
    artifact: '#9a5ab0',
    key: '#d0b030',
    quest: '#d0b030',
    tool: '#a07a30',
    armor: '#4a5a44',
    clothes: '#5a4a5a',
  }
  const m = new THREE.Mesh(BOX, std(colors[cat] ?? '#888', { r: 0.6, m: 0.3, e: colors[cat] ?? '#888', ei: 0.25 }))
  m.scale.set(0.3, 0.2, 0.22)
  m.castShadow = true
  return m
}
