import { useRef, useState, type KeyboardEvent } from 'react'
import { newCharacter } from '../game/store'
import { ARCHETYPES, BACKGROUNDS, SKILLS, SPECIAL_INFO, derived, skillValue, type SkillId, type SpecialKey } from '../game/rules'
import { canCreate, creationPoints, startingKit, withArchetype } from '../game/creation'
import { ITEMS } from '../game/data'
import { engine } from '../engine/engine'

const LOOKS = ['#c8a088', '#a8805a', '#6a4a38', '#d8c0a8', '#8a9a8a', '#9a7ac0']
const STEPS = ['Архетип', 'Предыстория', 'Досье', 'Характеристики']
const GENDERS = { m: 'Мужской', f: 'Женский', x: 'Иное' } as const

export function CharacterCreate({ onBack }: { onBack: () => void }) {
  const [ch, setCh] = useState(() => withArchetype({ ...newCharacter(), name: '' }, 'fighter'))
  const [step, setStep] = useState(0)
  const tabs = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const started = useRef(false)
  const arc = ARCHETYPES.find((a) => a.id === ch.archetype)!
  const bg = BACKGROUNDS.find((b) => b.id === ch.background)!
  const custom = ch.archetype === 'custom', free = creationPoints(ch), valid = canCreate(ch)
  const d = derived(ch), kit = startingKit(ch)
  const go = (n: number, focus = false) => {
    setStep(n)
    content.current?.scrollTo?.({ top: 0 })
    if (focus) tabs.current?.querySelectorAll<HTMLButtonElement>('button')[n]?.focus()
  }
  const tabKey = (e: KeyboardEvent) => {
    const next = e.key === 'ArrowRight' ? (step + 1) % 4 : e.key === 'ArrowLeft' ? (step + 3) % 4 : e.key === 'Home' ? 0 : e.key === 'End' ? 3 : -1
    if (next >= 0) { e.preventDefault(); go(next, true) }
  }
  const adjust = (key: SpecialKey, delta: number) => setCh((c) => {
    const n = c.special[key] + delta
    return c.archetype !== 'custom' || n < 1 || n > 10 || (delta > 0 && creationPoints(c) <= 0) ? c : { ...c, special: { ...c.special, [key]: n } }
  })
  const tag = (id: SkillId) => setCh((c) => c.archetype !== 'custom' ? c : { ...c, tagged: c.tagged.includes(id) ? c.tagged.filter((t) => t !== id) : c.tagged.length < 3 ? [...c.tagged, id] : c.tagged })
  const start = () => {
    if (!valid || started.current) return
    started.current = true
    engine.newGame({ ...ch, name: ch.name.trim() || 'Безымянный' }); engine.lock()
  }
  const status = !valid ? `Распределите очки: осталось ${free}` : custom && ch.tagged.length < 3 ? `Можно выбрать ещё навыков: ${3 - ch.tagged.length}` : 'Досье готово. Можно отправляться.'

  return <div className="panel creator">
    <header className="creator-head">
      <div><div className="creator-kicker">ПРИЁМНАЯ-9 / РЕГИСТРАЦИЯ</div><h2>Кем вы войдёте в этот мир?</h2></div>
      <button className="btn" onClick={onBack}>← В меню</button>
    </header>
    <div className="creator-tabs" ref={tabs} role="tablist" aria-label="Шаги создания персонажа" onKeyDown={tabKey}>
      {STEPS.map((name, i) => <button key={name} id={`create-tab-${i}`} role="tab" aria-selected={step === i} aria-controls="create-content" tabIndex={step === i ? 0 : -1} onClick={() => go(i)}>
        <span>{String(i + 1).padStart(2, '0')}</span>{name}
      </button>)}
    </div>
    <div className="creator-body" ref={content}>
      <section id="create-content" className="creator-content" role="tabpanel" aria-labelledby={`create-tab-${step}`} tabIndex={0}>
        <div className="creator-section-head"><div className="creator-kicker">ШАГ {String(step + 1).padStart(2, '0')} / 04</div><h3>{['Не только способ выжить.', 'Прошлое оставляет след.', 'У каждого пути есть имя.', 'Ваши сильные стороны.'][step]}</h3>
          <p>{['Архетип задаёт характеристики, ключевые навыки и дополнительное снаряжение.', 'Предыстория даёт бонусы навыков, вещи и особые варианты в разговорах.', 'Эти данные появятся в досье. Внешность не меняет характеристики и модели NPC.', custom ? '40 очков, от 1 до 10 в каждой характеристике. До трёх ключевых навыков получают +15.' : 'Параметры выбранного архетипа. Для изменения выберите «Ручная настройка».'][step]}</p>
        </div>
        {step === 0 && <div className="creator-choices">{ARCHETYPES.map((a) => <button key={a.id} className="creator-choice" aria-pressed={ch.archetype === a.id} onClick={() => { if (ch.archetype !== a.id) setCh((c) => withArchetype(c, a.id)) }}>
          <span className="creator-choice-title">{a.name}<span aria-hidden="true">{ch.archetype === a.id ? '✓' : '↗'}</span></span><span className="creator-choice-desc">{a.desc}</span>
          <span className="creator-tags">{a.tagged.length ? a.tagged.map((id) => <span key={id}>{SKILLS.find((s) => s.id === id)!.name}</span>) : <span>Свой набор навыков</span>}</span>
        </button>)}</div>}
        {step === 1 && <div className="creator-backgrounds">{BACKGROUNDS.map((b) => <button key={b.id} className="creator-choice" aria-pressed={ch.background === b.id} onClick={() => setCh((c) => ({ ...c, background: b.id }))}>
          <span className="creator-choice-title">{b.name}<span aria-hidden="true">{ch.background === b.id ? '✓' : '↗'}</span></span><span className="creator-choice-desc">{b.desc}</span>
          <span className="creator-tags">{Object.entries(b.bonus).map(([id, value]) => <span key={id}>{SKILLS.find((s) => s.id === id)!.name} +{value}</span>)}</span>
        </button>)}</div>}
        {step === 2 && <div className="creator-identity">
          <label htmlFor="character-name">Как вас зовут?<span>До 20 символов. Пустое имя станет «Безымянный».</span></label>
          <input id="character-name" value={ch.name} maxLength={20} autoComplete="off" placeholder="Безымянный" onChange={(e) => setCh((c) => ({ ...c, name: e.target.value }))} />
          <fieldset><legend>Пол</legend><div className="creator-genders">{(['m', 'f', 'x'] as const).map((g) => <button key={g} className="btn" aria-pressed={ch.gender === g} onClick={() => setCh((c) => ({ ...c, gender: g }))}>{GENDERS[g]}</button>)}</div></fieldset>
          <fieldset><legend>Оттенок кожи</legend><div className="creator-swatches">{LOOKS.map((color, i) => <button key={i} aria-label={`Оттенок ${i + 1}`} aria-pressed={ch.look === i} style={{ background: color }} onClick={() => setCh((c) => ({ ...c, look: i }))}><span aria-hidden="true">{ch.look === i ? '✓' : ''}</span></button>)}</div></fieldset>
        </div>}
        {step === 3 && <>
          <div className="creator-points" role="status">{custom ? `Свободных очков: ${free}` : `Архетип: ${arc.name}`}<span>{custom ? 'Всего: 40' : 'Готовый набор'}</span></div>
          <div className="creator-special">{SPECIAL_INFO.map((s) => <div className="creator-stat" key={s.key}>
            <div><label htmlFor={`create-${s.key}`}>{s.short} · {s.name}</label><p>{s.desc}</p></div>
            <div className="creator-counter">{custom && <button className="btn" aria-label={`Уменьшить: ${s.name}`} disabled={ch.special[s.key] <= 1} onClick={() => adjust(s.key, -1)}>−</button>}<output id={`create-${s.key}`} aria-label={s.name}>{ch.special[s.key]}</output>{custom && <button className="btn" aria-label={`Увеличить: ${s.name}`} disabled={ch.special[s.key] >= 10 || free <= 0} onClick={() => adjust(s.key, 1)}>+</button>}</div>
          </div>)}</div>
          <div className="creator-skill-heading"><h4>Ключевые навыки <span>{ch.tagged.length}/3</span></h4><p>+15 к выбранным навыкам. Бонус предыстории уже учтён в значениях.</p></div>
          <div className="creator-skills">{SKILLS.map((s) => <button key={s.id} className="creator-skill" aria-pressed={ch.tagged.includes(s.id)} disabled={!custom || (!ch.tagged.includes(s.id) && ch.tagged.length >= 3)} onClick={() => tag(s.id)} title={s.desc}><span>{s.name}</span><b>{skillValue(ch, s.id)}</b></button>)}</div>
        </>}
      </section>
      <aside className="creator-summary" aria-label="Предпросмотр персонажа">
        <div className="creator-kicker">ВАШЕ ДОСЬЕ</div><h3>{ch.name.trim() || 'Безымянный'}</h3><p>{arc.name}<br />{bg.name}</p>
        <dl className="creator-derived"><div><dt>Здоровье</dt><dd>{d.hpMax}</dd></div><div><dt>Выносливость</dt><dd>{d.staminaMax}</dd></div><div><dt>Очки действий</dt><dd>{d.apMax}</dd></div><div><dt>Переносимый вес</dt><dd>{d.carry} кг</dd></div><div><dt>Навыки / уровень</dt><dd>+{d.skillPointsPerLevel}</dd></div></dl>
        <p className="creator-perk">{bg.perkHint}</p>
        <details className="creator-kit"><summary>Стартовое снаряжение <span>{kit.money} кр.</span></summary><ul>{Object.entries(kit.inventory).map(([id, n]) => <li key={id}><span>{ITEMS[id].name}</span><b>×{n}</b></li>)}</ul><p>В руках — {ITEMS[kit.equipped.weapon].name}. Боеприпасы в списке — запас вне магазина.</p></details>
      </aside>
    </div>
    <footer className="creator-footer">
      <div className="creator-status" role="status">{status}</div>
      <div className="creator-actions"><button className="btn" disabled={step === 0} onClick={() => go(step - 1, true)}>← Назад</button>
        {step < 3 ? <button className="btn good" onClick={() => go(step + 1, true)}>Далее →</button> : <button className="btn good creator-start" disabled={!valid} onClick={start}>Войти в мир →</button>}
      </div>
    </footer>
  </div>
}
