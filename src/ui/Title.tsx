// Титульный экран: иллюстрированная панорама и рабочий интерфейс.
// TitleBackdrop остаётся резервом при ошибке загрузки изображения.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useGame } from '../game/store'
import { engine } from '../engine/engine'
import { listSaves, type SaveMeta } from '../engine/saves'
import { SettingsTab } from './Menu'
import { CharacterCreate } from './CharacterCreate'

const titleRuins = new URL('../assets/title-ruins.webp', import.meta.url).href

type Mode = 'menu' | 'create' | 'load' | 'about' | 'settings' | 'controls'

export function Title({ ready }: { ready: boolean }) {
  const screen = useGame((s) => s.screen)
  const titleReady = useGame((s) => s.titleReady)
  const quality = useGame((s) => s.settings.quality)
  const [mode, setMode] = useState<Mode>('menu')
  const [saves, setSaves] = useState<SaveMeta[]>([])
  const [sel, setSel] = useState(0)
  const [artReady, setArtReady] = useState(false)
  useEffect(() => {
    engine.titleArtVisible = screen === 'title' && artReady
    return () => { engine.titleArtVisible = false }
  }, [screen, artReady])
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
  const saveHint = lastSave ? (/ур\./i.test(lastSave.label) ? lastSave.label : `${lastSave.label} · ур. ${lastSave.level}`) : 'Нет сохранённого путешествия'
  const rows = useMemo(() => [
    { code: 'KeyN', need: ready, act: () => setMode('create') },
    { code: 'KeyC', need: ready && !!lastSave, act: () => lastSave && engine.loadGame(lastSave.slot) },
    { code: 'KeyL', need: ready && !!saves.length, act: () => setMode('load') },
    { code: 'KeyO', need: true, act: () => setMode('settings') },
    { code: 'KeyH', need: true, act: () => setMode('controls') },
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
  const selectionHint = [
    'ПРИЁМНАЯ-9 / СЕКТОР 07 · АЛЬФА 01',
    saveHint,
    saves.length ? `Доступно сохранений: ${saves.length}` : 'Архив сохранений пуст',
    `Графика: ${qualityName(quality)}`, 'Клавиатура, мышь и основные действия', 'Мир и возможности ARCHON',
  ][sel]
  const dialogName = { menu: '', create: 'Новая игра', load: 'Загрузка', settings: 'Настройки', about: 'О проекте', controls: 'Управление' }[mode]
  return (
    <div className="fixed inset-0 z-20 title-root">
      <img className={`title-art ${artReady ? 'is-ready' : ''}`} src={titleRuins} alt="" aria-hidden="true" fetchPriority="high" decoding="async" onLoad={() => setArtReady(true)} onError={() => setArtReady(false)} />
      <div className="title-grade" aria-hidden="true" /><div className="title-grain" aria-hidden="true" /><div className="title-vignette" aria-hidden="true" />
      <div className="title-frame" aria-hidden="true"><span /><span /><span /><span /></div>
      <div className="title-shell" inert={mode !== 'menu'}>
        <header className="title-header title-fade">
          <div className="title-wordmark"><span className="title-dot" data-state={ready ? 'ok' : 'busy'} />ПОСТЦИВИЛИЗАЦИОННАЯ RPG</div>
          <div className="title-status" role="status">{ready ? 'УЗЕЛ СВЯЗИ · КАНАЛ 7' : 'ЗАПУСК СИСТЕМЫ…'}</div>
        </header>
        <main className="title-main">
          <section className="title-content title-rise" aria-label="Добро пожаловать в ARCHON">
            <h1 className="title-name">ARCHON</h1>
            <p className="title-tagline"><span aria-hidden="true" />Мир, который можно зачистить</p>
            <p className="title-intro">Процедурный мир · Свобода выбора · Физика Rapier</p>
            <nav ref={nav} className="title-menu" aria-label="Главное меню">
              <MenuRow i={0} hotkey="N" label={ready ? 'Новая игра' : 'Подготовка мира…'} hint={ready ? 'Начать новое путешествие' : 'Инициализация физики и мира'} focused={sel === 0} disabled={!ready} onFocus={() => setSel(0)} onClick={rows[0].act} />
              <MenuRow i={1} hotkey="C" label="Продолжить" hint={saveHint} focused={sel === 1} disabled={!ready || !lastSave} onFocus={() => setSel(1)} onClick={rows[1].act} />
              <MenuRow i={2} hotkey="L" label="Загрузить игру" hint={saves.length ? `Доступно сохранений: ${saves.length}` : 'Архив сохранений пуст'} focused={sel === 2} disabled={!ready || !saves.length} onFocus={() => setSel(2)} onClick={rows[2].act} />
              <MenuRow i={3} hotkey="O" label="Настройки" hint={`Графика: ${qualityName(quality)}`} focused={sel === 3} onFocus={() => setSel(3)} onClick={rows[3].act} />
              <MenuRow i={4} hotkey="H" label="Управление" hint="Клавиатура, мышь и основные действия" focused={sel === 4} onFocus={() => setSel(4)} onClick={rows[4].act} />
              <MenuRow i={5} hotkey="A" label="О проекте" hint="Мир и возможности ARCHON" focused={sel === 5} onFocus={() => setSel(5)} onClick={rows[5].act} />
            </nav>
            <div className="title-menu-context" aria-hidden="true">{selectionHint}</div>
          </section>
        </main>
        <footer className="title-footer">
          <div className="title-footer-system"><span>РЕНДЕР WEBGL2 <b>✓</b> · ЛОКАЛЬНЫЕ СОХРАНЕНИЯ</span><span>{titleReady ? 'ПРОТОТИП / ПО ТУ СТОРОНУ СТЕН' : 'ПОДГОТОВКА ПАНОРАМЫ…'}</span></div>
          <div className="title-keyboard-hint"><kbd>↑</kbd><kbd>↓</kbd> выбор <span>·</span> <kbd>Enter</kbd> подтвердить</div>
        </footer>
      </div>
      {mode !== 'menu' && (
        <div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label={dialogName} className="absolute inset-0 z-30 flex items-center justify-center title-modal-bg">
          {mode === 'create' && <CharacterCreate onBack={back} />}
          {mode === 'load' && <div className="panel p-5 w-[640px] max-h-[80vh] overflow-y-auto"><div className="flex justify-between items-center mb-3"><h2 className="panel-t">Загрузка</h2><button className="btn" onClick={back}>← Назад</button></div>{saves.map((m) => <div key={m.slot} className="flex items-center gap-3 border border-stone-800 p-2 mb-1"><div className="flex-1 text-sm">{m.slot === 'auto' ? 'Автосохранение' : m.slot}<div className="text-[11px] text-stone-400">{m.label} · {new Date(m.ts).toLocaleString('ru-RU')}</div></div><button className="btn good" onClick={() => engine.loadGame(m.slot)}>Загрузить</button></div>)}</div>}
          {mode === 'settings' && <div className="panel p-5 w-[860px] max-h-[86vh] overflow-y-auto"><div className="flex justify-between items-center mb-3"><h2 className="panel-t">Настройки</h2><button className="btn" onClick={back}>← Назад</button></div><SettingsTab /></div>}
          {mode === 'controls' && <Controls onBack={back} />}
          {mode === 'about' && <About onBack={back} />}
        </div>
      )}
    </div>
  )
}

const qualityName = (q: string) => ({ low: 'низкое', medium: 'среднее', high: 'высокое', ultra: 'ультра' }[q] ?? q)
function MenuRow({ i, hotkey, label, hint, focused, disabled, onClick, onFocus }: {
  i: number; hotkey: string; label: string; hint?: string; focused?: boolean; disabled?: boolean; onClick: () => void; onFocus: () => void
}) {
  return <button type="button" className={`title-row ${focused ? 'is-focused' : ''}`} aria-label={label} aria-keyshortcuts={hotkey} title={hint} aria-describedby={hint ? `title-hint-${i}` : undefined} disabled={disabled} onClick={onClick} onFocus={onFocus} onPointerEnter={() => { if (!disabled) onFocus() }}>
    <span className="title-row-number" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span><span className="title-row-copy"><span className="title-row-label">{label}</span>{hint && <span id={`title-hint-${i}`} className="title-row-hint">{hint}</span>}</span><kbd className="title-row-key" aria-hidden="true">{hotkey}</kbd>
  </button>
}

function About({ onBack }: { onBack: () => void }) {
  return (
    <div className="panel p-6 w-[860px] max-h-[86vh] overflow-y-auto text-sm leading-relaxed text-stone-300">
      <div className="flex justify-between items-center mb-3">
        <div className="panel-t">ARCHON — о проекте</div>
        <button className="btn" onClick={onBack}>← Назад</button>
      </div>
      <p className="mb-3">Мир не умер — он перестал принадлежать людям. Вы — в бесконечном процедурном мире, где технологическое наследие цивилизации продолжает работать без хозяев. Исследуйте, говорите, торгуйте, взламывайте, воруйте, сражайтесь — или обойдите всё стороной.</p>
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

function Controls({ onBack }: { onBack: () => void }) {
  return <div className="panel p-6 w-[860px] max-h-[86vh] overflow-y-auto text-sm leading-relaxed text-stone-300">
    <div className="flex justify-between items-center mb-5"><h2 className="panel-t">Управление</h2><button className="btn" onClick={onBack}>← Назад</button></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5 text-xs mb-3 text-stone-400">
        <div>WASD — движение · Shift — бег · Ctrl — присесть · Space — прыжок</div><div>E — взаимодействие · F — схватить объект (физика) · ЛКМ — бросить</div>
        <div>ЛКМ — огонь · ПКМ — прицел · R — перезарядка · G — граната</div><div>Q — тактический режим · V — часть тела · 1–8 — быстрые слоты</div>
        <div>I — инвентарь · C — персонаж · M — карта · J — задания · Tab — меню</div><div>L — фонарь · H — убрать оружие · Esc — пауза</div>
      </div>
    <p className="text-xs text-stone-400">В меню: ↑ ↓ — выбор · Enter — подтвердить · Esc — назад. Горячие клавиши указаны справа от пунктов.</p>
  </div>
}
