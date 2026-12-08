import { BACKGROUNDS, SKILLS } from '../../game/rules'

import type { CharacterCreateViewState } from './useCharacterCreation'
export function Backgrounds({ ctx }: { ctx: CharacterCreateViewState }) {
  const { ch, setCh } = ctx
  return (
    <>
      <div className="creator-backgrounds">
        {BACKGROUNDS.map((b) => (
          <button
            key={b.id}
            className="creator-choice"
            aria-pressed={ch.background === b.id}
            onClick={() => setCh((c) => ({ ...c, background: b.id }))}
          >
            <span className="creator-choice-title">
              {b.name}
              <span aria-hidden="true">{ch.background === b.id ? '✓' : '↗'}</span>
            </span>
            <span className="creator-choice-desc">{b.desc}</span>
            <span className="creator-tags">
              {Object.entries(b.bonus).map(([id, value]) => (
                <span key={id}>
                  {SKILLS.find((s) => s.id === id)!.name} +{value}
                </span>
              ))}
            </span>
          </button>
        ))}
      </div>
    </>
  )
}
