import * as THREE from 'three'
import { finishMaterial } from './finishes'
import { mulberry } from './noise'

function tex(size: number, draw: (c: CanvasRenderingContext2D, s: number, r: () => number) => void, seed: number, repeat = 1): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = cv.height = size
  const c = cv.getContext('2d')!
  draw(c, size, mulberry(seed))
  const t = new THREE.CanvasTexture(cv)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  t.repeat.set(repeat, repeat)
  return t
}
function grassTex(): THREE.CanvasTexture {
  const s = 128
  const cv = document.createElement('canvas'); cv.width = cv.height = s
  const c = cv.getContext('2d')!
  const r = mulberry(41)
  // Пучок сухих стеблей: тонкие травинки с наклоном, без «кубиков» листвы.
  for (let i = 0; i < 46; i++) {
    const x0 = s * (0.1 + r() * 0.8), h = s * (0.45 + r() * 0.5), bend = (r() - 0.5) * s * 0.5
    const w = 1 + r() * 2.2
    const g = c.createLinearGradient(x0, s, x0 + bend, s - h)
    g.addColorStop(0, `rgba(${70 + r() * 40 | 0},${64 + r() * 34 | 0},${34 + r() * 24 | 0},0.95)`)
    g.addColorStop(1, `rgba(${110 + r() * 50 | 0},${100 + r() * 40 | 0},${56 + r() * 30 | 0},0.75)`)
    c.strokeStyle = g; c.lineWidth = w; c.beginPath()
    c.moveTo(x0, s); c.quadraticCurveTo(x0 + bend * 0.4, s - h * 0.55, x0 + bend, s - h)
    c.stroke()
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

const speckle = (c: CanvasRenderingContext2D, s: number, r: () => number, n: number, light: string, dark: string, maxSz = 3) => {
  for (let i = 0; i < n; i++) {
    c.fillStyle = r() > 0.5 ? light : dark
    c.globalAlpha = 0.05 + r() * 0.12
    c.fillRect(r() * s, r() * s, 1 + r() * maxSz, 1 + r() * maxSz)
  }
  c.globalAlpha = 1
}

export type MatId = 'clinicTrim' | 'limePlaster' | 'castConcrete' | 'paintedSteel' | 'ground' | 'fire' | 'fireOuter' | 'wood' | 'bush' | 'plaza' | 'concrete' | 'concrete2' | 'metal' | 'rust' | 'orange' | 'green' | 'glass' | 'bio' | 'rubber' | 'rock' | 'hazard' | 'cloth' | 'screen' | 'dark' | 'emissive_red' | 'plasterB'

let M: Record<string, THREE.Material> | null = null


export function materials(): Record<string, THREE.Material> {
  if (M) return M
  // Земля: тёплая пыль с прожилками и трещинами. Раньше была почти белой — отсюда «выжженная» картинка.
  const ground = tex(256, (c, s, r) => {
    c.fillStyle = '#8a7a5f'; c.fillRect(0, 0, s, s)
    for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(${120 + r() * 50 | 0},${100 + r() * 40 | 0},${70 + r() * 30 | 0},.18)`; c.beginPath(); c.arc(r() * s, r() * s, 6 + r() * 26, 0, 7); c.fill() }
    speckle(c, s, r, 4200, '#c9b58c', '#3a2f20', 3)
    for (let i = 0; i < 22; i++) {
      c.strokeStyle = `rgba(30,24,16,${0.12 + r() * 0.18})`; c.lineWidth = 0.6 + r() * 1.4
      c.beginPath(); let x = r() * s, y = r() * s; c.moveTo(x, y)
      for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 30; y += (r() - 0.5) * 30; c.lineTo(x, y) }
      c.stroke()
    }
  }, 1, 1)
  const concrete = tex(256, (c, s, r) => {
    c.fillStyle = '#9d9e9a'; c.fillRect(0, 0, s, s)
    // крупные пятна влаги/выцветания: без них стена читалась «досками» из-за вертикальных полос
    for (let i = 0; i < 26; i++) {
      const x = r() * s, y = r() * s, rr = 12 + r() * 42
      const g = c.createRadialGradient(x, y, 0, x, y, rr)
      const dark = r() > 0.45
      g.addColorStop(0, dark ? 'rgba(52,46,38,.16)' : 'rgba(226,220,206,.14)')
      g.addColorStop(1, 'rgba(0,0,0,0)')
      c.fillStyle = g; c.beginPath(); c.arc(x, y, rr, 0, 7); c.fill()
    }
    speckle(c, s, r, 14000, '#fff', '#111', 1.5)
    // шов между панелями: одна линия на тайл, тонкая и не по центру
    c.strokeStyle = 'rgba(20,16,12,.35)'; c.lineWidth = 1.5
    c.beginPath(); c.moveTo(0, 3); c.lineTo(s, 3); c.moveTo(3, 0); c.lineTo(3, s); c.stroke()
  }, 3, 2)
  const metal = tex(256, (c, s, r) => {
    c.fillStyle = '#7d8286'; c.fillRect(0, 0, s, s)
    for (let y = 0; y < s; y += 32) { c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, y, s, 2); for (let x = 8; x < s; x += 48) { c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.arc(x, y + 7, 2, 0, 7); c.fill() } }
    speckle(c, s, r, 9000, '#fff', '#000', 1.4)
    for (let i = 0; i < 30; i++) { c.fillStyle = `rgba(120,60,20,${0.08 + r() * 0.15})`; c.fillRect(r() * s, r() * s, 4 + r() * 20, 6 + r() * 40) }
  }, 3, 1)
  const rust = tex(256, (c, s, r) => { c.fillStyle = '#8a5a3c'; c.fillRect(0, 0, s, s); speckle(c, s, r, 9000, '#d08a50', '#3a1a0a', 3); speckle(c, s, r, 1500, '#2a1a10', '#2a1a10', 12) }, 4, 1)
  const rock = tex(256, (c, s, r) => { c.fillStyle = '#6a6a66'; c.fillRect(0, 0, s, s); speckle(c, s, r, 9000, '#aaa', '#000', 4) }, 5, 1)
  const cloth = tex(128, (c, s, r) => { c.fillStyle = '#6a6252'; c.fillRect(0, 0, s, s); for (let i = 0; i < s; i += 2) { c.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.08})`; c.fillRect(i, 0, 1, s) } }, 6, 1)
  const hazard = tex(128, (c, s) => { c.fillStyle = '#c9a227'; c.fillRect(0, 0, s, s); c.fillStyle = '#1a1a1a'; for (let i = -s; i < s * 2; i += 32) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 16, 0); c.lineTo(i + 16 - s, s); c.lineTo(i - s, s); c.fill() } }, 7, 1)

  // Дерево: доски с волокнами и стыками — для мебели и настилов.
  const woodTex = tex(256, (c, s, r) => {
    c.fillStyle = '#7a5c3e'; c.fillRect(0, 0, s, s)
    for (let y = 0; y < s; y += 32) {
      c.fillStyle = `rgba(${40 + r() * 30 | 0},${26 + r() * 20 | 0},${14 + r() * 12 | 0},.35)`; c.fillRect(0, y, s, 2)
      for (let i = 0; i < 26; i++) {
        const yy = y + 3 + r() * 27, x = r() * s, w = 20 + r() * 90
        c.strokeStyle = `rgba(${30 + r() * 40 | 0},${20 + r() * 26 | 0},${10 + r() * 16 | 0},${0.08 + r() * 0.16})`
        c.lineWidth = 0.6 + r() * 1.4; c.beginPath(); c.moveTo(x, yy); c.bezierCurveTo(x + w * 0.3, yy + (r() - 0.5) * 3, x + w * 0.6, yy + (r() - 0.5) * 3, x + w, yy); c.stroke()
      }
    }
    speckle(c, s, r, 5000, '#c8a274', '#2a1c10', 2)
  }, 11, 1)
  const plazaTex = concrete.clone()
  plazaTex.needsUpdate = true
  plazaTex.repeat.set(7, 7)
  M = {
    ground: new THREE.MeshStandardMaterial({ map: ground, vertexColors: true, roughness: 0.96, metalness: 0.0, flatShading: true }),
    concrete: new THREE.MeshStandardMaterial({ map: concrete, color: '#b3ada0', roughness: 0.94, metalness: 0.02 }),
    fire: new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
    fireOuter: new THREE.MeshBasicMaterial({ color: '#ff7a24', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
    wood: new THREE.MeshStandardMaterial({ map: woodTex, color: '#8a6d4e', roughness: 0.92, metalness: 0.02 }),
    bush: new THREE.MeshBasicMaterial({ map: grassTex(), color: '#a89e78', transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }),
    // Пол плаца: та же бетонная текстура, но с крупным повтором — иначе пятна плитки
    // складывались в заметную шахматку на 56 метрах.
    plaza: new THREE.MeshStandardMaterial({ map: plazaTex, color: '#8a857a', roughness: 0.97, metalness: 0.01 }),
    concrete2: new THREE.MeshStandardMaterial({ map: concrete, color: '#837c70', roughness: 0.96, metalness: 0.02 }),
    plasterB: new THREE.MeshStandardMaterial({ map: concrete, color: '#a4837a', roughness: 0.95 }),
    metal: new THREE.MeshStandardMaterial({ map: metal, color: '#a8aeb2', roughness: 0.68, metalness: 0.32 }),
    rust: new THREE.MeshStandardMaterial({ map: rust, color: '#a8836c', roughness: 0.88, metalness: 0.12 }),
    orange: new THREE.MeshStandardMaterial({ map: metal, color: '#d0782a', roughness: 0.7, metalness: 0.2 }),
    green: new THREE.MeshStandardMaterial({ map: metal, color: '#5f7a58', roughness: 0.72, metalness: 0.18 }),
    glass: new THREE.MeshStandardMaterial({ color: '#7fa6a0', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.35 }),
    bio: new THREE.MeshStandardMaterial({ color: '#2c5a38', emissive: '#58ff8a', emissiveIntensity: 0.45, roughness: 0.3, transparent: true, opacity: 0.8 }),
    rubber: new THREE.MeshStandardMaterial({ color: '#26262a', roughness: 0.96 }),
    rock: new THREE.MeshStandardMaterial({ map: rock, color: '#7e786e', roughness: 1, flatShading: true }),
    hazard: new THREE.MeshStandardMaterial({ map: hazard, roughness: 0.7 }),
    cloth: new THREE.MeshStandardMaterial({ map: cloth, color: '#9a8c6a', roughness: 1, side: THREE.DoubleSide }),
    screen: new THREE.MeshStandardMaterial({ color: '#102018', emissive: '#42ff9a', emissiveIntensity: 1.1, roughness: 0.3 }),
    dark: new THREE.MeshStandardMaterial({ color: '#2a2d31', roughness: 0.78, metalness: 0.25 }),
    emissive_red: new THREE.MeshStandardMaterial({ color: '#400', emissive: '#ff2a1a', emissiveIntensity: 1.5 }),
  }
  return M
}
export const mat = (id: string) => id === 'clinicTrim' ? finishMaterial('paintedSteel', '#657c70') : id === 'limePlaster' || id === 'castConcrete' || id === 'paintedSteel' ? finishMaterial(id) : materials()[id] ?? materials().concrete

/** Box с UV, пропорциональными реальным размерам (текстура не растягивается) */
export function boxGeo(sx: number, sy: number, sz: number, tile = 4): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(sx, sy, sz)
  const uv = g.attributes.uv as THREE.BufferAttribute
  const dims: [number, number][] = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]]
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile) }
  return g
}
