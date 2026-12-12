import * as THREE from 'three'
import { X } from '../ctx'
import { objs } from '../interact/registry'
import { placeGroundFloorContent } from './residential-placement/ground-floor'
import { placeSecondFloorContent } from './residential-placement/second-floor'
import { placePlayerApartmentContent } from './residential-placement/player-apartment'

/** Добавляет индивидуальное убранство 1–3 этажей, домовые записи и жильцов Корпуса 2. */
export function spawnResidentialContent(key: string) {
  const O = objs(key)
  const addObj = (obj: THREE.Object3D, x: number, y: number, z: number, ry = 0, name = '') => {
    obj.position.set(x, y, z)
    obj.rotation.y = ry
    if (name) obj.name = name
    X.scene.add(obj)
    O.meshes.push(obj)
    return obj
  }
  const context = { key, O, addObj }
  placeGroundFloorContent(context)
  placeSecondFloorContent(context)
  placePlayerApartmentContent(context)
}
