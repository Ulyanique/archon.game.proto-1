import * as THREE from 'three'
import { heightAt } from '../terrain'
import type { TitleBackdrop } from '../titlebg'
import { VIEW } from '../titlebg-resources'
export function TitleBackdropBuildTerrain(this: TitleBackdrop): void {
  const size = 1400,
    seg = 150
  const geo = new THREE.PlaneGeometry(size, size, seg, seg)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const colors = new Float32Array(pos.count * 3)
  const cA = new THREE.Color('#5f5344'),
    cB = new THREE.Color('#7d6a4e'),
    cC = new THREE.Color('#4a4235')
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), 0, pos.getZ(i))
    const h = heightAt(v.x, v.z)
    pos.setY(i, h)
    // пыль, сухая трава и камень по высоте и склону
    const n = Math.sin(v.x * 0.07) * Math.cos(v.z * 0.05) * 0.5 + 0.5
    const c = cA
      .clone()
      .lerp(cB, n)
      .lerp(cC, Math.min(1, Math.max(0, (h - 6) / 22)))
    colors[i * 3] = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0, flatShading: true })
  const mesh = new THREE.Mesh(geo, m)
  mesh.position.set(VIEW.x, 0, VIEW.z)
  this.scene.add(mesh)
}
