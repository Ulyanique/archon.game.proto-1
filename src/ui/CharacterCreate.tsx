import { Archetypes } from './CharacterCreate/archetypes'
import { Attributes } from './CharacterCreate/attributes'
import { Backgrounds } from './CharacterCreate/backgrounds'
import { STEPS } from './CharacterCreate/constants'
import { Identity } from './CharacterCreate/identity'
import { Summary } from './CharacterCreate/summary'
import { useCharacterCreation } from './CharacterCreate/useCharacterCreation'
export function CharacterCreate({ onBack }: { onBack: () => void }) {
  const ctx = useCharacterCreation()
  const { step, tabs, content, custom, valid, go, tabKey, start, status } = ctx
  return (
    <div className="panel creator">
      <header className="creator-head">
        <div>
          <div className="creator-kicker">ПРИЁМНАЯ-9 / РЕГИСТРАЦИЯ</div>
          <h2>Кем вы войдёте в этот мир?</h2>
        </div>
        <button className="btn" onClick={onBack}>
          ← В меню
        </button>
      </header>
      <div className="creator-tabs" ref={tabs} role="tablist" aria-label="Шаги создания персонажа" onKeyDown={tabKey}>
        {STEPS.map((name, i) => (
          <button
            key={name}
            id={`create-tab-${i}`}
            role="tab"
            aria-selected={step === i}
            aria-controls="create-content"
            tabIndex={step === i ? 0 : -1}
            onClick={() => go(i)}
          >
            <span>{String(i + 1).padStart(2, '0')}</span>
            {name}
          </button>
        ))}
      </div>
      <div className="creator-body" ref={content}>
        <section id="create-content" className="creator-content" role="tabpanel" aria-labelledby={`create-tab-${step}`} tabIndex={0}>
          <div className="creator-section-head">
            <div className="creator-kicker">ШАГ {String(step + 1).padStart(2, '0')} / 04</div>
            <h3>{['Не только способ выжить.', 'Прошлое оставляет след.', 'У каждого пути есть имя.', 'Ваши сильные стороны.'][step]}</h3>
            <p>
              {
                [
                  'Архетип задаёт характеристики, ключевые навыки и дополнительное снаряжение.',
                  'Предыстория даёт бонусы навыков, вещи и особые варианты в разговорах.',
                  'Эти данные появятся в досье. Внешность не меняет характеристики и модели NPC.',
                  custom
                    ? '40 очков, от 1 до 10 в каждой характеристике. До трёх ключевых навыков получают +15.'
                    : 'Параметры выбранного архетипа. Для изменения выберите «Ручная настройка».',
                ][step]
              }
            </p>
          </div>
          {step === 0 && <Archetypes ctx={ctx} />}
          {step === 1 && <Backgrounds ctx={ctx} />}
          {step === 2 && <Identity ctx={ctx} />}
          {step === 3 && <Attributes ctx={ctx} />}
        </section>
        <Summary ctx={ctx} />
      </div>
      <footer className="creator-footer">
        <div className="creator-status" role="status">
          {status}
        </div>
        <div className="creator-actions">
          <button className="btn" disabled={step === 0} onClick={() => go(step - 1, true)}>
            ← Назад
          </button>
          {step < 3 ? (
            <button className="btn good" onClick={() => go(step + 1, true)}>
              Далее →
            </button>
          ) : (
            <button className="btn good creator-start" disabled={!valid} onClick={start}>
              Войти в мир →
            </button>
          )}
        </div>
      </footer>
    </div>
  )
}
