import * as THREE from 'three'
import { mat } from '../materials'
import { heightAt } from '../terrain'
import type { TitleBackdrop } from '../titlebg'
import { mergeGeos } from '../titlebg-resources'
export function TitleBackdropBuildPylons(this: TitleBackdrop): void {
  const steel = mat('rust'),
    dark = mat('metal')
  const legs: THREE.BufferGeometry[] = []
  const add = (x: number, y: number, z: number, sx: number, sy: number, sz: number, arr: THREE.BufferGeometry[] = legs) => {
    const b = new THREE.BoxGeometry(sx, sy, sz)
    b.translate(x, y, z)
    arr.push(b)
  }
  const n = 9
  const x0 = 62,
    z0 = 6,
    x1 = 290,
    z1 = -6
  // точки крепления проводов для «провисающих» линий
  const tops: THREE.Vector3[] = []
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / (n - 1),
      z = z0 + ((z1 - z0) * i) / (n - 1)
    const y = heightAt(x, z)
    // четыре ноги, сходящиеся к вершине
    for (const [dx, dz] of [
      [-2.2, -2.2],
      [2.2, -2.2],
      [-2.2, 2.2],
      [2.2, 2.2],
    ]) {
      const h = 17
      const seg = 3
      for (let k = 0; k < seg; k++) {
        const t0 = k / seg,
          t1 = (k + 1) / seg
        const r0 = 1.9 * (1 - t0 * 0.85),
          r1 = 1.9 * (1 - t1 * 0.85)
        const ax = dx * (r0 / 1.9),
          az = dz * (r0 / 1.9)
        const bx = dx * (r1 / 1.9),
          bz = dz * (r1 / 1.9)
        const len = Math.hypot(bx - ax, h / seg, bz - az)
        const b = new THREE.BoxGeometry(0.16, len, 0.16)
        b.translate((ax + bx) / 2, (h * (t0 + t1)) / 2, (az + bz) / 2)
        legs.push(b)
        void len
      }
    }
    for (let k = 1; k <= 4; k++) add(0, k * 4.2, 0, 6, 0.18, 0.18)
    add(0, 4.2, 0, 0.25, 0.25, 5.4, legs)
    tops.push(new THREE.Vector3(x, y + 17, z))
    // сами опоры ставим в мировых координатах — сцену не сдвигаем
    const merged = mergeGeos(legs.splice(0))
    const mesh = new THREE.Mesh(merged, steel)
    mesh.castShadow = true
    mesh.position.set(x, y, z)
    this.scene.add(mesh)
    const armL = new THREE.Mesh(new THREE.BoxGeometry(9, 0.22, 0.22), dark)
    armL.position.set(x, y + 15.4, z)
    this.scene.add(armL)
  }
  // провода: провисающие кривые между вершинами
  const wireMat = new THREE.LineBasicMaterial({ color: 0x1b1a18, transparent: true, opacity: 0.75 })
  for (let i = 0; i < tops.length - 1; i++) {
    for (const off of [-3.4, 0, 3.4]) {
      const a = tops[i].clone(),
        b = tops[i + 1].clone()
      const pts: THREE.Vector3[] = []
      for (let k = 0; k <= 14; k++) {
        const t = k / 14
        const p = a.clone().lerp(b, t)
        p.y -= Math.sin(t * Math.PI) * 4.2
        p.x += off
        pts.push(p)
      }
      this.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat))
    }
  }
}
