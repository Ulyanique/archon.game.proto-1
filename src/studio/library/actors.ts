import type * as THREE from 'three'
import type { ActorShape } from '../../engine/scene/types'
import { ENEMIES, ITEMS } from '../../game/data'
import { NPCS } from '../../game/story'
import { loadRuntimeModelPreview, runtimeModelPreviewInfo } from '../../../tools/level-editor-model-catalog'

export interface ActorEntry { actor: ActorShape; name: string; group: string }
const PROPS: [string, string][] = [['crate', 'Ящик'], ['barrel', 'Бочка']]

/** Всё, что движок умеет оживить сам: ИИ, диалоги, подбор, взрывы и содержимое контейнеров. */
export const ACTORS: readonly ActorEntry[] = [
  ...Object.values(ENEMIES).map((item) => ({ actor: { kind: 'enemy', id: item.id }, name: item.name, group: 'Противники' }) as ActorEntry),
  ...Object.values(NPCS).map((item) => ({ actor: { kind: 'npc', id: item.id }, name: item.name, group: 'Жители' }) as ActorEntry),
  ...PROPS.map(([id, name]) => ({ actor: { kind: 'prop', id }, name, group: 'Предметы' }) as ActorEntry),
  { actor: { kind: 'container', id: 'locker' }, name: 'Контейнер с припасами', group: 'Предметы' },
  ...Object.values(ITEMS).map((item) => ({ actor: { kind: 'pickup', id: item.id }, name: item.name, group: 'Подбор' }) as ActorEntry),
]
export function actorPreviewId({ kind, id }: ActorShape): string {
  if (kind === 'enemy') return `actor:${id}`
  if (kind === 'npc') return `npc:${id}`
  if (kind === 'prop') return id === 'barrel' ? 'prop:barrel:fuel' : 'prop:crate:rust'
  if (kind === 'container') return 'prop:locker'
  return `prop:pickup:${ITEMS[id]?.cat ?? 'component'}`
}
export async function loadActorModel(actor: ActorShape): Promise<THREE.Object3D> {
  const id = actorPreviewId(actor)
  if (!runtimeModelPreviewInfo.has(id)) throw new Error(`Нет модели «${id}»`)
  return (await loadRuntimeModelPreview(id)).root
}
