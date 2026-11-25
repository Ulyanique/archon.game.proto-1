// Титульный экран: 3D-фон на движке + кинематографичный интерфейс.
// Фон рисует TitleBackdrop (см. engine/titlebg.ts), здесь — только UI-слой.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useGame, newCharacter } from '../game/store'
import { ARCHETYPES, BACKGROUNDS, SKILLS, SPECIAL_INFO, derived, skillValue, type Character, type SkillId, type SpecialKey } from '../game/rules'
import { engine } from '../engine/engine'
import { listSaves, type SaveMeta } from '../engine/saves'
import { Tag } from './kit'
import { SettingsTab } from './Menu'

const LOOKS = ['#c8a088', '#a8805a', '#6a4a38', '#d8c0a8', '#8a9a8a', '#9a7ac0']
type Mode = 'menu' | 'create' | 'load' | 'about' | 'settings'

export function Title({ ready }: { ready: boolean }) {
  const screen = useGame((s) => s.screen)
  const titleReady = useGame((s) => s.titleReady)
  const quality = useGame((s) => s.settings.quality)
  const [mode, setMode] = useState<Mode>('menu')
  const [saves, setSaves] = useState<SaveMeta[]>([])
  const [sel, setSel] = useState(0)
  const nav = useRef<HTMLElement>(null)
  const dialog = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (screen !== 'title') return
    let active = true
    setMode('menu'); setSel(0)
    listSaves().then((all) => { if (active) setSaves(all.filter((s) => s.ok).sort((a, b) => b.ts - a.ts)) }).catch(() => { if (active) setSaves([]) })
    return () => { active = false }
  }, [screen])
  useEffect(() => { engine.titleBg?.setView(mode === 'create' ? 1 : mode === 'menu' ? 0 : 0.6) }, [mode, titleReady])
  useEffect(() => {
    if (screen !== 'title' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => engine.titleBg?.setReducedMotion(mq.matches)
    sync(); mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [screen, titleReady])

  const lastSave = saves[0]
  const rows = useMemo(() => [
    { code: 'KeyN', need: ready, act: () => setMode('create') },
    { code: 'KeyC', need: ready && !!lastSave, act: () => lastSave && engine.loadGame(lastSave.slot) },
    { code: 'KeyL', need: ready && !!saves.length, act: () => setMode('load') },
    { code: 'KeyO', need: true, act: () => setMode('settings') },
    { code: 'KeyA', need: true, act: () => setMode('about') },
  ], [saves.length, lastSave, ready])
  useEffect(() => {
    if (mode !== 'menu' || screen !== 'title') return
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
      const move = (index: number, step: number) => {
        for (let n = 0; n < rows.length; n++, index = (index + step + rows.length) % rows.length) {
          if (rows[index].need) { setSel(index); nav.current?.querySelectorAll<HTMLButtonElement>('button')[index]?.focus(); break }
        }
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); const step = e.key === 'ArrowDown' ? 1 : -1
        move((sel + step + rows.length) % rows.length, step)
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault(); move(e.key === 'Home' ? 0 : rows.length - 1, e.key === 'Home' ? 1 : -1)
      } else if (e.key === 'Enter' && !nav.current?.contains(document.activeElement)) {
        if (rows[sel]?.need) { e.preventDefault(); rows[sel].act() }
      } else {
        const i = rows.findIndex((r) => r.code === e.code)
        if (i >= 0 && rows[i].need) { e.preventDefault(); setSel(i); rows[i].act() }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mode, screen, rows, sel])

  // Диалог не отдаёт Tab фоновому меню; Esc и возврат фокуса работают во всех окнах.
  useEffect(() => {
    if (mode === 'menu' || screen !== 'title') return
    const previous = document.activeElement as HTMLElement | null
    const el = dialog.current
    const focusable = () => [...(el?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex="0"]') ?? [])]
    ;(focusable()[0] ?? el)?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); setMode('menu') }
      if (e.key === 'Tab') {
        const all = focusable(), first = all[0], last = all[all.length - 1]
        if (!first) { e.preventDefault(); el?.focus() }
        else if (e.shiftKey && (document.activeElement === first || document.activeElement === el)) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    window.addEventListener('keydown', key)
    return () => { window.removeEventListener('keydown', key); previous?.focus() }
  }, [mode, screen])

  useEffect(() => {
    if (screen !== 'title') return
    let on = false
    const arm = () => { if (on) return; on = true; import('../engine/audio').then((m) => { m.audio.init(); m.audio.titleAmbient(true) }).catch(() => {}) }
    window.addEventListener('pointerdown', arm, { once: true }); window.addEventListener('keydown', arm, { once: true })
    return () => { window.removeEventListener('pointerdown', arm); window.removeEventListener('keydown', arm) }
  }, [screen])

  if (screen === 'game') return null
  const back = () => setMode('menu')
  const dialogName = { menu: '', create: 'Новая игра', load: 'Загрузка', settings: 'Настройки', about: 'Об игре и управление' }[mode]
  return (
    <div className="fixed inset-0 z-20 title-root">
      <div className="title-grade" aria-hidden="true" /><div className="title-grain" aria-hidden="true" /><div className="title-vignette" aria-hidden="true" />
      <div className="title-shell" inert={mode !== 'menu'}>
        <header className="title-header title-fade">
          <div className="title-wordmark"><span className="title-emblem" aria-hidden="true">A</span> ARCHON <span className="title-header-divider">/</span> <span>ПРОТОТИП</span></div>
          <div className="title-status" role="status"><span className="title-dot" data-state={ready ? 'ok' : 'busy'} />{ready ? 'Система на связи' : 'Запуск системы…'}</div>
        </header>
        <main className="title-main">
          <section className="title-content title-rise" aria-label="Добро пожаловать в ARCHON">
            <div className="title-eyebrow"><span /> ПОСТ-АРХОНСКАЯ ЭПОХА <span className="title-edition">АЛЬФА / 01</span></div>
            <h1 className="title-name">ARCHON</h1>
            <p className="title-sub">Мир не умер.<br />Он сменил хозяина.</p>
            <p className="title-intro">За стенами Приёмной-9 нет безопасных дорог.<br className="title-desktop-break" /> Только те, которые вы выбираете сами.</p>
            <nav ref={nav} className="title-menu" aria-label="Главное меню">
              <MenuRow i={0} hotkey="N" label={ready ? 'Новая игра' : 'Подготовка мира…'} hint={ready ? 'Ваша история начинается здесь' : 'Инициализация физики и мира'} primary focused={sel === 0} disabled={!ready} onFocus={() => setSel(0)} onClick={rows[0].act} />
              <MenuRow i={1} hotkey="C" label="Продолжить" hint={lastSave ? `${lastSave.label} · ур. ${lastSave.level}` : 'Нет сохранённого путешествия'} focused={sel === 1} disabled={!ready || !lastSave} onFocus={() => setSel(1)} onClick={rows[1].act} />
              <MenuRow i={2} hotkey="L" label="Загрузить игру" hint={saves.length ? `Доступно сохранений: ${saves.length}` : 'Архив сохранений пуст'} focused={sel === 2} disabled={!ready || !saves.length} onFocus={() => setSel(2)} onClick={rows[2].act} />
              <div className="title-menu-secondary">
                <MenuRow i={3} hotkey="O" label="Настройки" hint={`Графика: ${qualityName(quality)}`} focused={sel === 3} onFocus={() => setSel(3)} onClick={rows[3].act} />
                <MenuRow i={4} hotkey="A" label="Об игре и управление" focused={sel === 4} onFocus={() => setSel(4)} onClick={rows[4].act} />
              </div>
            </nav>
          </section>
          <aside className="title-world" aria-label="Место действия">
            <div className="title-world-cross" aria-hidden="true" />
            <div className="title-world-caption"><span className="title-eyebrow">СЕКТОР 07 <span>/</span> ПРИЁМНАЯ-9</span><h2>По ту сторону стен.</h2><p>Старый мир оставил нам руины.<br />Новый — ещё предстоит выбрать.</p><div className="title-world-line" /></div>
          </aside>
        </main>
        <footer className="title-footer"><div className="title-keyboard-hint"><kbd>↑</kbd><kbd>↓</kbd> выбор <span>·</span> <kbd>Enter</kbd> подтвердить</div><span>РОЛЕВАЯ ИГРА О ПРАВЕ НА ВЫБОР</span><span className="title-footer-build">{titleReady ? 'ЖИВОЙ ПРОЦЕДУРНЫЙ МИР' : 'СБОРКА ПАНОРАМЫ…'}</span></footer>
      </div>
      {mode !== 'menu' && (
        <div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label={dialogName} className="absolute inset-0 z-30 flex items-center justify-center title-modal-bg">
          {mode === 'create' && <Create onBack={back} />}
          {mode === 'load' && <div className="panel p-5 w-[640px] max-h-[80vh] overflow-y-auto"><div className="flex justify-between items-center mb-3"><h2 className="panel-t">Загрузка</h2><button className="btn" onClick={back}>← Назад</button></div>{saves.map((m) => <div key={m.slot} className="flex items-center gap-3 border border-stone-800 p-2 mb-1"><div className="flex-1 text-sm">{m.slot === 'auto' ? 'Автосохранение' : m.slot}<div className="text-[11px] text-stone-400">{m.label} · {new Date(m.ts).toLocaleString('ru-RU')}</div></div><button className="btn good" onClick={() => engine.loadGame(m.slot)}>Загрузить</button></div>)}</div>}
          {mode === 'settings' && <div className="panel p-5 w-[860px] max-h-[86vh] overflow-y-auto"><div className="flex justify-between items-center mb-3"><h2 className="panel-t">Настройки</h2><button className="btn" onClick={back}>← Назад</button></div><SettingsTab /></div>}
          {mode === 'about' && <About onBack={back} />}
        </div>
      )}
    </div>
  )
}

const qualityName = (q: string) => ({ low: 'низкое', medium: 'среднее', high: 'высокое', ultra: 'ультра' }[q] ?? q)
function MenuRow({ i, hotkey, label, hint, primary, focused, disabled, onClick, onFocus }: {
  i: number; hotkey: string; label: string; hint?: string; primary?: boolean; focused?: boolean; disabled?: boolean; onClick: () => void; onFocus: () => void
}) {
  return <button type="button" className={`title-row ${primary ? 'is-primary' : ''} ${focused ? 'is-focused' : ''}`} disabled={disabled} onClick={onClick} onFocus={onFocus}>
    <span className="title-row-number" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span><span className="title-row-copy"><span className="title-row-label">{label}</span>{hint && <span className="title-row-hint">{hint}</span>}</span><kbd className="title-row-key" aria-hidden="true">{hotkey}</kbd><span className="title-row-arrow" aria-hidden="true">↗</span>
  </button>
}

// ─────────────────────────── создание персонажа ───────────────────────────
const STEPS = ['Архетип', 'Предыстория', 'Внешность', 'S.P.E.C.I.A.L.'] as const

function Create({ onBack }: { onBack: () => void }) {
  const [ch, setCh] = useState<Character>(() => ({ ...newCharacter(), name: '' }))
  const [arc, setArc] = useState('fighter')
  const [step, setStep] = useState(0)
  const archetype = ARCHETYPES.find((a) => a.id === arc)!
  const custom = arc === 'custom'
  const used = Object.values(ch.special).reduce((a, b) => a + b, 0)
  const free = 40 - used
  useEffect(() => { setCh((c) => ({ ...c, archetype: arc, special: { ...archetype.special }, tagged: [...archetype.tagged] })) }, [arc])
  const d = derived(ch)
  const adj = (k: SpecialKey, v: number) => { if (!custom) return; const n = ch.special[k] + v; if (n < 1 || n > 10 || (v > 0 && free <= 0)) return; setCh({ ...ch, special: { ...ch.special, [k]: n } }) }
  const tag = (id: SkillId) => { if (!custom) return; setCh((c) => ({ ...c, tagged: c.tagged.includes(id) ? c.tagged.filter((x) => x !== id) : c.tagged.length < 3 ? [...c.tagged, id] : c.tagged })) }
  const start = () => { const c = { ...ch, name: ch.name.trim() || 'Безымянный' }; engine.newGame(c); engine.lock() }
  const bg = BACKGROUNDS.find((b) => b.id === ch.background)!
  const canStart = !custom || free === 0

  return (
    <div className="panel w-[1180px] max-h-[92vh] overflow-hidden flex flex-col">
      {/* шапка с шагами */}
      <div className="title-create-head flex items-center gap-4 px-5 py-3 border-b border-amber-700/25">
        <div className="panel-t">Создание персонажа</div>
        <div className="flex items-center gap-1 ml-2">
          {STEPS.map((s, i) => (
            <button key={s} onClick={() => setStep(i)} className={`create-step ${step === i ? 'is-on' : ''}`}>
              <span className="opacity-50 mr-1">{String(i + 1).padStart(2, '0')}</span>{s}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button className="btn" onClick={onBack}>← Назад</button>
          <button className="btn good" disabled={!canStart} onClick={start}>{canStart ? 'Войти в мир →' : `Очки: ${free}`}</button>
        </div>
      </div>

      <div className="title-create-grid grid grid-cols-[320px_1fr_290px] gap-5 p-5 overflow-y-auto">
        {/* левая колонка: личность и сводка выбора (списки — в центре, чтобы не дублировать) */}
        <div>
          <label htmlFor="character-name" className="text-[10px] uppercase tracking-widest text-stone-500">Имя</label>
          <input id="character-name" value={ch.name} onChange={(e) => setCh({ ...ch, name: e.target.value })} placeholder="Безымянный" maxLength={20}
            className="w-full bg-black/60 border border-stone-700 focus:border-amber-500 outline-none px-2 py-1.5 text-amber-200 mb-3" />
          <div className="text-[10px] uppercase tracking-widest text-stone-500 mb-1">Пол</div>
          <div className="flex gap-1 mb-3">{(['m', 'f', 'x'] as const).map((g) => (
            <button key={g} className={`btn flex-1 ${ch.gender === g ? 'good' : ''}`} onClick={() => setCh({ ...ch, gender: g })}>{{ m: 'Муж.', f: 'Жен.', x: 'Иное' }[g]}</button>
          ))}</div>
          <div className="text-[10px] uppercase tracking-widest text-stone-500 mb-1">Оттенок кожи</div>
          <div className="flex gap-1 mb-4">{LOOKS.map((c, i) => (
            <button key={i} onClick={() => setCh({ ...ch, look: i })} aria-label={`Оттенок ${i + 1}`}
              className={`w-7 h-7 border-2 ${ch.look === i ? 'border-amber-400' : 'border-stone-700 hover:border-stone-500'}`} style={{ background: c }} />
          ))}</div>
          <div className="h-px bg-amber-700/20 my-3" />
          <div className="text-[10px] uppercase tracking-widest text-stone-500 mb-2">Выбрано</div>
          <div className="title-card-row"><span>Архетип</span><b>{archetype.name}</b></div>
          <div className="title-card-row"><span>Было</span><b>{bg.name}</b></div>
          <div className="title-card-row"><span>Навыки</span><b>{ch.tagged.length}</b></div>
          <div className="flex gap-1 flex-wrap mt-2">{ch.tagged.map((t) => <Tag key={t}>{SKILLS.find((s) => s.id === t)!.name}</Tag>)}</div>
          <div className="mt-3 flex gap-1">
            <button className="btn flex-1 !text-[10px]" onClick={() => setStep(0)}>Архетип</button>
            <button className="btn flex-1 !text-[10px]" onClick={() => setStep(1)}>Было</button>
          </div>
        </div>

        {/* центральная колонка: зависит от шага */}
        <div>
          {step === 0 && (
            <>
              <div className="text-[10px] uppercase tracking-widest text-stone-500 mb-2">Кем вы были до Архона</div>
              <div className="grid grid-cols-2 gap-2">
                {ARCHETYPES.map((a) => (
                  <button key={a.id} onClick={() => setArc(a.id)} className={`text-left p-3 border ${arc === a.id ? 'border-amber-500 bg-amber-500/10' : 'border-stone-800 hover:border-amber-700/60'}`}>
                    <div className="text-sm text-amber-200 mb-1">{a.name}</div>
                    <div className="text-[11px] text-stone-400 leading-snug">{a.desc}</div>
                    <div className="flex gap-1 flex-wrap mt-2">{a.tagged.map((t) => <Tag key={t}>{SKILLS.find((s) => s.id === t)!.name}</Tag>)}</div>
                  </button>
                ))}
              </div>
            </>
          )}
          {step === 1 && (
            <>
              <div className="text-[10px] uppercase tracking-widest text-stone-500 mb-2">Предыстория</div>
              <div className="space-y-2">{BACKGROUNDS.map((b) => (
                <button key={b.id} onClick={() => setCh({ ...ch, background: b.id })} className={`w-full text-left p-3 border ${ch.background === b.id ? 'border-amber-500 bg-amber-500/10' : 'border-stone-800 hover:border-amber-700/60'}`}>
                  <div className="text-[13px] text-amber-200">{b.name}</div>
                  <div className="text-[11px] text-stone-400 mt-1 leading-snug">{b.desc}</div>
                  <div className="text-[10px] text-green-500/90 mt-1">{b.perkHint}</div>
                </button>
              ))}</div>
            </>
          )}
          {step === 2 && (
            <>
              <div className="text-[10px] uppercase tracking-widest text-stone-500 mb-2">Внешность</div>
              <div className="grid grid-cols-6 gap-2 mb-4">{LOOKS.map((c, i) => (
                <button key={i} onClick={() => setCh({ ...ch, look: i })} className={`h-16 border-2 ${ch.look === i ? 'border-amber-400' : 'border-stone-800'}`} style={{ background: `linear-gradient(180deg, ${c}, #1a1512)` }} />
              ))}</div>
              <div className="text-[10px] uppercase tracking-widest text-stone-500 mb-1">Пол</div>
              <div className="flex gap-1 mb-4">{(['m', 'f', 'x'] as const).map((g) => (
                <button key={g} className={`btn ${ch.gender === g ? 'good' : ''}`} onClick={() => setCh({ ...ch, gender: g })}>{{ m: 'Мужской', f: 'Женский', x: 'Иное' }[g]}</button>
              ))}</div>
              <div className="text-[11px] text-stone-500 leading-relaxed">Внешность в прототипе влияет только на подпись в досье; модели NPC процедурные.</div>
            </>
          )}
          {step === 3 && (
            <>
              <div className="flex justify-between items-center mb-2">
                <div className="text-[10px] uppercase tracking-widest text-stone-500">S.P.E.C.I.A.L.</div>
                {custom ? <div className="text-xs text-green-400">Свободных очков: {free}</div> : <div className="text-xs text-stone-500">пресет — выберите «Ручная настройка»</div>}
              </div>
              {SPECIAL_INFO.map((i) => (
                <div key={i.key} className="flex items-center gap-3 mb-2">
                  <div className="w-32 text-sm text-amber-300">{i.short} · {i.name}</div>
                  <div className="flex gap-0.5 flex-1">{Array.from({ length: 10 }).map((_, n) => <div key={n} className={`h-3 flex-1 ${n < ch.special[i.key] ? 'bg-amber-500' : 'bg-stone-800'}`} />)}</div>
                  <div className="w-6 text-right">{ch.special[i.key]}</div>
                  {custom && <><button className="btn !px-2 !py-0" onClick={() => adj(i.key, -1)}>−</button><button className="btn !px-2 !py-0" onClick={() => adj(i.key, 1)}>+</button></>}
                </div>
              ))}
              <div className="text-[10px] uppercase tracking-widest text-stone-500 mb-1 mt-3">Ключевые навыки {custom && `(до 3: ${ch.tagged.length}/3)`}</div>
              <div className="grid grid-cols-2 gap-1">{SKILLS.map((k) => (
                <button key={k.id} onClick={() => tag(k.id)} className={`flex justify-between text-xs px-2 py-1 border ${ch.tagged.includes(k.id) ? 'border-amber-500 bg-amber-500/10 text-amber-200' : 'border-stone-800 text-stone-400'}`}>
                  <span>{ch.tagged.includes(k.id) ? '★ ' : ''}{k.name}</span><span>{skillValue(ch, k.id)}</span>
                </button>
              ))}</div>
            </>
          )}
          <div className="flex gap-2 mt-4">
            <button className="btn" disabled={step === 0} onClick={() => setStep(Math.max(0, step - 1))}>← Шаг назад</button>
            <button className="btn" disabled={step === STEPS.length - 1} onClick={() => setStep(Math.min(STEPS.length - 1, step + 1))}>Шаг вперёд →</button>
          </div>
        </div>

        {/* правая колонка: предпросмотр */}
        <div>
          <div className="text-[10px] uppercase tracking-widest text-stone-500 mb-1">Предпросмотр</div>
          <div className="border border-stone-800 p-3 text-xs space-y-1 mb-3">
            <div className="text-lg text-amber-200">{ch.name || 'Безымянный'}</div>
            <div className="text-[11px] text-stone-500 mb-1">{archetype.name} · {bg.name}</div>
            <div>Здоровье: {d.hpMax}</div><div>Выносливость: {d.staminaMax}</div><div>Очки действий: {d.apMax}</div><div>Переносимый вес: {d.carry} кг</div>
            <div>Скорость: ×{d.speed.toFixed(2)}</div><div>Шанс крита: {Math.round(d.critChance * 100)}%</div><div>Очки навыков/ур.: {d.skillPointsPerLevel}</div>
          </div>
          <div className="text-[11px] text-stone-400 leading-snug">{bg.perkHint}</div>
        </div>
      </div>
      {/* итоговая строка: старт всегда под рукой */}
      <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-amber-700/25">
        <div className="text-[11px] text-stone-500">Персонаж: <span className="text-amber-200">{ch.name || 'Безымянный'}</span> · {archetype.name} · {bg.name}</div>
        <button className="btn good" disabled={!canStart} onClick={start}>{canStart ? 'Войти в мир →' : `Распределите очки (${free})`}</button>
      </div>
      </div>
  )
}

function About({ onBack }: { onBack: () => void }) {
  return (
    <div className="panel p-6 w-[860px] max-h-[86vh] overflow-y-auto text-sm leading-relaxed text-stone-300">
      <div className="flex justify-between items-center mb-3">
        <div className="panel-t">ARCHON — о проекте</div>
        <button className="btn" onClick={onBack}>← Назад</button>
      </div>
      <p className="mb-3">Мир не умер — он перестал принадлежать людям. Вы — в бесконечном процедурном мире, где технологическое наследие цивилизации продолжает работать без хозяев. Исследуйте, говорите, торгуйте, взламывайте, воруйте, сражайтесь — или обойдите всё стороной.</p>
      <div className="grid grid-cols-2 gap-x-6 text-xs mb-3 text-stone-400">
        <div>WASD — движение · Shift — бег · Ctrl — присесть · Space — прыжок</div><div>E — взаимодействие · F — схватить объект (физика) · ЛКМ — бросить</div>
        <div>ЛКМ — огонь · ПКМ — прицел · R — перезарядка · G — граната</div><div>Q — тактический режим · V — часть тела · 1–8 — быстрые слоты</div>
        <div>I — инвентарь · C — персонаж · M — карта · J — задания · Tab — меню</div><div>L — фонарь · H — убрать оружие · Esc — пауза</div>
      </div>
      <ul className="list-disc ml-5 space-y-1 text-xs text-stone-400">
        <li>Мир бесконечен: рельеф, поселения, бункеры, лагеря и мегаструктуры на горизонте генерируются из шума и загружаются чанками.</li>
        <li>Физика Rapier3D: рабочая баллистика (падение пули, скорость), гранаты, разрушаемые бочки, ящики, трупы. Тяжёлые объекты требуют Силы.</li>
        <li>Ящики можно ставить друг на друга — это один из путей в Объект К.</li>
        <li>Тактический режим замедляет время и позволяет целиться по частям тела за очки действий (AP).</li>
        <li>ИИ ходит по навигационной сетке: обходит здания, ищет укрытия, заходит с флангов.</li>
      </ul>
    </div>
  )
}
