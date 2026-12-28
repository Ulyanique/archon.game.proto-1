import * as THREE from 'three'
import type { SceneLamp } from './light-pool'
import type { ObjectView, SceneView } from './view'

const DOWN = new THREE.Vector3(0, -1, 0)
export function placeLamp(lamp: SceneLamp, view: ObjectView) {
  view.root.getWorldPosition(lamp.position)
  lamp.direction.copy(DOWN).transformDirection(view.root.matrixWorld)
}
/** Лампы сцены как данные: реальные источники света выдаёт общий пул. */
export function collectLamps(view: SceneView, steady = false): SceneLamp[] {
  const lamps: SceneLamp[] = []
  for (const item of view.objects.values()) {
    if (!item.light) continue
    item.light.visible = false
    const shape = steady ? { ...item.source.light!, flicker: 0 } : item.source.light!
    const lamp: SceneLamp = { id: item.source.id, shape, color: new THREE.Color(shape.color), level: shape.intensity, enabled: !item.source.hidden, position: new THREE.Vector3(), direction: new THREE.Vector3(), phase: lamps.length * 2.4 }
    placeLamp(lamp, item)
    lamps.push(lamp)
  }
  return lamps
}
