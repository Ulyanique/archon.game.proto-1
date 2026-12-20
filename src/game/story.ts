// Совместимая точка входа. Реализация разнесена по профильным модулям.
export { DIALOGUES } from './story/dialogues'
export { INTRO } from './story/intro'
export { ARCH, RAID, RELAY } from './story/locations'
export { LORE } from './story/lore'
export { NPCS } from './story/npcs'
export { PROC_LOGS } from './story/proc-logs'
export { QUESTS } from './story/quests'
export { SHOPS } from './story/shops'
export { TERMINALS } from './story/terminals'
export {
  type AuthoredDialogue,
  type AuthoredDialogueChoice,
  type AuthoredDialogueNode,
  type Choice,
  type Cond,
  type DNode,
  type Dialogue,
  type Eff,
  type NpcDef,
  type QuestDef,
  type TermAction,
  type TermDef,
  type TermEntry,
} from './story/types'
