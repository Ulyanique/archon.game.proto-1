import * as THREE from 'three'
import { X } from '../ctx'
import type { AudioState } from '../audio'
import { landAt } from '../lands'
import { mineSectionAt } from '../subsurface/layout'
import { heightAt } from '../terrain/height'

const EVERY = 0.5, RAYS = 8, REACH = 26, WALL = 7
const eye = new THREE.Vector3(), side = new THREE.Vector3(), from = new THREE.Vector3(Infinity, 0, 0)
/** Перенос игрока, лифт или машина меняют место быстрее, чем идут полсекунды. */
const MOVED = 6
let nextAt = -1, wasIndoor = false, last: Pick<AudioState, 'land' | 'space'> = {}

/** Что вокруг игрока для звука. Окружение меняется медленно, поэтому спрашиваем его дважды в секунду. */
export function surroundings(indoor: boolean): Pick<AudioState, 'land' | 'space'> {
  const { pos } = X.player
  if (X.now < nextAt && nextAt - X.now <= EVERY && indoor === wasIndoor && from.distanceToSquared(pos) < MOVED * MOVED) return last
  nextAt = X.now + EVERY
  wasIndoor = indoor
  from.copy(pos)
  last = { land: landAt(pos.x, pos.z), space: spaceAt(pos.x, pos.y, pos.z, indoor) }
  return last
}

export function spaceAt(x: number, y: number, z: number, indoor: boolean): NonNullable<AudioState['space']> {
  if (mineSectionAt(x, y, z)) return 'tunnel'
  if (indoor) return roomy(x, y, z) ? 'hall' : 'room'
  let walls = 0
  for (let i = 0; i < RAYS; i++) {
    const turn = (i / RAYS) * Math.PI * 2
    if (heightAt(x + Math.cos(turn) * REACH, z + Math.sin(turn) * REACH) > y + WALL) walls++
  }
  return walls >= 3 ? 'canyon' : 'open'
}

/** Зал — помещение, где хотя бы в двух из четырёх сторон до стены дальше семи метров. */
function roomy(x: number, y: number, z: number) {
  let far = 0
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const hit = X.phys.raycast(eye.set(x, y, z), side.set(dx, 0, dz), 14, X.player.body, (c) => X.phys.owners.get(c.handle)?.kind === 'static')
    if (!hit || hit.dist > 7) far++
  }
  return far >= 2
}
