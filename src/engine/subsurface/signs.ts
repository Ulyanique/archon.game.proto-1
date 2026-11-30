import * as THREE from 'three'
import { MINE, type Section } from './layout'

const cache = new Map<string, THREE.MeshStandardMaterial>()
/** Fixed enamel plate, attached to the mine wall. Textures survive chunk unload; geometry does not. */
export function mineSign(s: Section, ox: number, oz: number) {
  const depth = Math.round((MINE.floor - s.y) / 25) * 25
  const title = s.kind === 'cave' ? 'КАРСТ · КАМЕРА РАЗВЕДКИ' : `УКЛОН · ОТМЕТКА −${depth} м`
  let material = cache.get(title)
  if (!material) {
    const canvas = document.createElement('canvas')
    canvas.width = 768
    canvas.height = 256
    const g = canvas.getContext('2d')!
    g.fillStyle = '#253128'
    g.fillRect(0, 0, 768, 256)
    g.strokeStyle = '#afb49e'
    g.lineWidth = 6
    g.strokeRect(8, 8, 752, 240)
    g.fillStyle = '#e6dfbd'
    g.font = 'bold 32px sans-serif'
    g.fillText(title, 28, 64)
    g.font = '26px sans-serif'
    g.fillText('СТАРЫЙ СВЕТ / ВЕНТИЛЯЦИЯ — ОТКЛ.', 28, 120)
    g.fillStyle = '#a0d6a2'
    g.font = '24px sans-serif'
    g.fillText('ВЫХОД — ПО ЗЕЛЁНЫМ СТРЕЛКАМ', 28, 192)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    material = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.75,
      metalness: 0.15,
    })
    cache.set(title, material)
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.6), material)
  mesh.name = 'subsurface:sign'
  mesh.position.set(s.x + s.nx * (s.half - 0.16) - ox, s.y + 1.6, s.z + s.nz * (s.half - 0.16) - oz)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-s.nx, 0, -s.nz))
  return mesh
}
