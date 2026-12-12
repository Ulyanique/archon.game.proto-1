import * as THREE from 'three'
import { tex } from '../materials/canvas'

const linenWeave = tex(128, (c, s, r) => {
  c.fillStyle = '#9eab99'
  c.fillRect(0, 0, s, s)
  // Fine warp-and-weft variation; subtle enough to read as woven linen at room scale.
  for (let y = 0; y < s; y += 2) {
    c.fillStyle = `rgba(255,255,255,${0.035 + r() * 0.035})`
    c.fillRect(0, y, s, 1)
  }
  for (let x = 0; x < s; x += 2) {
    c.fillStyle = `rgba(30,38,31,${0.025 + r() * 0.035})`
    c.fillRect(x, 0, 1, s)
  }
  for (let i = 0; i < 90; i++) {
    c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(35,42,34,0.08)'
    c.fillRect(r() * s, r() * s, 1, 1)
  }
}, 41, 1)

const quiltWeave = tex(128, (c, s, r) => {
  c.fillStyle = '#c4c4c4'
  c.fillRect(0, 0, s, s)
  // Four-by-four padded diamonds with alternating highlight/shadow edges; each tile reads as stitched fabric at bed scale.
  const step = s / 4
  for (let gy = -1; gy <= 4; gy++) for (let gx = -1; gx <= 4; gx++) {
    const x = gx * step, y = gy * step
    c.beginPath()
    c.moveTo(x, y - step / 2)
    c.lineTo(x + step / 2, y)
    c.lineTo(x, y + step / 2)
    c.lineTo(x - step / 2, y)
    c.closePath()
    c.strokeStyle = 'rgba(70,65,57,0.14)'
    c.lineWidth = 1.35
    c.stroke()
    c.beginPath()
    c.moveTo(x + 1.5, y - step / 2 + 1.5)
    c.lineTo(x + step / 2 - 1.5, y + 1.5)
    c.strokeStyle = 'rgba(255,255,255,0.16)'
    c.lineWidth = 1
    c.stroke()
  }
  for (let i = 0; i < 180; i++) {
    c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(40,38,34,0.04)'
    c.fillRect(r() * s, r() * s, 1, 1)
  }
}, 43, 1)

export const metal = new THREE.MeshStandardMaterial({ color: '#59625e', metalness: 0.55, roughness: 0.65 })

export const enamel = new THREE.MeshStandardMaterial({ color: '#bcc4af', metalness: 0.22, roughness: 0.65 })

export const rubbleStone = new THREE.MeshStandardMaterial({ color: '#837e6c', roughness: 0.98 })

rubbleStone.userData.groundDetail = true

export const bark = new THREE.MeshStandardMaterial({ color: '#62513f', roughness: 1 })

export const soil = new THREE.MeshStandardMaterial({ color: '#403b28', roughness: 1 })

export const linen = new THREE.MeshStandardMaterial({ map: linenWeave, bumpMap: linenWeave, bumpScale: 0.018, color: '#c7c9b8', roughness: 0.96 })
/** Отдельный стёганый текстиль покрывала с микрорельефом ромбов, не переиспользующий гладкую ткань простыней. */
export const bedTextile = new THREE.MeshStandardMaterial({ map: quiltWeave, bumpMap: quiltWeave, bumpScale: 0.035, color: '#b2a58b', roughness: 0.99 })
export const bedStitch = new THREE.MeshStandardMaterial({ color: '#817765', roughness: 1 })

export const light = new THREE.MeshStandardMaterial({ color: '#fff0cd', emissive: '#ffdb9c', emissiveIntensity: 1.2, roughness: 0.35 })

export const screenMat = new THREE.MeshStandardMaterial({ color: '#092b21', emissive: '#4eac7e', emissiveIntensity: 0.7, roughness: 0.28 })

export const geometry = new Map<string, THREE.BufferGeometry>()

export const templates = new Map<string, THREE.Group>()

export const geo = (key: string, build: () => THREE.BufferGeometry) => {
  let g = geometry.get(key)
  if (!g) {
    g = build()
    geometry.set(key, g)
  }
  return g
}

export const box = geo('box', () => new THREE.BoxGeometry(1, 1, 1))

export const ball = geo('ball', () => new THREE.SphereGeometry(1, 12, 8))

export const cyl = geo('cylinder', () => new THREE.CylinderGeometry(1, 1, 1, 12))

export const ring = geo('ring', () => new THREE.TorusGeometry(1, 0.055, 5, 16))
