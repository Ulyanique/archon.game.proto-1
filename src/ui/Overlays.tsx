import { useEffect, useMemo, useState } from 'react'
import { useGame } from '../game/store'
import { choiceViews, currentNode, nodeText, chooseDialogue, closeDialogue, skillNow, shopStock, shopPrice, shopCash, buyItem, sellItem, applyEffects, hasPerk, setFlag, gainXp, extraSkill } from '../game/logic'
import { NPCS, TERMINALS, PROC_LOGS, SHOPS, type TermDef, type TermEntry } from '../game/story'
import { ITEMS } from '../game/data'
import { rollCheck, SKILLS } from '../game/rules'
import { engine } from '../engine/engine'
import { dailyJobs, jobProgress, jobState, acceptJob, claimJob, canClaim, jobRewardLine, scoutHint } from '../game/jobs'
import { SystemTab } from './Menu'

// ───────────────────────── Диалог ─────────────────────────
export function DialogueUI() {
  const dlg = useGame((s) => s.dialogue)
  useGame((s) => s.flags); useGame((s) => s.inventory); useGame((s) => s.money)
  const node = currentNode(); const views = choiceViews(); const hist = dlg?.history ?? []
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const n = +e.key
      if (n >= 1 && n <= views.length) { const v = views[n - 1]; if (!v.disabled) chooseDialogue(v.idx) }
    }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  })
  if (!dlg || !node) return null
  const npc = NPCS[dlg.npc]
  const name = node.who ?? npc?.name ?? dlg.npc
  return (
    <div className="fixed inset-x-0 bottom-0 flex justify-center pointer-events-auto p-4 bg-gradient-to-t from-black/90 via-black/50 to-transparent pt-24">
      <div className="panel w-full max-w-4xl p-4">
        <div className="flex items-baseline gap-3 mb-2"><div className="text-xl text-amber-300">{name}</div>{npc && <div className="text-xs text-stone-500 uppercase tracking-widest">{npc.role}</div>}</div>
        {dlg.lastCheck && <div className="text-[11px] text-sky-300 mb-1 font-mono">{dlg.lastCheck}</div>}
        {hist.length > 0 && (
          <details className="mb-2 text-[11px] text-stone-400">
            <summary className="cursor-pointer select-none text-stone-500 hover:text-amber-400">История разговора ({Math.floor(hist.length / 2)})</summary>
            <div className="max-h-28 overflow-y-auto mt-1 space-y-0.5 border-l border-stone-700 pl-2">
              {hist.map((h, i) => <div key={i}><span className={h.name === 'Вы' ? 'text-green-400/80' : 'text-amber-500/80'}>{h.name}: </span>{h.text}</div>)}
            </div>
          </details>
        )}
        <div className="text-[15px] leading-relaxed text-stone-200 mb-3 min-h-[60px]">{nodeText(node)}</div>
        <div className="space-y-1">
          {views.map((v, i) => (
            <button key={v.idx} disabled={v.disabled} onClick={() => chooseDialogue(v.idx)} className={`row w-full text-left px-3 py-1.5 text-sm border border-transparent hover:border-amber-600/40 disabled:opacity-40 ${v.choice.cls === 'lie' ? 'text-violet-300' : v.choice.cls === 'threat' ? 'text-red-300' : v.choice.cls === 'tech' ? 'text-sky-300' : v.choice.cls === 'bribe' ? 'text-yellow-300' : v.choice.cls === 'speech' ? 'text-green-300' : 'text-stone-200'}`}>
              <span className="text-amber-500 mr-2">{i + 1}.</span>{v.label}
              {v.tag && <span className="ml-2 text-[10px] text-amber-400/80 border border-amber-700/50 px-1">[{v.tag}]</span>}
              {v.req && <span className="ml-2 text-[10px] text-stone-500">нужно: {v.req}</span>}
            </button>
          ))}
        </div>
        <div className="text-[10px] text-stone-600 mt-2 flex justify-between"><span>Цифры — выбор реплики · Esc — прервать</span><button className="underline" onClick={() => { closeDialogue(); engine.lock() }}>Закончить разговор</button></div>
      </div>
    </div>
  )
}

// ───────────────────────── Магазин ─────────────────────────
export function ShopUI() {
  const shop = useGame((s) => s.shop)!
  const s = useGame()
  const def = SHOPS[shop.id]
  const stock = shopStock(shop.id)
  const [onlyJunk, setOnlyJunk] = useState(false)
  const cash = shopCash(shop.id)
  const sellable = Object.keys(s.inventory).filter((i) => ITEMS[i] && !ITEMS[i].quest && ITEMS[i].value > 0 && s.inventory[i] > 0)
  // «мусор» — расходники, компоненты и еда, которые не надеты и не заряжены в слоты
  const isJunk = (i: string) => !['weapon', 'armor', 'clothes'].includes(ITEMS[i].cat) && i !== s.equipped.weapon && i !== s.equipped.armor && !s.quick.includes(i)
  const my = sellable.filter((i) => !onlyJunk || isJunk(i))
  const junkValue = sellable.filter(isJunk).reduce((acc, i) => acc + shopPrice(shop.id, i, false) * s.inventory[i], 0)
  const scarce = Object.entries(s.economy).filter(([, v]) => Math.abs(v) > 0.08)
  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center pointer-events-auto p-6">
      <div className="panel w-full max-w-[1100px] h-[640px] flex flex-col p-4">
        <div className="flex justify-between items-baseline mb-2"><div className="text-lg text-amber-300">{def.name}</div>
          <div className="flex gap-4 text-sm"><span className="text-amber-400">Ваши кредиты: {s.money}</span>
            <span className={cash <= 0 ? 'text-red-400' : cash < 100 ? 'text-amber-500' : 'text-stone-400'}>Касса: {cash === Infinity ? '∞' : cash} кр.</span></div></div>
        <div className="text-[11px] text-stone-500 mb-2">Цены зависят от дефицита, ваших навыков торговли и репутации. Касса торговца ограничивает, сколько он может выкупить; она пополняется от ваших покупок и растёт со временем. {scarce.length > 0 && 'Рынок: ' + scarce.map(([k, v]) => `${({ energy: 'энергия', food: 'еда', water: 'вода', metal: 'металл', electronics: 'электроника', medical: 'медицина' } as any)[k]} ${v > 0 ? '▲' : '▼'}`).join(' · ')}</div>
        <div className="grid grid-cols-2 gap-4 flex-1 min-h-0">
          <div className="overflow-y-auto"><div className="panel-t mb-1">Товары</div>
            {Object.entries(stock).filter(([, n]) => n > 0).map(([id, n]) => (
              <div key={id} className="row flex items-center gap-2 px-2 py-1 text-xs"><div className="flex-1"><div>{ITEMS[id].name} <span className="text-stone-500">×{n}</span></div><div className="text-[10px] text-stone-600">{ITEMS[id].desc.slice(0, 70)}</div></div><div className="text-amber-300 w-14 text-right">{shopPrice(shop.id, id, true)}</div><button className="btn good" disabled={s.money < shopPrice(shop.id, id, true)} onClick={() => buyItem(shop.id, id, 1)}>Купить</button></div>
            ))}
          </div>
          <div className="overflow-y-auto"><div className="panel-t mb-1 flex items-center justify-between"><span>Ваши вещи</span>
            <span className="flex gap-1"><button className={`btn text-[10px] ${onlyJunk ? 'good' : ''}`} onClick={() => setOnlyJunk((v) => !v)}>только мусор</button>
            <button className="btn text-[10px]" disabled={cash <= 0 || junkValue <= 0} onClick={() => { for (const i of sellable.filter(isJunk)) sellItem(shop.id, i, s.inventory[i]) }}>продать мусор ({junkValue} кр.)</button></span></div>
            {my.map((id) => {
              const unit = shopPrice(shop.id, id, false)
              const have = s.inventory[id]
              return (
              <div key={id} className="row flex items-center gap-2 px-2 py-1 text-xs"><div className="flex-1 truncate">{ITEMS[id].name} <span className="text-stone-500">×{have}</span>{isJunk(id) && <span className="ml-1 text-[9px] text-stone-600">мусор</span>}</div><div className="text-green-300 w-12 text-right">{unit}</div>
                <button className="btn" disabled={cash < unit} onClick={() => sellItem(shop.id, id, 1)}>1</button>
                <button className="btn" disabled={cash < unit} onClick={() => sellItem(shop.id, id, have)}>всё</button></div>
              )
            })}
            {!my.length && <div className="text-[11px] text-stone-600 px-2 py-1">Нечего продавать{onlyJunk ? ' — мусора нет' : ''}.</div>}
          </div>
        </div>
        <div className="mt-2 text-right"><button className="btn" onClick={() => engine.closeUI()}>Закрыть (Esc)</button></div>
      </div>
    </div>
  )
}

// ───────────────────────── Терминал ─────────────────────────
const HACK_WORDS = ['СИГНАЛ', 'КОНТУР', 'ДОСТУП', 'ПРОТОН', 'ПАРОЛЬ', 'МОДУЛЬ', 'РАДИУС', 'ФИЛЬТР', 'СЕКТОР', 'ТУРБИН', 'ЗАПРОС', 'ПРИКАЗ', 'ПЕЧАТЬ', 'БЛАНКИ']
function getTerm(id: string): TermDef {
  if (TERMINALS[id]) return TERMINALS[id]
  if (id.startsWith('proc:')) {
    const [, a, b] = id.split(':').map(Number) as any
    const e = [PROC_LOGS[a % PROC_LOGS.length], PROC_LOGS[b % PROC_LOGS.length]]
    return { title: 'СЛУЖЕБНЫЙ ТЕРМИНАЛ', header: 'Локальный узел · журнал событий', entries: e.map((x, i) => ({ id: 'p' + i, title: x[0], body: x[1] })).concat([{ id: 'p9', title: 'Координаты соседних объектов', body: 'Данные карты синхронизированы. Узлы ближайших сайтов отмечены на карте.' }]) }
  }
  return { title: 'ТЕРМИНАЛ', header: 'Нет данных', entries: [{ id: 'x', title: 'Журнал', body: 'Пусто. Или так задумано.' }] }
}

function HackGame({ id, def, onWin, onClose }: { id: string; def: TermDef; onWin: () => void; onClose: () => void }) {
  const hacking = skillNow('hacking')
  const n = Math.min(12, 6 + Math.floor((def.hack ?? 30) / 15))
  const game = useMemo(() => {
    const words = [...HACK_WORDS].sort(() => Math.random() - 0.5).slice(0, n)
    return { words, answer: words[Math.floor(Math.random() * words.length)] }
  }, [id, n])
  const maxAtt = 3 + Math.floor(hacking / 40) + (hasPerk('techgenius') ? 2 : 0)
  const [att, setAtt] = useState(maxAtt)
  const [hist, setHist] = useState<string[]>([])
  const [dud, setDud] = useState<string[]>([])
  const [lock, setLock] = useState(0)
  useEffect(() => { if (lock > 0) { const t = setTimeout(() => setLock(lock - 1), 1000); return () => clearTimeout(t) } }, [lock])
  const pick = (w: string) => {
    if (lock > 0 || dud.includes(w)) return
    if (w === game.answer) { gainXp(50); onWin(); return }
    const like = [...w].filter((c, i) => c === game.answer[i]).length
    setHist((h) => [...h, `> ${w}  СОВПАДЕНИЕ ${like}/6`]); setAtt(att - 1)
    if (att - 1 <= 0) { setHist((h) => [...h, '> ТЕРМИНАЛ ЗАБЛОКИРОВАН (20 с)']); setLock(20); setAtt(maxAtt) }
  }
  const removeDud = () => { const cand = game.words.filter((w) => w !== game.answer && !dud.includes(w)); if (cand.length) setDud([...dud, cand[Math.floor(Math.random() * cand.length)]]) }
  const diffTooHigh = hacking < (def.hack ?? 0) - 30
  return (
    <div>
      <div className="text-lg mb-1">ДОСТУП ЗАЩИЩЁН. Требуется авторизация.</div>
      <div className="text-xs opacity-70 mb-3">Выберите пароль среди вариантов. Система показывает число совпадающих позиций. Попыток: {att}/{maxAtt}. Взлом: {hacking}.</div>
      {diffTooHigh ? <div className="text-red-400">СИСТЕМА ТРЕБУЕТ ВЗЛОМ ≥ {(def.hack ?? 0) - 30}. Попробуйте другой способ проникновения.</div> : (
        <div className="grid grid-cols-[1fr_1fr] gap-6">
          <div className="grid grid-cols-3 gap-2">{game.words.map((w) => <button key={w} disabled={lock > 0 || dud.includes(w)} onClick={() => pick(w)} className="border border-green-700/60 py-2 hover:bg-green-400/20 disabled:opacity-30 tracking-widest">{dud.includes(w) ? '......' : w}</button>)}</div>
          <div className="font-mono text-sm space-y-1"><div>{hist.map((h, i) => <div key={i}>{h}</div>)}</div>{lock > 0 && <div className="text-red-400">Блокировка: {lock}</div>}
            {hacking >= 50 && <button className="border border-green-700/60 px-2 py-1 text-xs mt-2" onClick={removeDud}>[ убрать ложный вариант ]</button>}</div>
        </div>
      )}
      <button className="mt-6 border border-green-700/60 px-3 py-1 text-xs" onClick={onClose}>[ ОТКЛЮЧИТЬСЯ ]</button>
    </div>
  )
}

export function TerminalUI() {
  const id = useGame((s) => s.terminal!.id)
  const hacked = useGame((s) => s.hacked)
  const s = useGame()
  const def = getTerm(id)
  const [sel, setSel] = useState<string | null>(def.entries[0]?.id ?? null)
  const needHack = def.hack && !hacked[id]
  const entry = def.entries.find((e) => e.id === sel)
  const unlocked = (e: TermEntry) => !e.need || skillNow(e.need[0]) >= e.need[1] || skillNow('science') >= e.need[1] + 10 || skillNow('hacking') >= e.need[1] + 10
  const open = (e: TermEntry) => {
    setSel(e.id)
    if (unlocked(e) && e.eff && !s.flags['read:' + id + ':' + e.id]) { setFlag('read:' + id + ':' + e.id, true); applyEffects(e.eff) }
  }
  const runAction = (a: NonNullable<TermDef['actions']>[number]) => {
    if (a.check) {
      const r = rollCheck(s.character, a.check.skill, a.check.diff, extraSkill(a.check.skill))
      s.note(`${SKILLS.find((k) => k.id === a.check!.skill)!.name} (${a.check.diff}): ${r.total} — ${r.result === 'success' ? 'успех' : r.result === 'partial' ? 'частично' : 'провал'}`, r.result === 'success' ? 'good' : 'bad')
      if (r.result !== 'success') return
    }
    applyEffects(a.eff); if (a.msg) s.note(a.msg, 'good')
    if (a.eff.some((e) => e.t === 'terminal')) return
    if (a.eff.some((e) => e.t === 'flag' && e.k === 'archive_open')) engine.closeUI()
  }
  return (
    <div className="fixed inset-0 bg-black/85 flex items-center justify-center pointer-events-auto p-6">
      <div className="crt border-2 border-green-800/70 w-full max-w-[1100px] h-[640px] p-5 flex flex-col font-mono relative overflow-hidden">
        <div className="scan" style={{ position: 'absolute' }} />
        <div className="flex justify-between border-b border-green-700/50 pb-2 mb-3"><div><div className="text-lg tracking-widest">{def.title}</div><div className="text-xs opacity-60">{def.header}</div></div><button className="text-xs border border-green-700/60 px-3" onClick={() => engine.closeUI()}>[ ESC ]</button></div>
        {needHack ? <HackGame id={id} def={def} onWin={() => { useGame.setState({ hacked: { ...useGame.getState().hacked, [id]: true } }); s.note('Доступ получен', 'good') }} onClose={() => engine.closeUI()} /> : (
          <div className="grid grid-cols-[300px_1fr] gap-4 flex-1 min-h-0">
            <div className="overflow-y-auto border-r border-green-800/40 pr-2">
              {def.entries.map((e) => <div key={e.id} onClick={() => open(e)} className={`px-2 py-1.5 cursor-pointer text-sm hover:bg-green-400/10 ${sel === e.id ? 't-sel' : ''}`}>{unlocked(e) ? '▸' : '▪'} {e.title}{!unlocked(e) && <span className="text-red-400 text-[10px]"> зашифр.</span>}</div>)}
              {def.actions && <div className="mt-4 border-t border-green-800/40 pt-2">{def.actions.filter((a) => !a.if || (a.if.not ? !s.flags[a.if.not] : true)).map((a, i) => <button key={i} onClick={() => runAction(a)} className="block w-full text-left border border-green-600/60 px-2 py-1.5 text-xs mb-2 hover:bg-green-400/20">⏵ {a.label}</button>)}</div>}
            </div>
            <div className="overflow-y-auto whitespace-pre-wrap text-[15px] leading-relaxed">
              {entry ? (unlocked(entry) ? entry.body : <span className="text-red-400">{entry.locked ?? 'ДОСТУП ОГРАНИЧЕН.'}</span>) : 'Выберите запись.'}
            </div>
          </div>
        )}
        <div className="text-[10px] opacity-50 mt-2">Взлом: {skillNow('hacking')} · Наука: {skillNow('science')} · Электроника: {skillNow('electronics')}</div>
      </div>
    </div>
  )
}

// ───────────────────────── Пауза и смерть ─────────────────────────
export function PauseUI() {
  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center pointer-events-auto p-6">
      <div className="panel w-full max-w-[1100px] max-h-[760px] h-full p-5 flex flex-col">
        <div className="flex items-center gap-3 mb-3"><div className="text-2xl text-amber-300 tracking-[.3em]">ПАУЗА</div><div className="flex-1" />
          <button className="btn good" onClick={() => engine.resume()}>Продолжить</button></div>
        <div className="flex-1 overflow-hidden"><SystemTab pause /></div>
      </div>
    </div>
  )
}

export function DeathUI() {
  const stats = useGame((s) => s.stats)
  return (
    <div className="fixed inset-0 bg-black/85 flex flex-col items-center justify-center pointer-events-auto text-center">
      <div className="text-5xl text-red-500 tracking-[.4em] mb-4 glitch">ВЫ ПОГИБЛИ</div>
      <div className="text-stone-400 text-sm mb-6 max-w-lg">Мир не заметил. Он продолжил считать. Побед: {stats.kills} · мирных решений: {stats.peaceful} · секретов: {stats.secrets}</div>
      <div className="flex gap-2"><button className="btn good" onClick={() => engine.loadGame('auto')}>Загрузить автосохранение</button><button className="btn" onClick={() => engine.loadGame('slot1')}>Слот 1</button><button className="btn" onClick={() => engine.quitToTitle()}>В главное меню</button></div>
    </div>
  )
}

// ───────────────────────── Доска работ ─────────────────────────
export function JobsUI() {
  const open = useGame((s) => s.jobsOpen)
  useGame((s) => s.flags); useGame((s) => s.stats); useGame((s) => s.inventory)
  if (!open) return null
  const jobs = dailyJobs()
  const st = jobState()
  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center pointer-events-auto p-6">
      <div className="panel w-full max-w-[900px] max-h-[640px] flex flex-col p-4">
        <div className="flex justify-between items-baseline mb-1">
          <div className="text-lg text-amber-300">Доска работ · Приёмная-9</div>
          <div className="text-[11px] text-stone-500">заказы обновляются каждый игровой день</div>
        </div>
        <div className="text-[11px] text-stone-500 mb-3">Боллард и Оскар вывешивают то, за что платят сейчас. Заказы можно брать все сразу; награда — кредиты, опыт и репутация поселенцев.</div>
        <div className="flex-1 overflow-y-auto space-y-2">
          {jobs.map((def) => {
            const accepted = st[def.id] !== undefined
            const prog = jobProgress(def)
            const ready = canClaim(def)
            return (
              <div key={def.id} className={`border p-2 ${ready ? 'border-green-700/60 bg-green-900/10' : accepted ? 'border-amber-700/40' : 'border-stone-800'}`}>
                <div className="flex items-baseline gap-2">
                  <div className="text-sm text-amber-200 flex-1">{def.title}</div>
                  <div className="text-[10px] text-stone-500 uppercase tracking-widest">{def.kind === 'hunt' ? 'зачистка' : def.kind === 'gather' ? 'сбор' : 'разведка'}</div>
                </div>
                <div className="text-[11px] text-stone-400 mt-0.5">{def.desc}</div>
                {def.kind === 'scout' && !ready && <div className="text-[10px] text-stone-600 mt-0.5">{scoutHint(def.target)}</div>}
                <div className="flex items-center gap-3 mt-1.5">
                  <div className="text-[11px] text-green-300 flex-1">{jobRewardLine(def)}</div>
                  {accepted && <div className="text-[11px] text-stone-300">прогресс {prog}/{def.need}</div>}
                  {!accepted && <button className="btn" onClick={() => acceptJob(def)}>Взять заказ</button>}
                  {accepted && <button className={`btn ${ready ? 'good' : ''}`} disabled={!ready} onClick={() => claimJob(def)}>{ready ? 'Сдать' : 'не готово'}</button>}
                </div>
              </div>
            )
          })}
        </div>
        <div className="mt-2 text-right"><button className="btn" onClick={() => { useGame.setState({ jobsOpen: false }); engine.lock() }}>Закрыть (Esc)</button></div>
      </div>
    </div>
  )
}
