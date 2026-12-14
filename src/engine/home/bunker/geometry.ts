import * as THREE from 'three'
import { BUNKER_FLOOR_Y } from '../../../game/home'
import { X } from '../../ctx'
import { boxGeo } from '../../materials'
import { label } from '../../assemblies/label'
import type { objs } from '../../interact/registry'
import { bunkerMaterial } from './palette'

export const BUNKER_FLOOR = BUNKER_FLOOR_Y
export const BUNKER_WALL_TOP = 3.12

type ChunkObjects = ReturnType<typeof objs>
export interface BunkerGeometry {
  shell: THREE.Group
  box: (name: string, material: string | THREE.Material, size: [number, number, number], at: [number, number, number], rotation?: [number, number, number]) => THREE.Mesh
  cylinder: (name: string, radius: number, length: number, at: [number, number, number], material?: string, rotation?: [number, number, number]) => THREE.Mesh
  collider: (x: number, y: number, z: number, sx: number, sy: number, sz: number) => void
  wallZ: (id: string, z: number, x0: number, x1: number, openings?: Array<{ at: number; width: number }>) => void
  wallX: (id: string, x: number, z0: number, z1: number, openings?: Array<{ at: number; width: number }>) => void
  floorZone: (id: string, material: string, x0: number, z0: number, x1: number, z1: number) => void
  floorJoints: (id: string, x0: number, z0: number, x1: number, z1: number, spacing?: number) => void
  roomPlaque: (id: string, x: number, z: number, accent: string, side: -1 | 1, text: string) => void
  grille: (id: string, x: number, z: number, width?: number) => void
}

export function createBunkerGeometry(shell: THREE.Group, objects: ChunkObjects): BunkerGeometry {
  const box: BunkerGeometry['box'] = (name, material, size, at, rotation = [0, 0, 0]) => {
    // Procedural surface textures tile at a world-like scale; custom sign materials retain their original UVs.
    const geometry = typeof material === 'string' ? boxGeo(...size, 4) : new THREE.BoxGeometry(...size)
    const mesh = new THREE.Mesh(geometry, typeof material === 'string' ? bunkerMaterial(material) : material)
    mesh.name = name
    mesh.geometry.userData.ownedAssemblyGeometry = true
    mesh.position.set(...at)
    mesh.rotation.set(...rotation)
    mesh.castShadow = true
    mesh.receiveShadow = true
    shell.add(mesh)
    return mesh
  }

  const cylinder: BunkerGeometry['cylinder'] = (name, radius, length, at, material = 'metal', rotation = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 16), bunkerMaterial(material))
    mesh.name = name
    mesh.geometry.userData.ownedAssemblyGeometry = true
    mesh.position.set(...at)
    mesh.rotation.set(...rotation)
    mesh.castShadow = true
    mesh.receiveShadow = true
    shell.add(mesh)
    return mesh
  }

  const collider: BunkerGeometry['collider'] = (x, y, z, sx, sy, sz) => {
    objects.cols.push(X.phys.staticBox(x, y, z, sx / 2, sy / 2, sz / 2, 0, { kind: 'static', surface: 'concrete' }))
  }

  const wallZ: BunkerGeometry['wallZ'] = (id, z, x0, x1, openings = []) => {
    let cursor = x0
    const addSegment = (from: number, to: number) => {
      if (to - from < 0.05) return
      const width = to - from
      box(`bunker:wall:${id}`, 'concrete2', [width, BUNKER_WALL_TOP, 0.2], [(from + to) / 2, BUNKER_FLOOR + BUNKER_WALL_TOP / 2, z])
      collider((from + to) / 2, BUNKER_FLOOR + BUNKER_WALL_TOP / 2, z, width, BUNKER_WALL_TOP, 0.2)
    }
    for (const opening of [...openings].sort((a, b) => a.at - b.at)) {
      const left = opening.at - opening.width / 2
      const right = opening.at + opening.width / 2
      addSegment(cursor, left)
      const lintelHeight = BUNKER_WALL_TOP - 2.25
      box(`bunker:lintel:${id}`, 'concrete2', [opening.width, lintelHeight, 0.2], [opening.at, BUNKER_FLOOR + 2.25 + lintelHeight / 2, z])
      collider(opening.at, BUNKER_FLOOR + 2.25 + lintelHeight / 2, z, opening.width, lintelHeight, 0.2)
      for (const side of [-1, 1]) box(`bunker:door-jamb:${id}`, 'metal', [0.055, 2.25, 0.26], [opening.at + side * (opening.width / 2 - 0.03), BUNKER_FLOOR + 1.125, z])
      cursor = right
    }
    addSegment(cursor, x1)
  }

  const wallX: BunkerGeometry['wallX'] = (id, x, z0, z1, openings = []) => {
    let cursor = z0
    const addSegment = (from: number, to: number) => {
      if (to - from < 0.05) return
      const depth = to - from
      box(`bunker:wall:${id}`, 'concrete2', [0.2, BUNKER_WALL_TOP, depth], [x, BUNKER_FLOOR + BUNKER_WALL_TOP / 2, (from + to) / 2])
      collider(x, BUNKER_FLOOR + BUNKER_WALL_TOP / 2, (from + to) / 2, 0.2, BUNKER_WALL_TOP, depth)
    }
    for (const opening of [...openings].sort((a, b) => a.at - b.at)) {
      const near = opening.at - opening.width / 2
      const far = opening.at + opening.width / 2
      addSegment(cursor, near)
      const lintelHeight = BUNKER_WALL_TOP - 2.25
      box(`bunker:lintel:${id}`, 'concrete2', [0.2, lintelHeight, opening.width], [x, BUNKER_FLOOR + 2.25 + lintelHeight / 2, opening.at])
      collider(x, BUNKER_FLOOR + 2.25 + lintelHeight / 2, opening.at, 0.2, lintelHeight, opening.width)
      for (const side of [-1, 1]) box(`bunker:door-jamb:${id}`, 'metal', [0.26, 2.25, 0.055], [x, BUNKER_FLOOR + 1.125, opening.at + side * (opening.width / 2 - 0.03)])
      cursor = far
    }
    addSegment(cursor, z1)
  }

  const floorZone: BunkerGeometry['floorZone'] = (id, material, x0, z0, x1, z1) => {
    box(`bunker:floor:${id}`, material, [x1 - x0, 0.018, z1 - z0], [(x0 + x1) / 2, BUNKER_FLOOR + 0.009, (z0 + z1) / 2])
  }

  const floorJoints: BunkerGeometry['floorJoints'] = (id, x0, z0, x1, z1, spacing = 1.2) => {
    const strips: Array<[number, number, number, number]> = []
    for (let x = x0 + spacing; x < x1; x += spacing) strips.push([x, (z0 + z1) / 2, 0.012, z1 - z0])
    for (let z = z0 + spacing; z < z1; z += spacing) strips.push([(x0 + x1) / 2, z, x1 - x0, 0.012])
    if (!strips.length) return
    const geometry = new THREE.BoxGeometry(1, 1, 1)
    geometry.userData.ownedAssemblyGeometry = true
    const mesh = new THREE.InstancedMesh(geometry, bunkerMaterial('dark'), strips.length)
    mesh.name = `bunker:floor-joints:${id}`
    mesh.castShadow = false
    mesh.receiveShadow = false
    const transform = new THREE.Object3D()
    strips.forEach(([x, z, sx, sz], index) => {
      transform.position.set(x, BUNKER_FLOOR + 0.0205, z)
      transform.scale.set(sx, 0.003, sz)
      transform.updateMatrix()
      mesh.setMatrixAt(index, transform.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    shell.add(mesh)
  }

  const roomPlaque: BunkerGeometry['roomPlaque'] = (id, x, z, accent, side, text) => {
    const faceZ = z + side * 0.14
    box(`bunker:sign:${id}:back`, label(text), [1.32, 0.38, 0.055], [x, BUNKER_FLOOR + 2.48, faceZ])
    box(`bunker:sign:${id}:stripe`, accent, [0.12, 0.27, 0.025], [x - 0.52, BUNKER_FLOOR + 2.48, faceZ + side * 0.04])
    for (let i = 0; i < 3; i++) box(`bunker:sign:${id}:mark`, i === 0 ? accent : 'metal', [0.42 - i * 0.07, 0.035, 0.022], [x + 0.18, BUNKER_FLOOR + 2.57 - i * 0.09, faceZ + side * 0.04])
  }

  const grille: BunkerGeometry['grille'] = (id, x, z, width = 0.8) => {
    box(`bunker:vent-grille:${id}`, 'dark', [width, 0.035, 0.44], [x, BUNKER_FLOOR + 3.015, z])
    for (let i = 0; i < 5; i++) box(`bunker:vent-slat:${id}`, 'metal', [0.025, 0.022, 0.38], [x - width * 0.38 + i * width * 0.19, BUNKER_FLOOR + 3.04, z])
  }

  return { shell, box, cylinder, collider, wallX, wallZ, floorZone, floorJoints, roomPlaque, grille }
}
