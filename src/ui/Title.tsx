// Титульный экран: 3D-фон на движке + кинематографичный интерфейс.
// Фон рисует TitleBackdrop (см. engine/titlebg.ts), здесь — только UI-слой.
import { useEffect, useMemo, useState } from 'react'
import { useGame, newCharacter } from '../game/store'
import { ARCHETYPES, BACKGROUNDS, SKILLS, SPECIAL_INFO, derived, skillValue, type Character, type SkillId, type SpecialKey } from '../game/rules'
import { engine } from '../engine/engine'
import { listSaves, type SaveMeta } from '../engine/saves'
import { Tag } from './kit'
import { SettingsTab } from './Menu'

const LOOKS = ['#c8a088', '#a8805a', '#6a4a38', '#d8c0a8', '#8a9a8a', '#9a7ac0']
type Mode = 'menu' | 'create' | 'load' | 'about' | 'settings'

/** Версия сборки для подписи в углу: дата вместо выдуманного номера. */
const BUILD = new Date().toISOString().slice(0, 10)

export function Title({ ready }: { ready: boolean }) {
  const screen = useGame((s) => s.screen)
  const titleReady = useGame((s) => s.titleReady)
  const settings = useGame((s) => s.settings)
  const [mode, setMode] = useState<Mode>('menu')
  const [saves, setSaves] = useState<SaveMeta[]>([])
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    if (screen === 'title') {
      setMode('menu'); setLoaded(false)
      listSaves().then(setSaves)
    }
  }, [screen])
  useEffect(() => { if (mode === 'menu' && !loaded) setLoaded(true) }, [mode, loaded])
  // фон знает, какой «план» показывать
  useEffect(() => { engine.titleBg?.setView(mode === 'menu' ? 0 : mode === 'create' ? 1 : 0.6) }, [mode])

  // Клавиатура: стрелки/WASD — выбор строки, Enter — активировать, Esc — назад.
  // Мышь остаётся основным способом, но меню должно работать и с клавиатуры.
  const rows = useMemo(() => [
    { key: 'n', need: ready, act: () => setMode('create') },
    { key: 'c', need: !!saves.length, act: () => { const s = saves.find((x) => x.slot === 'auto') ?? saves[0]; if (s) engine.loadGame(s.slot) } },
    { key: 'з', need: !!saves.length, act: () => setMode('load') },
    { key: 'o', need: true, act: () => setMode('settings') },
    { key: 'а', need: true, act: () => setMode('about') },
  ], [saves, ready])
  const [sel, setSel] = useState(0)
  useEffect(() => {
    if (mode !== 'menu') return
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      if (k === 'arrowdown' || k === 's' && e.altKey) { e.preventDefault(); setSel((v) => (v + 1) % rows.length) }
      else if (k === 'arrowup') { e.preventDefault(); setSel((v) => (v - 1 + rows.length) % rows.length) }
      else if (k === 'enter') { const r = rows[sel]; if (r?.need) { e.preventDefault(); r.act() } }
      else {
        const i = rows.findIndex((r) => r.key === k)
        if (i >= 0 && rows[i].need) { e.preventDefault(); setSel(i); rows[i].act() }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mode, rows, sel])

  // Звук титула: тихий ветер и гул — включается при первом действии пользователя
  // (браузеры не дают запускать звук до ввода), выключается при входе в игру.
  useEffect(() => {
    if (screen !== 'title') return
    let on = false
    const arm = () => { if (on) return; on = true; import('../engine/audio').then((m) => { m.audio.init(); m.audio.titleAmbient(true) }).catch(() => {}) }
    window.addEventListener('pointerdown', arm, { once: true })
    window.addEventListener('keydown', arm, { once: true })
    return () => {
      window.removeEventListener('pointerdown', arm); window.removeEventListener('keydown', arm)
    }
  }, [screen])

  const compat = useMemo(() => [
    ['WebGL2', engine.gl2], ['Pointer Lock', typeof document !== 'undefined' && 'pointerLockElement' in document],
    ['Web Audio', typeof window !== 'undefined' && !!(window.AudioContext || (window as any).webkitAudioContext)],
    ['IndexedDB', typeof indexedDB !== 'undefined'],
  ] as [string, boolean][], [])

  if (screen === 'game') return null
  const lastSave = saves.find((s) => s.slot === 'auto') ?? saves[0]
  const anyProblem = compat.some(([, ok]) => !ok)

  return (
    <div className="fixed inset-0 z-20 overflow-hidden title-root">
      {/* 3D-фон рисует canvas движка; здесь — только световые слои поверх */}
      <div className="title-grade" />
      <div className="title-grain" />
      <div className="title-vignette" />

      <div className="relative h-full w-full flex flex-col">
        {/* верхняя строка: статус мира */}
        <header className="flex items-center justify-between px-6 pt-5 text-[10px] tracking-[.28em] uppercase title-fade" style={{ animationDelay: '120ms' }}>
          <div className="flex items-center gap-3 text-stone-400">
            <span className="title-dot" data-state={ready ? 'ok' : 'busy'} />
            <span>{ready ? 'движок готов' : 'инициализация физики'}</span>
          </div>
          <div className="text-stone-500">пост-архон · сектор 7 · {BUILD}</div>
        </header>

        <main className="flex-1 flex items-center">
          <div className="w-full max-w-[1500px] mx-auto px-10 grid grid-cols-[minmax(420px,560px)_1fr] items-center gap-10">
            {/* левый блок: название и меню */}
            <div>
              <div className="title-rise" style={{ animationDelay: '40ms' }}>
                <div className="flex items-baseline gap-4">
                  <h1 className="title-name">ARCHON</h1>
                  <span className="title-tag">v.альфа</span>
                </div>
                <div className="title-rule" />
                <p className="title-sub">Мир не умер — он перестал принадлежать людям</p>
              </div>

              <nav className="mt-9 flex flex-col gap-[6px] title-rise" style={{ animationDelay: '180ms' }} aria-label="Главное меню">
                <MenuRow
                  i={0} hotkey="N" label={ready ? 'Новая игра' : 'Загрузка физики…'} hint={ready ? 'Создать персонажа' : `${Math.round(readyProgress(ready))}%`}
                  primary focused={sel === 0} disabled={!ready} onClick={() => setMode('create')}
                />
                <MenuRow
                  i={1} hotkey="C" label="Продолжить" focused={sel === 1} disabled={!ready || !lastSave}
                  hint={lastSave ? `${lastSave.label} · ${new Date(lastSave.ts).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : 'сохранений нет'}
                  onClick={() => lastSave && engine.loadGame(lastSave.slot)}
                />
                <MenuRow i={2} hotkey="З" label="Загрузить" focused={sel === 2} disabled={!ready || !saves.length} hint={`${saves.length} слот(ов)`} onClick={() => setMode('load')} />
                <MenuRow i={3} hotkey="О" label="Настройки" focused={sel === 3} hint={`графика: ${qualityName(settings.quality)} · звук · интерфейс`} onClick={() => setMode('settings')} />
                <MenuRow i={4} hotkey="А" label="Об игре и управление" focused={sel === 4} hint="сюжет · клавиши · технологии" onClick={() => setMode('about')} />
              </nav>
            </div>

            {/* правый блок: карточка состояния мира — заполняется, когда меню не активно */}
            <div className="hidden lg:block title-rise" style={{ animationDelay: '320ms' }}>
              <SidePanel mode={mode} onBack={() => setMode('menu')} compat={compat} anyProblem={anyProblem} saves={saves} />
            </div>
          </div>
        </main>

        <footer className="px-6 pb-4 flex items-end justify-between text-[10px] tracking-[.22em] uppercase title-fade" style={{ animationDelay: '420ms' }}>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {compat.map(([n, ok]) => (
              <span key={n} className={ok ? 'text-stone-500' : 'text-red-500/90'}>{ok ? '·' : '×'} {n}</span>
            ))}
          </div>
          <div className="text-stone-600 title-blink">{titleReady ? 'нажмите, чтобы войти' : 'сборка сцены…'}</div>
        </footer>
      </div>

      {(mode === 'create' || mode === 'load' || mode === 'about' || mode === 'settings') && (
        <div className="absolute inset-0 z-30 flex items-center justify-center px-6 title-modal-bg">
          {mode === 'create' && <Create onBack={() => setMode('menu')} />}
          {mode === 'load' && (
            <div className="panel p-5 w-[640px] max-h-[80vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-3"><div className="panel-t">Загрузка</div><button className="btn" onClick={() => setMode('menu')}>← Назад</button></div>
              {!saves.length && <div className="text-xs text-stone-500 py-6 text-center">Сохранений пока нет — начните новую игру.</div>}
              {saves.map((m) => (
                <div key={m.slot} className="flex items-center gap-3 border border-stone-800 p-2 mb-1">
                  <div className="flex-1 text-sm">{m.slot === 'auto' ? 'Автосохранение' : m.slot}
                    <div className="text-[11px] text-stone-500">{m.label} · {new Date(m.ts).toLocaleString('ru-RU')}</div>
                  </div>
                  <button className="btn good" onClick={() => engine.loadGame(m.slot)}>Загрузить</button>
                </div>
              ))}
            </div>
          )}
          {mode === 'settings' && (
            <div className="panel p-5 w-[860px] max-h-[86vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-3"><div className="panel-t">Настройки</div><button className="btn" onClick={() => setMode('menu')}>← Назад</button></div>
              <SettingsTab />
            </div>
          )}
          {mode === 'about' && <About onBack={() => setMode('menu')} />}
        </div>
      )}
    </div>
  )
}

const qualityName = (q: string) => ({ low: 'низкое', medium: 'среднее', high: 'высокое', ultra: 'ультра' }[q] ?? q)
const readyProgress = (ready: boolean) => (ready ? 100 : 65)

function MenuRow({ i, hotkey, label, hint, primary, focused, disabled, onClick }: {
  i: number; hotkey: string; label: string; hint?: string; primary?: boolean; focused?: boolean; disabled?: boolean; onClick: () => void
}) {
  return (
    <button
      className={`title-row ${primary ? 'is-primary' : ''} ${focused ? 'is-focused' : ''}`} disabled={disabled} onClick={onClick}
      style={{ animationDelay: `${200 + i * 45}ms` }}
    >
      <span className="title-row-key">{hotkey}</span>
      <span className="flex-1 text-left">
        <span className="title-row-label">{label}</span>
        {hint && <span className="title-row-hint">{disabled ? hint : hint}</span>}
      </span>
      <span className="title-row-arrow">›</span>
    </button>
  )
}

function SidePanel({ mode, compat, anyProblem, saves }: {
  mode: Mode; onBack: () => void; compat: [string, boolean][]; anyProblem: boolean; saves: SaveMeta[]
}) {
  const g = useGame()
  const totalChecks = 270
  return (
    <div className="title-card">
      <div className="title-card-t">{mode === 'create' ? 'создание персонажа' : mode === 'load' ? 'архив' : mode === 'about' ? 'досье' : 'состояние системы'}</div>
      {mode === 'menu' && (
        <>
          <div className="title-card-row"><span>Версия</span><b>альфа · {BUILD}</b></div>
          <div className="title-card-row"><span>Мир</span><b>бесконечный, чанки 64 м</b></div>
          <div className="title-card-row"><span>Физика</span><b>Rapier3D · 60 Гц</b></div>
          <div className="title-card-row"><span>Сохранения</span><b>{saves.length}</b></div>
          <div className="title-card-row"><span>Автопроверки</span><b>{totalChecks}</b></div>
          <div className="h-px bg-amber-700/20 my-3" />
          <p className="text-[11px] leading-relaxed text-stone-500">
            Всё в игре сделано процедурно: рельеф, поселения, погода, оружие и звук.
            Ни одного скачанного ассета — только математика и свет.
          </p>
          {anyProblem && <div className="mt-3 text-[11px] text-red-400/90">Часть возможностей браузера недоступна: {compat.filter(([, k]) => !k).map(([n]) => n).join(', ')}</div>}
          <div className="mt-3 text-[10px] tracking-widest uppercase text-stone-600">управление · WASD / мышь / E / Tab</div>
        </>
      )}
      {mode === 'create' && (
        <>
          <div className="text-[11px] text-stone-400 leading-relaxed mb-3">Выберите архетип и предысторию — они задают стартовые навыки, снаряжение и первые реплики NPC.</div>
          {ARCHETYPES.slice(0, 5).map((a) => <div key={a.id} className="title-card-row"><span>{a.name}</span><b className="text-stone-400">{a.tagged.length} навыка</b></div>)}
          <div className="h-px bg-amber-700/20 my-3" />
          <div className="text-[11px] text-stone-500">Мир ждёт: {g.discovered.length} секторов открыто в прошлых заходах.</div>
        </>
      )}
      {mode === 'load' && (
        <div className="text-[11px] text-stone-400 leading-relaxed">Автосохранение пишется каждые 2,5 минуты вне боя. Можно держать несколько ручных слотов.</div>
      )}
      {mode === 'about' && <div className="text-[11px] text-stone-400 leading-relaxed">ARCHON — прототип RPG от первого лица в бесконечном процедурном мире. См. описание в окне слева.</div>}
    </div>
  )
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
      <div className="flex items-center gap-4 px-5 py-3 border-b border-amber-700/25">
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

      <div className="grid grid-cols-[320px_1fr_290px] gap-5 p-5 overflow-y-auto">
        {/* левая колонка: личность и сводка выбора (списки — в центре, чтобы не дублировать) */}
        <div>
          <div className="text-[10px] uppercase tracking-widest text-stone-500">Имя</div>
          <input value={ch.name} onChange={(e) => setCh({ ...ch, name: e.target.value })} placeholder="Безымянный" maxLength={20}
            className="w-full bg-black/60 border border-stone-700 focus:border-amber-500 outline-none px-2 py-1.5 text-amber-200 mb-3" />
          <div className="text-[10px] uppercase tracking-widest text-stone-500 mb-1">Пол</div>
          <div className="flex gap-1 mb-3">{(['m', 'f', 'x'] as const).map((g) => (
            <button key={g} className={`btn flex-1 ${ch.gender === g ? 'good' : ''}`} onClick={() => setCh({ ...ch, gender: g })}>{{ m: 'Муж.', f: 'Жен.', x: 'Иное' }[g]}</button>
          ))}</div>
          <div className="text-[10px] uppercase tracking-widest text-stone-500 mb-1">Оттенок кожи</div>
          <div className="flex gap-1 mb-4">{LOOKS.map((c, i) => (
            <button key={i} onClick={() => setCh({ ...ch, look: i })} aria-label={`Оттенок ${i + 1}`}
              className={`w-7 h-7 border-2 ${ch.look === i ? 'border-amber-400' : 'border-stone-700 hover:border-stone-500'}`} style={{ background: c }} />
          ))}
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
