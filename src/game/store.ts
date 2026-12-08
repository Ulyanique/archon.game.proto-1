// Совместимая точка входа. Реализация разнесена по профильным модулям.
export { newCharacter } from './store/character'
export { BINDING_NAMES, DEFAULT_BINDINGS } from './store/settings'
export { G, useGame } from './store/state'
export {
  type DialogueState,
  type GameState,
  type HomeUi,
  type Note,
  type Quality,
  type QuestState,
  type Settings,
  type ShopState,
  type TabId,
} from './store/types'
