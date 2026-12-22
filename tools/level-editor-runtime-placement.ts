import { ENEMIES, ITEMS } from '../src/game/data'
import { NPCS } from '../src/game/story'
import type { EditorModel, LevelBehavior } from '../src/engine/level-editor/document'
import { INTERACTIVE_OPTIONS } from './level-editor-catalogs'

export interface RuntimeAssetPlacement {
  model: EditorModel
  behavior: LevelBehavior
}

/** Map runtime preview catalogue entries to editable, serializable level actors. */
export function runtimeAssetPlacement(asset: string): RuntimeAssetPlacement | null {
  if (asset.startsWith('actor:')) {
    const id = asset.slice('actor:'.length)
    return ENEMIES[id] ? { model: 'sphere', behavior: { kind: 'enemy', id, scale: ENEMIES[id]!.scale ?? 1 } } : null
  }
  if (asset.startsWith('npc:')) {
    const id = asset.slice('npc:'.length)
    return NPCS[id] ? { model: 'cylinder', behavior: { kind: 'npc', id, scale: NPCS[id]!.scale ?? 1 } } : null
  }
  if (asset.startsWith('weapon:')) {
    const id = asset.slice('weapon:'.length)
    return ITEMS[id]?.cat === 'weapon' ? { model: 'box', behavior: { kind: 'pickup', id, amount: 1 } } : null
  }
  if (asset.startsWith('device:')) {
    const id = asset.slice('device:'.length)
    return INTERACTIVE_OPTIONS.device.some(([candidate]) => candidate === id) ? { model: 'box', behavior: { kind: 'device', id, scale: 1 } } : null
  }
  if (!asset.startsWith('prop:')) return null
  const prop = asset.slice('prop:'.length)
  if (prop.startsWith('barrel:')) {
    const variant = prop.slice('barrel:'.length)
    if (variant !== 'fuel' && variant !== 'rad') return null
    return { model: 'cylinder', behavior: { kind: 'prop', id: 'barrel', variant, scale: 1 } }
  }
  if (prop.startsWith('crate:')) {
    const variant = prop.slice('crate:'.length)
    if (variant !== 'rust' && variant !== 'mil') return null
    return { model: 'box', behavior: { kind: 'prop', id: 'crate', variant, scale: 1 } }
  }
  if (prop.startsWith('pickup:')) {
    const category = prop.slice('pickup:'.length)
    const id = Object.entries(ITEMS).find(([, item]) => item.cat === category)?.[0]
    return id ? { model: 'box', behavior: { kind: 'pickup', id, amount: 1 } } : null
  }
  if (prop === 'door') return { model: 'box', behavior: { kind: 'door', id: 'hinged', width: 1.2, height: 2.2, doorMode: 'hinge', doorVariant: 'human', defaultOpen: false } }
  if (prop === 'locker') return { model: 'box', behavior: { kind: 'container', id: 'supply', scale: 1, loot: [['f_ration', 1]] } }
  if (prop === 'terminal') return { model: 'box', behavior: { kind: 'terminal', id: 'admin', scale: 1 } }
  if (prop === 'lift-gate') return { model: 'box', behavior: { kind: 'door', id: 'hinged', width: 3, height: 3, doorMode: 'up', doorVariant: 'interior', defaultOpen: false } }
  return null
}
