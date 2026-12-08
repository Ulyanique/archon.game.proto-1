import * as THREE from 'three'
export const smooth = (a: number, b: number, v: number) => THREE.MathUtils.smoothstep(v, a, b)
