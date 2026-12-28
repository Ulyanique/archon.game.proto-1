import * as THREE from 'three'
import { SUB } from './config'

/** Процедурная модель корпуса: цилиндр вдоль Z, рубка сверху. Визуал, без физики. */
export function submarineModel() {
  const group = new THREE.Group()
  group.name = 'submarine'
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x4a5560, roughness: 0.6, metalness: 0.2 })
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(SUB.radius, SUB.radius, SUB.length, 24), hullMat)
  hull.rotation.x = Math.PI / 2
  hull.castShadow = true
  group.add(hull)
  const tower = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 2.6), hullMat)
  tower.position.set(0, SUB.radius + 0.4, -0.5)
  tower.castShadow = true
  group.add(tower)
  return {
    group,
    dispose() {
      group.traverse((o) => {
        const m = o as THREE.Mesh
        if (m.geometry) m.geometry.dispose()
      })
      hullMat.dispose()
    },
  }
}
