import { ITEMS } from '../../game/data'

import type { CharacterCreateViewState } from './useCharacterCreation'
export function Summary({ ctx }: { ctx: CharacterCreateViewState }) {
  const { ch, arc, bg, d, kit } = ctx
  return (
    <>
      <aside className="creator-summary" aria-label="Предпросмотр персонажа">
        <div className="creator-kicker">ВАШЕ ДОСЬЕ</div>
        <h3>{ch.name.trim() || 'Безымянный'}</h3>
        <p>
          {arc.name}
          <br />
          {bg.name}
        </p>
        <dl className="creator-derived">
          <div>
            <dt>Здоровье</dt>
            <dd>{d.hpMax}</dd>
          </div>
          <div>
            <dt>Выносливость</dt>
            <dd>{d.staminaMax}</dd>
          </div>
          <div>
            <dt>Очки действий</dt>
            <dd>{d.apMax}</dd>
          </div>
          <div>
            <dt>Переносимый вес</dt>
            <dd>{d.carry} кг</dd>
          </div>
          <div>
            <dt>Навыки / уровень</dt>
            <dd>+{d.skillPointsPerLevel}</dd>
          </div>
        </dl>
        <p className="creator-perk">{bg.perkHint}</p>
        <details className="creator-kit">
          <summary>
            Стартовое снаряжение <span>{kit.money} кр.</span>
          </summary>
          <ul>
            {Object.entries(kit.inventory).map(([id, n]) => (
              <li key={id}>
                <span>{ITEMS[id].name}</span>
                <b>×{n}</b>
              </li>
            ))}
          </ul>
          <p>В руках — {ITEMS[kit.equipped.weapon].name}. Боеприпасы в списке — запас вне магазина.</p>
        </details>
      </aside>
    </>
  )
}
