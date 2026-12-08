import { GENDERS, LOOKS } from './constants'

import type { CharacterCreateViewState } from './useCharacterCreation'
export function Identity({ ctx }: { ctx: CharacterCreateViewState }) {
  const { ch, setCh } = ctx
  return (
    <>
      <div className="creator-identity">
        <label htmlFor="character-name">
          Как вас зовут?<span>До 20 символов. Пустое имя станет «Безымянный».</span>
        </label>
        <input
          id="character-name"
          value={ch.name}
          maxLength={20}
          autoComplete="off"
          placeholder="Безымянный"
          onChange={(e) => setCh((c) => ({ ...c, name: e.target.value }))}
        />
        <fieldset>
          <legend>Пол</legend>
          <div className="creator-genders">
            {(['m', 'f', 'x'] as const).map((g) => (
              <button key={g} className="btn" aria-pressed={ch.gender === g} onClick={() => setCh((c) => ({ ...c, gender: g }))}>
                {GENDERS[g]}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Оттенок кожи</legend>
          <div className="creator-swatches">
            {LOOKS.map((color, i) => (
              <button
                key={i}
                aria-label={`Оттенок ${i + 1}`}
                aria-pressed={ch.look === i}
                style={{ background: color }}
                onClick={() => setCh((c) => ({ ...c, look: i }))}
              >
                <span aria-hidden="true">{ch.look === i ? '✓' : ''}</span>
              </button>
            ))}
          </div>
        </fieldset>
      </div>
    </>
  )
}
