import { useRef, useState, type KeyboardEvent } from 'react'
import { engine } from '../../engine/engine'
import { canCreate, creationPoints, startingKit, withArchetype } from '../../game/creation'
import { ARCHETYPES, BACKGROUNDS, derived, type SkillId, type SpecialKey } from '../../game/rules'
import { newCharacter } from '../../game/store'
import { runWithLoadingTransition } from '../loading-transition'

export function useCharacterCreation() {
  const [ch, setCh] = useState(() => withArchetype({ ...newCharacter(), name: '' }, 'fighter'))
  const [step, setStep] = useState(0)
  const tabs = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const started = useRef(false)
  const arc = ARCHETYPES.find((a) => a.id === ch.archetype)!
  const bg = BACKGROUNDS.find((b) => b.id === ch.background)!
  const custom = ch.archetype === 'custom',
    free = creationPoints(ch),
    valid = canCreate(ch)
  const d = derived(ch),
    kit = startingKit(ch)
  const go = (n: number, focus = false) => {
    setStep(n)
    content.current?.scrollTo?.({ top: 0 })
    if (focus) tabs.current?.querySelectorAll<HTMLButtonElement>('button')[n]?.focus()
  }
  const tabKey = (e: KeyboardEvent) => {
    const next =
      e.key === 'ArrowRight' ? (step + 1) % 4 : e.key === 'ArrowLeft' ? (step + 3) % 4 : e.key === 'Home' ? 0 : e.key === 'End' ? 3 : -1
    if (next >= 0) {
      e.preventDefault()
      go(next, true)
    }
  }
  const adjust = (key: SpecialKey, delta: number) =>
    setCh((c) => {
      const n = c.special[key] + delta
      return c.archetype !== 'custom' || n < 1 || n > 10 || (delta > 0 && creationPoints(c) <= 0)
        ? c
        : { ...c, special: { ...c.special, [key]: n } }
    })
  const tag = (id: SkillId) =>
    setCh((c) =>
      c.archetype !== 'custom'
        ? c
        : { ...c, tagged: c.tagged.includes(id) ? c.tagged.filter((t) => t !== id) : c.tagged.length < 3 ? [...c.tagged, id] : c.tagged },
    )
  const start = () => {
    if (!valid || started.current) return
    started.current = true
    engine.newGame({ ...ch, name: ch.name.trim() || 'Безымянный' })
    engine.lock()
    // Мир уже создан; экран загрузки закрывает только сборку шейдеров.
    if (engine.warming) void runWithLoadingTransition('Подготовка мира', () => engine.warmed)
  }
  const status = !valid
    ? `Распределите очки: осталось ${free}`
    : custom && ch.tagged.length < 3
      ? `Можно выбрать ещё навыков: ${3 - ch.tagged.length}`
      : 'Досье готово. Можно отправляться.'
  return { ch, setCh, step, setStep, tabs, content, started, arc, bg, custom, free, valid, d, kit, go, tabKey, adjust, tag, start, status }
}
export type CharacterCreateViewState = ReturnType<typeof useCharacterCreation>
