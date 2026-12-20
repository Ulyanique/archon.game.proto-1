import { SKILLS, SPECIAL_INFO, skillValue } from '../../game/rules'

import type { CharacterCreateViewState } from './useCharacterCreation'
export function Attributes({ ctx }: { ctx: CharacterCreateViewState }) {
  const { custom, free, arc, ch, adjust, tag } = ctx
  return (
    <>
      <>
        <div className="creator-points" role="status">
          {custom ? `Свободных очков: ${free}` : `Архетип: ${arc.name}`}
          <span>{custom ? 'Всего: 40' : 'Готовый набор'}</span>
        </div>
        <div className="creator-special">
          {SPECIAL_INFO.map((s) => (
            <div className="creator-stat" key={s.key}>
              <div>
                <label htmlFor={`create-${s.key}`}>
                  {s.short} · {s.name}
                </label>
                <p>{s.desc}</p>
              </div>
              <div className="creator-counter">
                {custom && (
                  <button
                    className="btn"
                    aria-label={`Уменьшить: ${s.name}`}
                    disabled={ch.special[s.key] <= 1}
                    onClick={() => adjust(s.key, -1)}
                  >
                    −
                  </button>
                )}
                <output id={`create-${s.key}`} aria-label={s.name}>
                  {ch.special[s.key]}
                </output>
                {custom && (
                  <button
                    className="btn"
                    aria-label={`Увеличить: ${s.name}`}
                    disabled={ch.special[s.key] >= 10 || free <= 0}
                    onClick={() => adjust(s.key, 1)}
                  >
                    +
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="creator-skill-heading">
          <h4>
            Ключевые навыки <span>{ch.tagged.length}/3</span>
          </h4>
          <p>+15 к выбранным навыкам. Бонус предыстории уже учтён в значениях.</p>
        </div>
        <div className="creator-skills">
          {SKILLS.map((s) => (
            <button
              key={s.id}
              className="creator-skill"
              aria-pressed={ch.tagged.includes(s.id)}
              disabled={!custom || (!ch.tagged.includes(s.id) && ch.tagged.length >= 3)}
              onClick={() => tag(s.id)}
              title={s.desc}
            >
              <span>{s.name}</span>
              <b>{skillValue(ch, s.id)}</b>
            </button>
          ))}
        </div>
      </>
    </>
  )
}
