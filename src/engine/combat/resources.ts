import * as THREE from 'three'

export const matCache = new Map<number, THREE.MeshBasicMaterial>()

export const bm = (c: number) => {
  let m = matCache.get(c)
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: c, fog: false })
    matCache.set(c, m)
  }
  return m
}

export const tracerGeo = new THREE.BoxGeometry(0.03, 0.03, 1.2)

export const boltGeo = new THREE.SphereGeometry(0.13, 8, 6)

export const _v = new THREE.Vector3(),
  _w = new THREE.Vector3(),
  _d = new THREE.Vector3()
