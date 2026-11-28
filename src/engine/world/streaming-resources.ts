import * as THREE from 'three'
import { CHUNK } from '../terrain'

export const RES = 32

export const STEP = CHUNK / RES

export const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3(1, 1, 1),
  _s2 = new THREE.Vector3()
