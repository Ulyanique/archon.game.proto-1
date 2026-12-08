import * as THREE from 'three'
import { X } from '../ctx'
import { RAPIER } from '../physics'

export const chunkObjs = new Map<string, { meshes: THREE.Object3D[]; cols: RAPIER.Collider[]; bodies: RAPIER.RigidBody[] }>()

export const objs = (k: string) => {
  let o = chunkObjs.get(k)
  if (!o) {
    o = { meshes: [], cols: [], bodies: [] }
    chunkObjs.set(k, o)
  }
  return o
}

export const addInteract = (key: string, it: any) => {
  X.interactables.push({ ...it, chunk: key })
}

export const _p = new THREE.Vector3()

export const terminals: { screen: THREE.Mesh; light: THREE.PointLight; key: string }[] = []
