import * as THREE from 'three'
import { heightAt } from '../terrain'
import type { TitleBackdrop } from '../titlebg'
import { VIEW } from '../titlebg-resources'
export function TitleBackdropBuildBirds(this: TitleBackdrop): void {
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group()
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.34), new THREE.MeshBasicMaterial({ color: 0x221f1c }))
    const w2 = w.clone()
    w2.position.x = -0.75
    w.position.x = 0.75
    g.add(w, w2)
    g.position.set(VIEW.x - 60, heightAt(VIEW.x, VIEW.z) + 45 + i * 3, VIEW.z - 160)
    this.scene.add(g)
    this.runtime.birds.push({ g, ph: i * 0.9, r: 0.5 + i * 0.06 })
  }
}
