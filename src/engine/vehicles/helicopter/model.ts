import * as THREE from 'three'
import { HELI } from './config'

/**
 * Процедурная модель: фюзеляж, хвостовая балка, рама с полозьями, несущий и хвостовой винты.
 * Визуал, без физики: винты крутятся с частотой, зависящей от коллектива.
 */
export function helicopterModel() {
  const group = new THREE.Group()
  group.name = 'helicopter'
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3f4a3a, roughness: 0.55, metalness: 0.25 })
  const glass = new THREE.MeshStandardMaterial({ color: 0x1d2a33, roughness: 0.15, metalness: 0.4 })
  const metal = new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: 0.5, metalness: 0.6 })

  const cabin = new THREE.Mesh(new THREE.SphereGeometry(1.3, 20, 14), bodyMat)
  cabin.scale.set(1, 0.9, 1.5)
  cabin.castShadow = true
  group.add(cabin)
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), glass)
  canopy.scale.set(0.95, 0.7, 1.1)
  canopy.position.set(0, 0.25, 0.9)
  group.add(canopy)
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 5.2, 12), bodyMat)
  boom.rotation.x = Math.PI / 2
  boom.position.set(0, 0.3, -4.6)
  boom.castShadow = true
  group.add(boom)
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.3, 0.9), bodyMat)
  fin.position.set(0, 1.0, -7.1)
  group.add(fin)

  // Полозья: две балки вдоль Z и четыре стойки.
  for (const sx of [-0.7, 0.7]) {
    const skid = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 4.2), metal)
    skid.position.set(sx, -1.25, 0)
    group.add(skid)
    for (const sz of [-1.0, 1.0]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.08), metal)
      strut.position.set(sx, -0.9, sz)
      group.add(strut)
    }
  }

  // Несущий винт: лопасти вращаются вокруг вертикальной оси, сама группа винта — отдельно.
  const rotor = new THREE.Group()
  rotor.position.set(0, HELI.hubHeight + 0.35, 0)
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.7 })
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(HELI.rotorRadius * 2, 0.04, 0.32), bladeMat)
    blade.rotation.y = (i * Math.PI) / 2
    rotor.add(blade)
  }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 8), metal)
  mast.position.y = -0.25
  rotor.add(mast)
  group.add(rotor)

  // Хвостовой винт справа на балке.
  const tail = new THREE.Group()
  tail.position.set(0.3, 0.9, -7.2)
  const tailMat = bladeMat
  for (let i = 0; i < 2; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.1, 0.22), tailMat)
    b.rotation.x = (i * Math.PI) / 2
    tail.add(b)
  }
  group.add(tail)

  return {
    group,
    /** Крутит винты: скорость зависит от коллектива (0 — стоят). */
    spin(collective: number, dt: number) {
      rotor.rotation.y += dt * (2 + collective * 40)
      tail.rotation.x += dt * (6 + collective * 40)
    },
    dispose() {
      group.traverse((o) => {
        const m = o as THREE.Mesh
        if (m.geometry) m.geometry.dispose()
      })
      bodyMat.dispose()
      glass.dispose()
      metal.dispose()
      bladeMat.dispose()
    },
  }
}
