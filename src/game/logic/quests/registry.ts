import { useGame } from '../../store'
import { QUESTS, type QuestDef } from '../../story'

/** Temporarily registers level-authored quests for an isolated editor playtest. */
export function registerQuestDefinitions(definitions: Record<string, QuestDef>): () => void {
  const ids = Object.keys(definitions)
  for (const id of ids) {
    if (QUESTS[id]) throw new Error(`Quest id already exists: ${id}`)
    const quest = definitions[id]
    if (!quest || !quest.title || !quest.stages || Object.keys(quest.stages).length === 0) throw new Error(`Invalid quest definition: ${id}`)
  }
  for (const id of ids) QUESTS[id] = definitions[id]
  return () => {
    for (const id of ids) delete QUESTS[id]
    const quests = { ...useGame.getState().quests }
    for (const id of ids) delete quests[id]
    useGame.setState({ quests })
  }
}
