import type { KitKind } from '../kit-contract'
import { DIALOGUES, LORE, NPCS, QUESTS, SHOPS, TERMINALS, type AuthoredDialogue, type Cond, type Eff, type TermDef } from '../../game/story'
import { BACKGROUNDS, FACTIONS, PERKS, SKILLS, SPECIAL_INFO } from '../../game/rules'
import { ITEMS } from '../../game/data'
import { isProceduralModelSourceId } from './model-source'
import { isValidWallOpenings } from './wall'
export { RUNTIME_MODEL_COMPONENTS, isRuntimeModelComponent } from './model-source'

export const PRIMITIVE_MODELS = ['box', 'cylinder', 'sphere'] as const
export type EditorModel = typeof PRIMITIVE_MODELS[number] | KitKind | 'barrel' | 'crate' | 'pointLight' | 'spotLight'
export type Vec3Tuple = [number, number, number]

export interface LevelNpcProfile {
  role?: string
  faction?: 'settlers' | 'cult' | 'machines' | 'raiders'
  color?: string
  skin?: string
  bio?: string
  robot?: boolean
}

export type LevelLogicNodeType = 'event.proximity' | 'condition.flag' | 'action.message' | 'action.heal' | 'action.setFlag' | 'action.questStage' | 'action.effects' | 'action.terminal'
export interface LevelLogicNode {
  id: string
  type: LevelLogicNodeType
  position: [number, number]
  flag?: string
  expected?: boolean
  text?: string
  target?: string
  stage?: string
  effects?: Eff[]
}
export interface LevelLogicLink { id: string; from: string; to: string; output?: 'exec' | 'true' | 'false' }
export interface LevelLogicGraph { version: 1; entry: string; nodes: LevelLogicNode[]; links: LevelLogicLink[] }

export interface LevelBehavior {
  kind: 'enemy' | 'npc' | 'pickup' | 'prop' | 'door' | 'container' | 'terminal' | 'device' | 'lift' | 'trigger'
  id: string
  text?: string
  target?: string
  flag?: string
  requiresFlag?: string
  effects?: Eff[]
  graph?: LevelLogicGraph
  stage?: string
  width?: number
  height?: number
  size?: number
  travel?: number
  radius?: number
  scale?: number
  defaultOpen?: boolean
  doorMode?: 'hinge' | 'slide' | 'up'
  doorVariant?: 'human' | 'apartment' | 'interior'
  swing?: -1 | 1
  locked?: boolean
  lockDifficulty?: number
  keyItem?: string
  loot?: [string, number][]
  hp?: number
  raid?: boolean
  alert?: boolean
  wander?: boolean
  hostile?: boolean
  generic?: boolean
  dialogueNode?: string
  dialogueText?: string
  dialogueGraph?: AuthoredDialogue
  npcProfile?: LevelNpcProfile
  npcLoot?: [string, number][]
  terminalDef?: TermDef
  amount?: number
  variant?: 'rust' | 'mil' | 'fuel' | 'rad'
  patrol?: [number, number][]
}

export type LevelWallOpeningKind = 'door' | 'window'
export interface LevelWallOpening { id: string; kind: LevelWallOpeningKind; offset: number; width: number; height: number; sill: number; door?: boolean; window?: boolean }
export interface LevelWall { version: 1; openings: LevelWallOpening[] }

export interface LevelObject {
  id: string
  name: string
  model: EditorModel
  position: Vec3Tuple
  rotation: Vec3Tuple
  scale: Vec3Tuple
  color?: string
  roughness?: number
  metalness?: number
  castShadow?: boolean
  receiveShadow?: boolean
  materialId?: string
  /** Inline reusable assembly snapshot so saved levels render without a filesystem lookup. */
  assembly?: { version: 1; name: string; parts: LevelObject[]; materials?: LevelMaterial[]; source?: { id: 'vehicle:buggy' | 'vehicle:boat'; revision?: number } }
  runtimeComponent?: string
  lightIntensity?: number
  lightDistance?: number
  lightAngle?: number
  lightPenumbra?: number
  collider?: boolean
  /** Parametric wall cutouts; opening measurements are normalized against the object's width/height. */
  wall?: LevelWall
  editorHidden?: boolean
  editorLocked?: boolean
  variant?: 'rust' | 'mil' | 'fuel' | 'rad'
  behavior?: LevelBehavior
}

export interface LevelQuest {
  id: string
  title: string
  cat: string
  desc: string
  stages: Record<string, string>
  outcomes?: Record<string, string>
  marker?: [number, number]
}

export interface LevelStartState {
  time?: number
  power?: number
  radiation?: number
}

export interface LevelEnvironment {
  fogColor?: string
  fogDensity?: number
  ambientColor?: string
  ambientIntensity?: number
  sunColor?: string
  sunIntensity?: number
  hemiColor?: string
  groundColor?: string
  hemiIntensity?: number
}

export interface LevelMaterial {
  id: string
  name: string
  color: string
  roughness: number
  metalness: number
}

export interface LevelAudio {
  musicEnabled?: boolean
  musicVolume?: number
  ambienceVolume?: number
}

export interface LevelDocument {
  version: 1
  name: string
  spawn: Vec3Tuple
  spawnYaw?: number
  objects: LevelObject[]
  quests?: LevelQuest[]
  startState?: LevelStartState
  environment?: LevelEnvironment
  audio?: LevelAudio
  materials?: LevelMaterial[]
}

const KIT_MODELS: readonly string[] = [
  'civicBench', 'drainChannel', 'pallet', 'roadsideRubble', 'workbench', 'partsBin', 'flue',
  'cableTray', 'sign-workshop', 'supplyStack', 'medicalCabinet', 'waitingCanopy', 'wallVent', 'utilityBox',
  'marketStall', 'streetLamp', 'downpipe', 'tree', 'poplar', 'bench', 'planter', 'sink', 'radiator',
  'medicalBed', 'bin', 'litter', 'bulkhead', 'window', 'sign-clinic', 'sign-admin', 'sign-market',
  'sign-bar', 'sign-gate', 'sign-residential',
]
const MODELS = new Set<string>([...PRIMITIVE_MODELS, ...KIT_MODELS, 'barrel', 'crate', 'pointLight', 'spotLight'])
export const MAX_LEVEL_LIGHTS = 32
const ENEMY_IDS = new Set(['raider', 'raider_heavy', 'sentry', 'walker', 'turret', 'sniper_cult', 'swarm', 'keeper', 'echo', 'hound'])
const NPC_IDS = new Set(['crowe', 'talia', 'oskar', 'mama', 'bollard', 'nul', 'max', 'op4', 'kira', 'nails', 'ivonne', 'tim', 'ruth', 'dash', 'marta', 'yan'])
const ITEM_IDS = new Set(Object.keys(ITEMS))
const TERMINAL_IDS = new Set(['admin', 'church', 'raider', 'gen', 'archive_door', 'archive_main', 'relay', 'mine_board', 'mine_record', 'residential_log', 'home_order'])
const INTERACTIVE_IDS: Record<'prop' | 'door' | 'container' | 'terminal' | 'device' | 'lift' | 'trigger', Set<string>> = {
  prop: new Set(['crate', 'barrel']),
  door: new Set(['hinged']),
  container: new Set(['supply']),
  terminal: TERMINAL_IDS,
  device: new Set(['generator', 'jobs', 'vending', 'medstation', 'intercom', 'breaker_ext', 'breaker_main', 'router']),
  lift: new Set(['cargo']),
  trigger: new Set(['message', 'terminal', 'heal', 'set_flag', 'quest_stage', 'effects']),
}
const finiteVec = (value: unknown): value is Vec3Tuple => Array.isArray(value) && value.length === 3 && value.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 10000)
const inRange = (value: unknown, min: number, max: number) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
const safeId = (value: unknown) => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,60}$/.test(value)
const safeFlag = (value: unknown) => typeof value === 'string' && /^[a-zA-Z0-9_:.-]{1,80}$/.test(value)
const integerInRange = (value: unknown, min: number, max: number) => Number.isInteger(value) && inRange(value, min, max)
const validSourceRevision = (value: unknown) => value === undefined || Number.isSafeInteger(value) && inRange(value, 0, 1_000_000)

type QuestStages = Record<string, { stages: Record<string, string> }>

function isAuthoredEffect(value: unknown, questCatalog: QuestStages = QUESTS): boolean {
  if (!value || typeof value !== 'object' || typeof (value as { t?: unknown }).t !== 'string') return false
  const effect = value as Record<string, unknown>
  switch (effect.t) {
    case 'flag': return safeFlag(effect.k) && (effect.v === undefined || ['boolean', 'string', 'number'].includes(typeof effect.v))
    case 'give': case 'take': return typeof effect.id === 'string' && !!ITEMS[effect.id] && (effect.n === undefined || integerInRange(effect.n, 1, 99))
    case 'money': return integerInRange(effect.n, -100000, 100000)
    case 'xp': return integerInRange(effect.n, 0, 100000)
    case 'rep': return typeof effect.f === 'string' && FACTIONS.some((faction) => faction.id === effect.f) && integerInRange(effect.n, -100, 100)
    case 'quest': {
      const quest = typeof effect.id === 'string' ? questCatalog[effect.id] : undefined
      return !!quest && typeof effect.stage === 'string' && Object.prototype.hasOwnProperty.call(quest.stages, effect.stage)
    }
    case 'done': return typeof effect.id === 'string' && !!questCatalog[effect.id] && typeof effect.outcome === 'string' && effect.outcome.length > 0 && effect.outcome.length <= 80
    case 'approval': return integerInRange(effect.n, -100, 100)
    case 'recruit': case 'dismiss': case 'heal': case 'secret': case 'peace': return true
    case 'shop': return typeof effect.id === 'string' && !!SHOPS[effect.id]
    case 'msg': return typeof effect.text === 'string' && effect.text.length > 0 && effect.text.length <= 2000
    case 'lore': return typeof effect.id === 'string' && !!LORE[effect.id]
    case 'hostile': return typeof effect.npc === 'string' && !!NPCS[effect.npc]
    case 'power': return inRange(effect.v, 0, 1)
    case 'econ': return typeof effect.res === 'string' && ['energy', 'food', 'water', 'metal', 'electronics', 'medical'].includes(effect.res) && integerInRange(effect.n, -100, 100)
    case 'terminal': return typeof effect.id === 'string' && (effect.id === '__gk_core' || !!TERMINALS[effect.id])
    default: return false
  }
}

function isAuthoredCondition(value: unknown, questCatalog: QuestStages): value is Cond {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const condition = value as Record<string, unknown>
  if (condition.flag !== undefined && !safeFlag(condition.flag)) return false
  if (condition.not !== undefined && !safeFlag(condition.not)) return false
  const skillCondition = condition.skill
  if (skillCondition !== undefined && (!Array.isArray(skillCondition) || skillCondition.length !== 2 || !SKILLS.some((skill) => skill.id === skillCondition[0]) || !integerInRange(skillCondition[1], 0, 100))) return false
  const specialCondition = condition.sp
  if (specialCondition !== undefined && (!Array.isArray(specialCondition) || specialCondition.length !== 2 || !SPECIAL_INFO.some((info) => info.key === specialCondition[0]) || !integerInRange(specialCondition[1], 1, 10))) return false
  if (condition.item !== undefined && (typeof condition.item !== 'string' || !ITEMS[condition.item])) return false
  if (condition.noItem !== undefined && (typeof condition.noItem !== 'string' || !ITEMS[condition.noItem])) return false
  if (condition.perk !== undefined && (typeof condition.perk !== 'string' || !PERKS.some((perk) => perk.id === condition.perk))) return false
  const repCondition = condition.rep
  if (repCondition !== undefined && (!Array.isArray(repCondition) || repCondition.length !== 2 || !FACTIONS.some((faction) => faction.id === repCondition[0]) || !integerInRange(repCondition[1], -100, 100))) return false
  if (condition.bg !== undefined && (typeof condition.bg !== 'string' || !BACKGROUNDS.some((background) => background.id === condition.bg))) return false
  if (condition.q !== undefined) {
    if (!Array.isArray(condition.q) || condition.q.length !== 2) return false
    const quest = typeof condition.q[0] === 'string' ? questCatalog[condition.q[0]] : undefined
    if (!quest || typeof condition.q[1] !== 'string' || (!Object.prototype.hasOwnProperty.call(quest.stages, condition.q[1]) && !['active', 'done', 'failed'].includes(condition.q[1]))) return false
  }
  if (condition.money !== undefined && !integerInRange(condition.money, 0, 100000)) return false
  if (condition.companion !== undefined && typeof condition.companion !== 'boolean') return false
  if (condition.noCompanion !== undefined && typeof condition.noCompanion !== 'boolean') return false
  return true
}

function isAuthoredTerminal(value: unknown, questCatalog: QuestStages): value is TermDef {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const terminal = value as Partial<TermDef>
  if (typeof terminal.title !== 'string' || terminal.title.length < 1 || terminal.title.length > 120 || typeof terminal.header !== 'string' || terminal.header.length > 240) return false
  if (terminal.medium !== undefined && terminal.medium !== 'paper') return false
  if (terminal.hack !== undefined && !integerInRange(terminal.hack, 1, 100)) return false
  if (!Array.isArray(terminal.entries) || terminal.entries.length < 1 || terminal.entries.length > 60) return false
  const entryIds = new Set<string>()
  for (const entry of terminal.entries) {
    if (!entry || typeof entry !== 'object' || !safeId(entry.id) || entryIds.has(entry.id) || typeof entry.title !== 'string' || entry.title.length < 1 || entry.title.length > 120 || typeof entry.body !== 'string' || entry.body.length > 4000) return false
    entryIds.add(entry.id)
    if (entry.need !== undefined && (!Array.isArray(entry.need) || entry.need.length !== 2 || !SKILLS.some((skill) => skill.id === entry.need![0]) || !integerInRange(entry.need[1], 0, 100))) return false
    if (entry.locked !== undefined && (typeof entry.locked !== 'string' || entry.locked.length > 500)) return false
    if (entry.eff !== undefined && (!Array.isArray(entry.eff) || entry.eff.length > 12 || !entry.eff.every((effect) => isAuthoredEffect(effect, questCatalog)))) return false
  }
  if (terminal.actions !== undefined) {
    if (!Array.isArray(terminal.actions) || terminal.actions.length > 30) return false
    for (const action of terminal.actions) {
      if (!action || typeof action !== 'object' || typeof action.label !== 'string' || action.label.length < 1 || action.label.length > 160 || !Array.isArray(action.eff) || action.eff.length > 12 || !action.eff.every((effect) => isAuthoredEffect(effect, questCatalog))) return false
      if (action.msg !== undefined && (typeof action.msg !== 'string' || action.msg.length > 500)) return false
      if (action.if !== undefined && !isAuthoredCondition(action.if, questCatalog)) return false
      if (action.check !== undefined && (!action.check || !SKILLS.some((skill) => skill.id === action.check!.skill) || !integerInRange(action.check.diff, 1, 100) || !safeId(action.check.id))) return false
    }
  }
  return true
}

function isAuthoredDialogue(value: unknown, questCatalog: QuestStages = QUESTS): value is AuthoredDialogue {
  if (!value || typeof value !== 'object') return false
  const graph = value as Partial<AuthoredDialogue>
  if (!graph.nodes || typeof graph.nodes !== 'object' || Array.isArray(graph.nodes)) return false
  const ids = Object.keys(graph.nodes)
  if (ids.length < 1 || ids.length > 100 || typeof graph.entry !== 'string' || !safeId(graph.entry) || !Object.prototype.hasOwnProperty.call(graph.nodes, graph.entry)) return false
  return ids.every((id) => {
    if (!safeId(id)) return false
    const node = graph.nodes![id]
    if (!node || typeof node !== 'object' || typeof node.text !== 'string' || node.text.length < 1 || node.text.length > 2000) return false
    if (node.speaker !== undefined && (typeof node.speaker !== 'string' || node.speaker.length > 80)) return false
    if (!Array.isArray(node.choices) || node.choices.length > 20) return false
    return node.choices.every((choice) => {
      if (!choice || typeof choice !== 'object' || typeof choice.text !== 'string' || choice.text.length < 1 || choice.text.length > 500) return false
      for (const target of [choice.next, choice.partial, choice.fail]) if (target !== undefined && (!safeId(target) || !Object.prototype.hasOwnProperty.call(graph.nodes, target))) return false
      if (choice.end !== undefined && typeof choice.end !== 'boolean') return false
      if ((choice.next === undefined) === (choice.end !== true)) return false
      if (choice.requiresFlag !== undefined && !safeId(choice.requiresFlag)) return false
      if (choice.setFlag !== undefined && !safeId(choice.setFlag)) return false
      if (choice.requiresItem !== undefined && !ITEMS[choice.requiresItem]) return false
      const skillRequirement = choice.requiresSkill
      if (skillRequirement !== undefined && (!skillRequirement || typeof skillRequirement !== 'object' || !SKILLS.some((skill) => skill.id === skillRequirement.skill) || !inRange(skillRequirement.level, 0, 100))) return false
      if (choice.requiresQuest !== undefined) {
        const questRequirement = choice.requiresQuest
        if (!questRequirement || typeof questRequirement !== 'object') return false
        const quest = questCatalog[questRequirement.id]
        if (!quest || typeof questRequirement.stage !== 'string' || !Object.prototype.hasOwnProperty.call(quest.stages, questRequirement.stage)) return false
      }
      if (choice.requiresMoney !== undefined && !inRange(choice.requiresMoney, 0, 100000)) return false
      const check = choice.check
      if (check !== undefined && (!check || typeof check !== 'object' || !SKILLS.some((skill) => skill.id === check.skill) || !inRange(check.difficulty, 1, 100) || !safeId(check.id))) return false
      for (const effects of [choice.effects, choice.partialEffects, choice.failEffects]) if (effects !== undefined && (!Array.isArray(effects) || effects.length > 12 || !effects.every((effect) => isAuthoredEffect(effect, questCatalog)))) return false
      return true
    })
  })
}

function isLevelLogicGraph(value: unknown, questCatalog: QuestStages): value is LevelLogicGraph {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const graph = value as Partial<LevelLogicGraph>
  if (graph.version !== 1 || typeof graph.entry !== 'string' || !safeId(graph.entry) || !Array.isArray(graph.nodes) || graph.nodes.length < 1 || graph.nodes.length > 32 || !Array.isArray(graph.links) || graph.links.length > 64) return false
  const nodes = new Map<string, LevelLogicNode>()
  let eventCount = 0
  for (const raw of graph.nodes) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false
    const node = raw as LevelLogicNode
    if (!safeId(node.id) || nodes.has(node.id) || !Array.isArray(node.position) || node.position.length !== 2 || node.position.some((value) => typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > 5000)) return false
    const fields = new Set(['id', 'type', 'position'])
    const allow = (...keys: string[]) => keys.forEach((key) => fields.add(key))
    switch (node.type) {
      case 'event.proximity': eventCount++; break
      case 'condition.flag':
        allow('flag', 'expected')
        if (!safeFlag(node.flag) || typeof node.expected !== 'boolean') return false
        break
      case 'action.message':
        allow('text')
        if (typeof node.text !== 'string' || node.text.length < 1 || node.text.length > 2000) return false
        break
      case 'action.heal': break
      case 'action.setFlag':
        allow('flag')
        if (!safeFlag(node.flag)) return false
        break
      case 'action.questStage': {
        allow('target', 'stage')
        const quest = typeof node.target === 'string' ? questCatalog[node.target] : undefined
        if (!quest || typeof node.stage !== 'string' || !Object.prototype.hasOwnProperty.call(quest.stages, node.stage)) return false
        break
      }
      case 'action.effects':
        allow('effects')
        if (!Array.isArray(node.effects) || node.effects.length < 1 || node.effects.length > 20 || !node.effects.every((effect) => isAuthoredEffect(effect, questCatalog))) return false
        break
      case 'action.terminal':
        allow('target')
        if (!TERMINAL_IDS.has(node.target ?? '')) return false
        break
      default: return false
    }
    if (Object.keys(node).some((key) => !fields.has(key))) return false
    nodes.set(node.id, node)
  }
  if (eventCount !== 1 || nodes.get(graph.entry)?.type !== 'event.proximity') return false
  const linkIds = new Set<string>()
  const outputs = new Set<string>()
  for (const raw of graph.links) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false
    const link = raw as LevelLogicLink
    if (Object.keys(link).some((key) => !['id', 'from', 'to', 'output'].includes(key))) return false
    if (!safeId(link.id) || linkIds.has(link.id) || typeof link.from !== 'string' || typeof link.to !== 'string' || link.from === link.to) return false
    const from = nodes.get(link.from), to = nodes.get(link.to)
    if (!from || !to || to.type === 'event.proximity') return false
    const output = link.output ?? 'exec'
    if (from.type === 'condition.flag' ? output !== 'true' && output !== 'false' : output !== 'exec') return false
    const key = `${link.from}:${output}`
    if (outputs.has(key)) return false
    outputs.add(key); linkIds.add(link.id)
  }
  return true
}

function isLevelQuest(value: unknown): value is LevelQuest {
  if (!value || typeof value !== 'object') return false
  const quest = value as Partial<LevelQuest>
  if (typeof quest.id !== 'string' || !safeId(quest.id) || !!QUESTS[quest.id] || typeof quest.title !== 'string' || quest.title.length < 1 || quest.title.length > 120 || typeof quest.cat !== 'string' || quest.cat.length < 1 || quest.cat.length > 80 || typeof quest.desc !== 'string' || quest.desc.length > 2000) return false
  if (!quest.stages || typeof quest.stages !== 'object' || Array.isArray(quest.stages)) return false
  const stageIds = Object.keys(quest.stages)
  if (stageIds.length < 1 || stageIds.length > 50 || !stageIds.every((id) => safeId(id) && typeof quest.stages![id] === 'string' && quest.stages![id].length <= 1000)) return false
  if (quest.outcomes !== undefined && (!quest.outcomes || typeof quest.outcomes !== 'object' || Array.isArray(quest.outcomes) || Object.keys(quest.outcomes).length > 50 || !Object.entries(quest.outcomes).every(([id, text]) => safeId(id) && typeof text === 'string' && text.length <= 1000))) return false
  if (quest.marker !== undefined && (!Array.isArray(quest.marker) || quest.marker.length !== 2 || quest.marker.some((coordinate) => typeof coordinate !== 'number' || !Number.isFinite(coordinate) || Math.abs(coordinate) > 10000))) return false
  return true
}

export function isLevelDocument(value: unknown, runtimeSourceId?: string): value is LevelDocument {
  if (!value || typeof value !== 'object') return false
  const doc = value as Partial<LevelDocument>
  if (doc.version !== 1 || typeof doc.name !== 'string' || doc.name.length > 80 || !finiteVec(doc.spawn) || !Array.isArray(doc.objects) || doc.objects.length > 5000) return false
  if (doc.spawnYaw !== undefined && !inRange(doc.spawnYaw, -360, 360)) return false
  if (doc.quests !== undefined && (!Array.isArray(doc.quests) || doc.quests.length > 50 || !doc.quests.every(isLevelQuest))) return false
  if (doc.objects.filter((object) => object?.model === 'pointLight' || object?.model === 'spotLight').length > MAX_LEVEL_LIGHTS) return false
  if (doc.startState !== undefined) {
    const startState = doc.startState as Partial<LevelStartState>
    if (!startState || typeof startState !== 'object' || Array.isArray(startState)) return false
    if (startState.time !== undefined && !inRange(startState.time, 0, 24)) return false
    if (startState.power !== undefined && !inRange(startState.power, 0, 1)) return false
    if (startState.radiation !== undefined && !inRange(startState.radiation, 0, 100)) return false
  }
  const levelQuestIds = new Set<string>()
  for (const quest of doc.quests ?? []) { if (levelQuestIds.has(quest.id)) return false; levelQuestIds.add(quest.id) }
  const questCatalog: QuestStages = { ...QUESTS }
  for (const quest of doc.quests ?? []) questCatalog[quest.id] = quest
  if (doc.environment !== undefined) {
    const environment = doc.environment as Partial<LevelEnvironment>
    if (!environment || typeof environment !== 'object' || Array.isArray(environment)) return false
    for (const color of [environment.fogColor, environment.ambientColor, environment.sunColor, environment.hemiColor, environment.groundColor]) if (color !== undefined && (typeof color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(color))) return false
    if (environment.fogDensity !== undefined && !inRange(environment.fogDensity, 0, 0.05)) return false
    if (environment.ambientIntensity !== undefined && !inRange(environment.ambientIntensity, 0, 10)) return false
    if (environment.sunIntensity !== undefined && !inRange(environment.sunIntensity, 0, 10)) return false
    if (environment.hemiIntensity !== undefined && !inRange(environment.hemiIntensity, 0, 10)) return false
  }
  if (doc.audio !== undefined) {
    const audio = doc.audio as Partial<LevelAudio>
    if (!audio || typeof audio !== 'object' || Array.isArray(audio)) return false
    if (audio.musicEnabled !== undefined && typeof audio.musicEnabled !== 'boolean') return false
    if (audio.musicVolume !== undefined && !inRange(audio.musicVolume, 0, 1)) return false
    if (audio.ambienceVolume !== undefined && !inRange(audio.ambienceVolume, 0, 1)) return false
  }
  if (doc.materials !== undefined && (!Array.isArray(doc.materials) || doc.materials.length > 256)) return false
  const materialIds = new Set<string>()
  for (const material of doc.materials ?? []) {
    if (!material || typeof material !== 'object' || !safeId(material.id) || materialIds.has(material.id)) return false
    if (typeof material.name !== 'string' || material.name.length < 1 || material.name.length > 100) return false
    if (typeof material.color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(material.color)) return false
    if (!inRange(material.roughness, 0, 1) || !inRange(material.metalness, 0, 1)) return false
    materialIds.add(material.id)
  }
  const ids = new Set<string>()
  return doc.objects.every((object) => {
    if (!object || typeof object !== 'object') return false
    const item = object as Partial<LevelObject>
    if (typeof item.id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(item.id) || ids.has(item.id)) return false
    ids.add(item.id)
    if (typeof item.name !== 'string' || item.name.length > 120 || typeof item.model !== 'string' || !MODELS.has(item.model)) return false
    if (item.runtimeComponent !== undefined && (!runtimeSourceId || !isProceduralModelSourceId(runtimeSourceId) || typeof item.runtimeComponent !== 'string' || !/^[a-zA-Z0-9:_-]{1,80}$/.test(item.runtimeComponent))) return false
    if (!finiteVec(item.position) || !finiteVec(item.rotation) || !finiteVec(item.scale)) return false
    if (item.scale.some((n) => n <= 0 || n > 100)) return false
    if (item.color !== undefined && (typeof item.color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(item.color))) return false
    if (item.materialId !== undefined && (typeof item.materialId !== 'string' || !materialIds.has(item.materialId) || item.model === 'pointLight' || item.model === 'spotLight' || item.behavior !== undefined)) return false
    if (item.collider !== undefined && typeof item.collider !== 'boolean') return false
    if (item.wall !== undefined && (!item.wall || typeof item.wall !== 'object' || item.wall.version !== 1 || item.model !== 'box' || item.assembly !== undefined || item.behavior !== undefined || !isValidWallOpenings(item.scale as Vec3Tuple, item.wall.openings))) return false
    if (item.editorHidden !== undefined && typeof item.editorHidden !== 'boolean') return false
    if (item.editorLocked !== undefined && typeof item.editorLocked !== 'boolean') return false
    if (item.roughness !== undefined && !inRange(item.roughness, 0, 1)) return false
    if (item.metalness !== undefined && !inRange(item.metalness, 0, 1)) return false
    if (item.castShadow !== undefined && typeof item.castShadow !== 'boolean') return false
    if (item.receiveShadow !== undefined && typeof item.receiveShadow !== 'boolean') return false
    if (item.assembly !== undefined) {
      const assembly = item.assembly
      if (!assembly || typeof assembly !== 'object' || assembly.version !== 1 || !/^[a-zA-Z0-9_-]{1,64}$/.test(assembly.name) || !Array.isArray(assembly.parts) || assembly.parts.length < 1 || assembly.parts.length > 512) return false
      if (assembly.source !== undefined && (!assembly.source || assembly.source.id !== 'vehicle:buggy' && assembly.source.id !== 'vehicle:boat' || !validSourceRevision(assembly.source.revision))) return false
      if (!assembly.parts.every((part) => part && typeof part === 'object' && part.assembly === undefined && part.wall === undefined)) return false
      const sourceComponents = assembly.parts.filter((part) => part.runtimeComponent !== undefined)
      if (assembly.source ? !sourceComponents.length || !sourceComponents.every((part) => typeof part.runtimeComponent === 'string' && /^[a-zA-Z0-9:_-]{1,80}$/.test(part.runtimeComponent)) : sourceComponents.length > 0) return false
      if (assembly.source && new Set(sourceComponents.map((part) => part.runtimeComponent)).size !== sourceComponents.length) return false
      if (!isLevelDocument({ version: 1, name: assembly.name, spawn: [0, 0, 0], objects: assembly.parts, ...(assembly.materials !== undefined ? { materials: assembly.materials } : {}) }, assembly.source?.id)) return false
      if (item.behavior !== undefined || item.materialId !== undefined || item.color !== undefined || item.roughness !== undefined || item.metalness !== undefined || item.wall !== undefined) return false
    }
    const isLight = item.model === 'pointLight' || item.model === 'spotLight'
    if (item.lightIntensity !== undefined && (!isLight || !inRange(item.lightIntensity, 0, 20))) return false
    if (item.lightDistance !== undefined && (!isLight || !inRange(item.lightDistance, 0, 100))) return false
    if (item.lightAngle !== undefined && (item.model !== 'spotLight' || !inRange(item.lightAngle, 5, 90))) return false
    if (item.lightPenumbra !== undefined && (item.model !== 'spotLight' || !inRange(item.lightPenumbra, 0, 1))) return false
    if (isLight && [item.collider, item.roughness, item.metalness, item.castShadow, item.receiveShadow].some((value) => value !== undefined)) return false
    if (item.behavior !== undefined && (item.collider !== undefined || item.roughness !== undefined || item.metalness !== undefined || item.castShadow !== undefined || item.receiveShadow !== undefined || item.lightIntensity !== undefined || item.lightDistance !== undefined || item.lightAngle !== undefined || item.lightPenumbra !== undefined)) return false
    if (item.variant !== undefined && (item.model === 'barrel' ? !['rust', 'fuel', 'rad'].includes(item.variant) : item.model === 'crate' ? !['rust', 'mil'].includes(item.variant) : true)) return false
    if (item.behavior !== undefined) {
      if (!item.behavior || typeof item.behavior !== 'object') return false
      const behavior = item.behavior as Partial<LevelBehavior>
      const kind = behavior.kind
      const allowed = kind === 'enemy' ? ENEMY_IDS : kind === 'npc' ? NPC_IDS : kind === 'pickup' ? ITEM_IDS : kind === 'prop' || kind === 'door' || kind === 'container' || kind === 'terminal' || kind === 'device' || kind === 'lift' || kind === 'trigger' ? INTERACTIVE_IDS[kind] : null
      if (!allowed?.has(behavior.id ?? '')) return false
      if (kind === 'trigger') {
        if (behavior.id === 'message' && behavior.text !== undefined && (typeof behavior.text !== 'string' || behavior.text.length > 240)) return false
        if (behavior.id === 'terminal' && !TERMINAL_IDS.has(behavior.target ?? '')) return false
        if (behavior.id === 'quest_stage') {
          const quest = behavior.target ? questCatalog[behavior.target] : undefined
          if (!quest || typeof behavior.stage !== 'string' || !Object.prototype.hasOwnProperty.call(quest.stages, behavior.stage)) return false
        } else if (behavior.stage !== undefined) return false
        if (behavior.id !== 'terminal' && behavior.id !== 'quest_stage' && behavior.target !== undefined) return false
        if (behavior.id !== 'message' && behavior.text !== undefined) return false
        if (behavior.id === 'set_flag' ? typeof behavior.flag !== 'string' || !/^[a-zA-Z0-9_-]{1,60}$/.test(behavior.flag) : behavior.flag !== undefined) return false
        if (behavior.requiresFlag !== undefined && (typeof behavior.requiresFlag !== 'string' || !/^[a-zA-Z0-9_-]{1,60}$/.test(behavior.requiresFlag))) return false
        if (behavior.id === 'effects' ? !Array.isArray(behavior.effects) || behavior.effects.length < 1 || behavior.effects.length > 20 || !behavior.effects.every((effect) => isAuthoredEffect(effect, questCatalog)) : behavior.effects !== undefined) return false
        if (behavior.graph !== undefined && !isLevelLogicGraph(behavior.graph, questCatalog)) return false
      } else if (behavior.text !== undefined || behavior.target !== undefined || behavior.flag !== undefined || behavior.requiresFlag !== undefined || behavior.effects !== undefined || behavior.graph !== undefined || behavior.stage !== undefined) return false
      if (kind === 'door') {
        if (behavior.width !== undefined && !inRange(behavior.width, 0.5, 8)) return false
        if (behavior.height !== undefined && !inRange(behavior.height, 0.5, 8)) return false
        if (behavior.defaultOpen !== undefined && typeof behavior.defaultOpen !== 'boolean') return false
        if (behavior.doorMode !== undefined && !['hinge', 'slide', 'up'].includes(behavior.doorMode)) return false
        if (behavior.doorVariant !== undefined && !['human', 'apartment', 'interior'].includes(behavior.doorVariant)) return false
        if (behavior.swing !== undefined && behavior.swing !== -1 && behavior.swing !== 1) return false
        if (behavior.locked !== undefined && typeof behavior.locked !== 'boolean') return false
        if (behavior.lockDifficulty !== undefined && (!inRange(behavior.lockDifficulty, 10, 100) || behavior.locked !== true)) return false
        if (behavior.keyItem !== undefined && (behavior.locked !== true || !ITEMS[behavior.keyItem] || ITEMS[behavior.keyItem].cat !== 'key')) return false
      } else if (behavior.width !== undefined || behavior.height !== undefined || behavior.defaultOpen !== undefined || behavior.doorMode !== undefined || behavior.doorVariant !== undefined || behavior.swing !== undefined || behavior.locked !== undefined || behavior.lockDifficulty !== undefined || behavior.keyItem !== undefined) return false
      if (kind === 'lift') {
        if (behavior.size !== undefined && !inRange(behavior.size, 1, 10)) return false
        if (behavior.travel !== undefined && !inRange(behavior.travel, 1, 30)) return false
      } else if (behavior.size !== undefined || behavior.travel !== undefined) return false
      if (kind === 'trigger') {
        if (behavior.radius !== undefined && !inRange(behavior.radius, 0.5, 30)) return false
      } else if (behavior.radius !== undefined) return false
      if (kind === 'prop') {
        if (behavior.id === 'barrel' ? behavior.variant !== undefined && !['rust', 'fuel', 'rad'].includes(behavior.variant) : behavior.variant !== undefined && !['rust', 'mil'].includes(behavior.variant)) return false
      } else if (behavior.variant !== undefined) return false
      if (kind === 'container' || kind === 'terminal' || kind === 'device' || kind === 'enemy' || kind === 'npc' || kind === 'prop') {
        if (behavior.scale !== undefined && !inRange(behavior.scale, 0.5, 2.5)) return false
      } else if (behavior.scale !== undefined) return false
      if (kind === 'container') {
        if (behavior.loot !== undefined && (!Array.isArray(behavior.loot) || behavior.loot.length > 12 || behavior.loot.some((entry) => !Array.isArray(entry) || entry.length !== 2 || typeof entry[0] !== 'string' || !ITEMS[entry[0]] || !Number.isInteger(entry[1]) || entry[1] < 1 || entry[1] > 99))) return false
      } else if (behavior.loot !== undefined) return false
      if (kind === 'enemy' || kind === 'npc') {
        if (behavior.hp !== undefined && (!Number.isInteger(behavior.hp) || !inRange(behavior.hp, 1, 5000))) return false
        if (kind === 'enemy' && [behavior.raid, behavior.alert, behavior.wander].some((value) => value !== undefined && typeof value !== 'boolean')) return false
        if (kind === 'npc' && [behavior.hostile, behavior.generic].some((value) => value !== undefined && typeof value !== 'boolean')) return false
        if (kind === 'enemy' && (behavior.hostile !== undefined || behavior.generic !== undefined)) return false
        if (kind === 'npc' && (behavior.raid !== undefined || behavior.alert !== undefined || behavior.wander !== undefined)) return false
        if (kind === 'npc' && behavior.dialogueNode !== undefined && !DIALOGUES[behavior.id ?? '']?.nodes[behavior.dialogueNode]) return false
        if (kind === 'npc' && behavior.dialogueText !== undefined && (typeof behavior.dialogueText !== 'string' || behavior.dialogueText.length < 1 || behavior.dialogueText.length > 2000 || behavior.dialogueNode !== undefined)) return false
        if (kind === 'npc' && behavior.dialogueGraph !== undefined && (!isAuthoredDialogue(behavior.dialogueGraph, questCatalog) || behavior.dialogueNode !== undefined || behavior.dialogueText !== undefined)) return false
        if (kind !== 'npc' && (behavior.dialogueNode !== undefined || behavior.dialogueText !== undefined || behavior.dialogueGraph !== undefined)) return false
        if (kind === 'npc' && behavior.npcProfile !== undefined) {
          const profile = behavior.npcProfile as Partial<LevelNpcProfile>
          if (!profile || typeof profile !== 'object' || Array.isArray(profile)) return false
          if (profile.role !== undefined && (typeof profile.role !== 'string' || profile.role.length < 1 || profile.role.length > 80)) return false
          if (profile.faction !== undefined && !['settlers', 'cult', 'machines', 'raiders'].includes(profile.faction)) return false
          if (profile.color !== undefined && (typeof profile.color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(profile.color))) return false
          if (profile.skin !== undefined && (typeof profile.skin !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(profile.skin))) return false
          if (profile.bio !== undefined && (typeof profile.bio !== 'string' || profile.bio.length > 1000)) return false
          if (profile.robot !== undefined && typeof profile.robot !== 'boolean') return false
        }
        if (kind === 'npc' && behavior.npcLoot !== undefined && (!Array.isArray(behavior.npcLoot) || behavior.npcLoot.length > 12 || behavior.npcLoot.some((entry) => !Array.isArray(entry) || entry.length !== 2 || typeof entry[0] !== 'string' || !ITEMS[entry[0]] || !Number.isInteger(entry[1]) || entry[1] < 1 || entry[1] > 99))) return false
        if (kind !== 'npc' && (behavior.npcProfile !== undefined || behavior.npcLoot !== undefined)) return false
        if (kind === 'enemy' && behavior.patrol !== undefined && (!Array.isArray(behavior.patrol) || behavior.patrol.length < 2 || behavior.patrol.length > 16 || behavior.patrol.some((point) => !Array.isArray(point) || point.length !== 2 || point.some((coordinate) => typeof coordinate !== 'number' || !Number.isFinite(coordinate) || Math.abs(coordinate) > 1000)))) return false
        if (kind !== 'enemy' && behavior.patrol !== undefined) return false
      } else if (behavior.hp !== undefined || behavior.raid !== undefined || behavior.alert !== undefined || behavior.wander !== undefined || behavior.hostile !== undefined || behavior.generic !== undefined || behavior.dialogueNode !== undefined || behavior.dialogueText !== undefined || behavior.dialogueGraph !== undefined || behavior.patrol !== undefined) return false
      if (kind === 'terminal' && behavior.terminalDef !== undefined && !isAuthoredTerminal(behavior.terminalDef, questCatalog)) return false
      if (kind !== 'terminal' && behavior.terminalDef !== undefined) return false
      if (kind === 'pickup') {
        if (behavior.amount !== undefined && (!Number.isInteger(behavior.amount) || !inRange(behavior.amount, 1, 99))) return false
      } else if (behavior.amount !== undefined) return false
    }
    return true
  })
}
