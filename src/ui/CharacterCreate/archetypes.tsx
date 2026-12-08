import { withArchetype } from '../../game/creation'
import { ARCHETYPES, SKILLS } from '../../game/rules'

import type { CharacterCreateViewState } from './useCharacterCreation'
export function Archetypes({ ctx }: { ctx: CharacterCreateViewState }) {
  const { ch, setCh } = ctx
  return (
    <>
      <div className="creator-choices">
        {ARCHETYPES.map((a) => (
          <button
            key={a.id}
            className="creator-choice"
            aria-pressed={ch.archetype === a.id}
            onClick={() => {
              if (ch.archetype !== a.id) setCh((c) => withArchetype(c, a.id))
            }}
          >
            <span className="creator-choice-title">
              {a.name}
              <span aria-hidden="true">{ch.archetype === a.id ? '✓' : '↗'}</span>
            </span>
            <span className="creator-choice-desc">{a.desc}</span>
            <span className="creator-tags">
              {a.tagged.length ? (
                a.tagged.map((id) => <span key={id}>{SKILLS.find((s) => s.id === id)!.name}</span>)
              ) : (
                <span>Свой набор навыков</span>
              )}
            </span>
          </button>
        ))}
      </div>
    </>
  )
}
