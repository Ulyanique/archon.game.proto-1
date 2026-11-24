import { useEffect, useState } from 'react'
import { useGame, newCharacter } from '../game/store'
import { ARCHETYPES, BACKGROUNDS, SKILLS, SPECIAL_INFO, derived, skillValue, type Character, type SkillId, type SpecialKey } from '../game/rules'
import { engine } from '../engine/engine'
import { listSaves, type SaveMeta } from '../engine/saves'
import { Tag } from './kit'

const LOOKS = ['#c8a088', '#a8805a', '#6a4a38', '#d8c0a8', '#8a9a8a', '#9a7ac0']

export function Title({ ready }: { ready: boolean }) {
  const screen = useGame((s) => s.screen)
  const [mode, setMode] = useState<'menu' | 'create' | 'load' | 'about'>('menu')
  const [saves, setSaves] = useState<SaveMeta[]>([])
  useEffect(() => { if (screen === 'title') { setMode('menu'); listSaves().then(setSaves) } }, [screen])
  const compat = [
    ['WebGL2', engine.gl2], ['Pointer Lock', 'pointerLockElement' in document], ['Web Audio', !!(window.AudioContext || (window as any).webkitAudioContext)], ['IndexedDB', typeof indexedDB !== 'undefined'],
  ] as [string, boolean][]
  if (screen === 'game') return null
  return (
    <div className="fixed inset-0 z-20 overflow-hidden" style={{ background: 'radial-gradient(ellipse at 50% 120%, #3a2a14 0%, #0d0f0e 55%, #050607 100%)' }}>
      <svg className="absolute inset-0 w-full h-full opacity-60" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d9962b" stopOpacity="0.0" /><stop offset="1" stopColor="#d9962b" stopOpacity="0.5" /></linearGradient></defs>
        <ellipse cx="800" cy="260" rx="760" ry="120" fill="none" stroke="#d9962b" strokeOpacity="0.35" strokeWidth="5" transform="rotate(-8 800 260)" />
        <g fill="#0a0b0b" stroke="#222" strokeWidth="1">
          <rect x="120" y="500" width="90" height="400" /><rect x="230" y="420" width="60" height="480" /><rect x="1180" y="380" width="120" height="520" /><rect x="1330" y="520" width="80" height="380" />
          <polygon points="620,900 700,300 760,300 840,900" /><rect x="880" y="560" width="200" height="340" /><rect x="40" y="620" width="60" height="280" /><rect x="1450" y="600" width="100" height="300" />
        </g>
        {Array.from({ length: 40 }).map((_, i) => <rect key={i} x={130 + ((i * 97) % 1400)} y={430 + ((i * 53) % 400)} width="3" height="6" fill="#ffb050" opacity={0.3 + ((i * 7) % 5) / 10} />)}
        <rect width="1600" height="900" fill="url(#g)" />
      </svg>
      <div className="vignette" /><div className="scan" />
      <div className="relative h-full flex flex-col items-center justify-center">
        {mode === 'menu' && (
          <>
            <div className="glitch text-[84px] font-black tracking-[.35em] text-amber-400 leading-none pl-[.35em]">ARCHON</div>
            <div className="text-xs tracking-[.5em] text-stone-400 mt-3 mb-10 uppercase">RPG от первого лица · бесконечный мир · честная физика</div>
            <div className="flex flex-col gap-2 w-72">
              <button className="btn good !py-3" disabled={!ready} onClick={() => setMode('create')}>{ready ? 'Новая игра' : 'Загрузка физики…'}</button>
              <button className="btn !py-3" disabled={!ready || !saves.length} onClick={() => setMode('load')}>Продолжить / загрузить</button>
              <button className="btn !py-3" onClick={() => setMode('about')}>О проекте и управление</button>
            </div>
            <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-4 text-[10px] text-stone-500">{compat.map(([n, ok]) => <span key={n} className={ok ? 'text-green-600' : 'text-red-500'}>{ok ? '✓' : '✗'} {n}</span>)}<span>{(navigator as any).gpu ? 'WebGPU обнаружен (используется WebGL2)' : 'WebGPU недоступен'}</span></div>
          </>
        )}
        {mode === 'create' && <Create onBack={() => setMode('menu')} />}
        {mode === 'load' && (
          <div className="panel p-5 w-[640px]"><div className="panel-t mb-3">Загрузка</div>
            {saves.map((m) => <div key={m.slot} className="flex items-center gap-3 border border-stone-800 p-2 mb-1"><div className="flex-1 text-sm">{m.slot === 'auto' ? 'Автосохранение' : m.slot}<div className="text-[11px] text-stone-500">{m.label} · {new Date(m.ts).toLocaleString()}</div></div><button className="btn good" onClick={() => engine.loadGame(m.slot)}>Загрузить</button></div>)}
            <button className="btn mt-3" onClick={() => setMode('menu')}>← Назад</button></div>
        )}
        {mode === 'about' && (
          <div className="panel p-6 w-[820px] max-h-[80vh] overflow-y-auto text-sm leading-relaxed text-stone-300">
            <div className="panel-t mb-2">ARCHON — о проекте</div>
            <p className="mb-3">Мир не умер — он перестал принадлежать людям. Вы — в бесконечном процедурном мире, где технологическое наследие цивилизации продолжает работать без хозяев. Исследуйте, говорите, торгуйте, взламывайте, воруйте, сражайтесь — или обойдите всё стороной.</p>
            <div className="grid grid-cols-2 gap-x-6 text-xs mb-3 text-stone-400">
              <div>WASD — движение · Shift — бег · Ctrl — присесть · Space — прыжок</div><div>E — взаимодействие · F — схватить объект (физика) · ЛКМ — бросить</div>
              <div>ЛКМ — огонь · ПКМ — прицел · R — перезарядка · G — граната</div><div>Q — тактический режим · V — часть тела · 1–8 — быстрые слоты</div>
              <div>I — инвентарь · C — персонаж · M — карта · J — задания · Tab — меню</div><div>L — фонарь · H — убрать оружие · Esc — пауза</div>
            </div>
            <ul className="list-disc ml-5 space-y-1 text-xs text-stone-400">
              <li>Мир бесконечен: рельеф, поселения, бункеры, лагеря и мегаструктуры на горизонте генерируются из шума и загружаются чанками.</li>
              <li>Физика Rapier3D: рабочие баллистика (падение пули, скорость), гранаты, разрушаемые бочки, ящики, трупы. Тяжёлые объекты требуют Силы.</li>
              <li>Ящики можно ставить друг на друга — это один из путей в Объект К.</li>
              <li>Тактический режим замедляет время и позволяет целиться по частям тела за очки действий (AP).</li>
            </ul>
            <button className="btn mt-4" onClick={() => setMode('menu')}>← Назад</button>
          </div>
        )}
      </div>
    </div>
  )
}

function Create({ onBack }: { onBack: () => void }) {
  const [ch, setCh] = useState<Character>(() => ({ ...newCharacter(), name: '' }))
  const [arc, setArc] = useState('fighter')
  const archetype = ARCHETYPES.find((a) => a.id === arc)!
  const custom = arc === 'custom'
  const used = Object.values(ch.special).reduce((a, b) => a + b, 0)
  const free = 40 - used
  useEffect(() => { setCh((c) => ({ ...c, archetype: arc, special: { ...archetype.special }, tagged: [...archetype.tagged] })) }, [arc])
  const d = derived(ch)
  const adj = (k: SpecialKey, v: number) => { if (!custom) return; const n = ch.special[k] + v; if (n < 1 || n > 10 || (v > 0 && free <= 0)) return; setCh({ ...ch, special: { ...ch.special, [k]: n } }) }
  const tag = (id: SkillId) => { if (!custom) return; setCh((c) => ({ ...c, tagged: c.tagged.includes(id) ? c.tagged.filter((x) => x !== id) : c.tagged.length < 3 ? [...c.tagged, id] : c.tagged })) }
  const start = () => { const c = { ...ch, name: ch.name.trim() || 'Безымянный' }; engine.newGame(c); engine.lock() }
  return (
    <div className="panel p-5 w-[1180px] max-h-[92vh] overflow-y-auto">
      <div className="flex justify-between items-center mb-3"><div className="panel-t">Создание персонажа</div><button className="btn" onClick={onBack}>← Назад</button></div>
      <div className="grid grid-cols-[320px_1fr_300px] gap-5">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-stone-500">Имя</div>
          <input value={ch.name} onChange={(e) => setCh({ ...ch, name: e.target.value })} placeholder="Безымянный" maxLength={20} className="w-full bg-black/60 border border-stone-700 focus:border-amber-500 outline-none px-2 py-1.5 text-amber-200 mb-3" />
          <div className="text-[10px] uppercase tracking-widest text-stone-500 mb-1">Пол · Внешность</div>
          <div className="flex gap-1 mb-2">{(['m', 'f', 'x'] as const).map((g) => <button key={g} className={`btn ${ch.gender === g ? 'good' : ''}`} onClick={() => setCh({ ...ch, gender: g })}>{{ m: 'Муж.', f: 'Жен.', x: 'Иное' }[g]}</button>)}</div>
          <div className="flex gap-1 mb-3">{LOOKS.map((c, i) => <button key={i} onClick={() => setCh({ ...ch, look: i })} className={`w-7 h-7 border-2 ${ch.look === i ? 'border-amber-400' : 'border-stone-700'}`} style={{ background: c }} />)}</div>
          <div className="text-[10px] uppercase tracking-widest text-stone-500 mb-1">Архетип</div>
          <div className="space-y-1 mb-3">{ARCHETYPES.map((a) => <button key={a.id} onClick={() => setArc(a.id)} className={`row w-full text-left px-2 py-1.5 text-xs border ${arc === a.id ? 'border-amber-500 bg-amber-500/10' : 'border-stone-800'}`}><div className="text-amber-200">{a.name}</div><div className="text-[10px] text-stone-500">{a.desc}</div></button>)}</div>
          <div className="text-[10px] uppercase tracking-widest text-stone-500 mb-1">Предыстория</div>
          <div className="space-y-1">{BACKGROUNDS.map((b) => <button key={b.id} onClick={() => setCh({ ...ch, background: b.id })} className={`row w-full text-left px-2 py-1.5 text-xs border ${ch.background === b.id ? 'border-amber-500 bg-amber-500/10' : 'border-stone-800'}`}><div className="text-amber-200">{b.name}</div></button>)}</div>
          <div className="text-[11px] text-stone-400 mt-2 leading-snug">{BACKGROUNDS.find((b) => b.id === ch.background)!.desc}</div>
        </div>
        <div>
          <div className="flex justify-between"><div className="text-[10px] uppercase tracking-widest text-stone-500 mb-1">S.P.E.C.I.A.L.</div>{custom && <div className="text-xs text-green-400">Свободных очков: {free}</div>}</div>
          {SPECIAL_INFO.map((i) => (
            <div key={i.key} className="flex items-center gap-3 mb-2">
              <div className="w-28 text-sm text-amber-300">{i.short} · {i.name}</div>
              <div className="flex gap-0.5 flex-1">{Array.from({ length: 10 }).map((_, n) => <div key={n} className={`h-3 flex-1 ${n < ch.special[i.key] ? 'bg-amber-500' : 'bg-stone-800'}`} />)}</div>
              <div className="w-6 text-right">{ch.special[i.key]}</div>
              {custom && <><button className="btn !px-2 !py-0" onClick={() => adj(i.key, -1)}>−</button><button className="btn !px-2 !py-0" onClick={() => adj(i.key, 1)}>+</button></>}
            </div>
          ))}
          <div className="text-[11px] text-stone-500 mb-3">{custom ? 'Распределите 40 очков между характеристиками (1–10).' : 'Пресет. Для ручной настройки выберите «Ручная настройка».'}</div>
          <div className="text-[10px] uppercase tracking-widest text-stone-500 mb-1">Ключевые навыки {custom && `(выберите до 3: ${ch.tagged.length}/3)`}</div>
          <div className="grid grid-cols-2 gap-1">{SKILLS.map((k) => (
            <button key={k.id} onClick={() => tag(k.id)} className={`flex justify-between text-xs px-2 py-1 border ${ch.tagged.includes(k.id) ? 'border-amber-500 bg-amber-500/10 text-amber-200' : 'border-stone-800 text-stone-400'}`}><span>{ch.tagged.includes(k.id) ? '★ ' : ''}{k.name}</span><span>{skillValue(ch, k.id)}</span></button>
          ))}</div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-widest text-stone-500 mb-1">Предпросмотр</div>
          <div className="border border-stone-800 p-3 text-xs space-y-1 mb-3">
            <div className="text-lg text-amber-200">{ch.name || 'Безымянный'}</div>
            <div>Здоровье: {d.hpMax}</div><div>Выносливость: {d.staminaMax}</div><div>Очки действий: {d.apMax}</div><div>Переносимый вес: {d.carry} кг</div><div>Скорость: ×{d.speed.toFixed(2)}</div><div>Шанс крита: {Math.round(d.critChance * 100)}%</div><div>Очки навыков/ур.: {d.skillPointsPerLevel}</div>
          </div>
          <div className="text-[11px] text-stone-400 leading-snug mb-3">{BACKGROUNDS.find((b) => b.id === ch.background)!.perkHint}</div>
          <div className="flex gap-1 flex-wrap mb-4">{archetype.tagged.length > 0 && !custom && archetype.tagged.map((t) => <Tag key={t}>{SKILLS.find((s) => s.id === t)!.name}</Tag>)}</div>
          <button className="btn good w-full !py-3" disabled={custom && free !== 0} onClick={start}>{custom && free !== 0 ? `Распределите очки (${free})` : 'Войти в мир →'}</button>
        </div>
      </div>
    </div>
  )
}
