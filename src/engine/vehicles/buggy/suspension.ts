import * as THREE from 'three'
import { geo } from '../../assemblies/resources'
import { WHEELS } from './config'

/** Inboard wishbone hinges and damper pickup; all coordinates are chassis-local m.
 * Rod ends belong in the rim cavity, not on the outer tread. */
export function suspensionPoints(i: number, length: number, angle: number) {
  const [x, , z] = WHEELS[i],
    s = Math.sign(x)
  const jointX = x - s * 0.195 * Math.cos(angle),
    jointZ = z + s * 0.195 * Math.sin(angle)
  const lower = new THREE.Vector3(jointX, -length - 0.055, jointZ)
  const upper = new THREE.Vector3(jointX, -length + 0.065, jointZ)
  const lowerRoot = new THREE.Vector3(s * 0.27, -0.11, z)
  const upperRoot = new THREE.Vector3(s * 0.29, 0.12, z)
  return {
    lower,
    upper,
    lowerRoot,
    upperRoot,
    shockTop: new THREE.Vector3(s * 0.45, 0.33, z),
    shockBottom: lowerRoot.clone().lerp(lower, 0.34),
  }
}
const rod = () => geo('buggy:dynamic-arm-cylinder:v1', () => new THREE.CylinderGeometry(1, 1, 1, 8).toNonIndexed())
export function wishboneGeometry() {
  const g = new THREE.BufferGeometry(),
    base = rod()
  for (const key of ['position', 'normal', 'uv']) {
    const attr = base.attributes[key]
    const values = new Float32Array(attr.array.length * 3)
    if (key === 'uv') for (let part = 0; part < 3; part++) values.set(attr.array, part * attr.array.length)
    const buffer = new THREE.BufferAttribute(values, attr.itemSize)
    if (key !== 'uv') buffer.setUsage(THREE.DynamicDrawUsage)
    g.setAttribute(key, buffer)
  }
  return g
}
const direction = new THREE.Vector3(),
  midpoint = new THREE.Vector3(),
  rotation = new THREE.Quaternion(),
  matrix = new THREE.Matrix4(),
  normalMatrix = new THREE.Matrix3(),
  v = new THREE.Vector3()
const up = new THREE.Vector3(0, 1, 0)
export function setWishbone(mesh: THREE.Mesh, root: THREE.Vector3, joint: THREE.Vector3, spread: number, radius: number) {
  const ends = [root.clone().add(new THREE.Vector3(0, 0, -spread)), root.clone().add(new THREE.Vector3(0, 0, spread)), joint]
  setRods(mesh, [
    [ends[0], joint, radius],
    [ends[1], joint, radius],
    [ends[0], ends[1], radius],
  ])
}
export function setRods(mesh: THREE.Mesh, rods: [THREE.Vector3, THREE.Vector3, number][]) {
  for (const [piece, [a, b, radius]] of rods.entries()) {
    direction.subVectors(b, a)
    rotation.setFromUnitVectors(up, direction.clone().normalize())
    midpoint.copy(a).add(b).multiplyScalar(0.5)
    matrix.compose(midpoint, rotation, new THREE.Vector3(radius, direction.length(), radius))
    normalMatrix.getNormalMatrix(matrix)
    for (const key of ['position', 'normal']) {
      const src = rod().attributes[key],
        dst = mesh.geometry.attributes[key],
        offset = piece * src.count
      for (let i = 0; i < src.count; i++) {
        v.fromBufferAttribute(src, i)
        if (key === 'position') v.applyMatrix4(matrix)
        else v.applyNormalMatrix(normalMatrix)
        dst.setXYZ(offset + i, v.x, v.y, v.z)
      }
      dst.needsUpdate = true
    }
  }
  mesh.geometry.computeBoundingSphere()
}
