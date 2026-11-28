import * as THREE from 'three'
import { crateMesh } from '../models'

export const _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _c = new THREE.Vector3()

export let routineCargoTemplate: THREE.Object3D | undefined

export const routineCargo = () => (routineCargoTemplate ??= crateMesh()).clone(true)

export const ROUTINE_BOARD = new THREE.BoxGeometry(0.25, 0.025, 0.32),
  ROUTINE_PAPER = new THREE.BoxGeometry(0.22, 0.004, 0.28)
