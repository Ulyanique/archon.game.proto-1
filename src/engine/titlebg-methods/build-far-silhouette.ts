import * as THREE from 'three'
import { heightAt } from '../terrain'
import type { TitleBackdrop } from '../titlebg'
import { VIEW } from '../titlebg-resources'
export function TitleBackdropBuildFarSilhouette(this: TitleBackdrop): void {
  const sil = new THREE.MeshBasicMaterial({ color: 0x514b40, fog: false })
  const lit = new THREE.MeshBasicMaterial({ color: 0xc5a478, fog: false })
  // Декорация титула, не игровой маркер: силуэт должен быть в кадре,
  // а не за его правым краем, как при буквальном направлении на ARCH.
  const dist = 850,
    bearing = -VIEW.yaw + 0.32
  const cx = VIEW.x + Math.sin(bearing) * dist,
    cz = VIEW.z - Math.cos(bearing) * dist
  const gy = heightAt(cx, cz)
  // главный шпиль
  const spire = new THREE.Group()
  let y = 0,
    w = 26
  for (let i = 0; i < 8; i++) {
    const h = 46 + (i % 3) * 16
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), sil)
    box.position.set(0, y + h / 2, 0)
    spire.add(box)
    y += h
    w *= 0.8
  }
  spire.name = 'title-spire'
  spire.scale.setScalar(0.56)
  spire.position.set(cx, gy, cz)
  this.scene.add(spire)
  // огни на гранях
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2,
      r = 10 + (i % 4) * 3
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.2, 1.6), lit)
    m.position.set(cx + Math.cos(a) * r, gy + (30 + (i % 9) * 22) * 0.56, cz + Math.sin(a) * r)
    this.scene.add(m)
  }
  // соседние обломки: второй и третий силуэты
  for (const [ox, oz, sc] of [
    [-260, 120, 0.6],
    [210, 210, 0.45],
  ]) {
    const g2 = new THREE.Group()
    let yy = 0,
      ww = 18 * sc
    for (let i = 0; i < 5; i++) {
      const h = 24 + (i % 2) * 20
      const b = new THREE.Mesh(new THREE.BoxGeometry(ww, h, ww), sil)
      b.position.set(0, yy + h / 2, 0)
      g2.add(b)
      yy += h
      ww *= 0.82
    }
    g2.position.set(cx + ox, heightAt(cx + ox, cz + oz), cz + oz)
    this.scene.add(g2)
  }
}
