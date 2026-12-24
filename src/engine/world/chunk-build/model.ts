import * as THREE from 'three'
import { landmarkModel, type LandmarkKind } from '../../landmarks/catalog'
import type { StaticBuildContext } from './context'

const _m = new THREE.Matrix4()
/** Ориентир: общая модель копируется на своё место и сливается с чанком по материалам. */
export function buildModel({ s, lx, lz, push }: StaticBuildContext) {
  _m.makeRotationY(s.ry).setPosition(lx, s.y, lz)
  for (const { mat, geometry } of landmarkModel(s.kind as LandmarkKind, s.variant).parts) push(mat, geometry.clone().applyMatrix4(_m))
}
