import * as THREE from 'three'

export const _tp = new THREE.Vector3()

export const shade = (c: string) => '#' + new THREE.Color(c).multiplyScalar(1.5).getHexString()
