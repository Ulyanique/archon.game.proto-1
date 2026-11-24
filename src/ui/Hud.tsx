import { useEffect, useRef, useState } from 'react'
import { useGame } from '../game/store'
import { derived, fmtTime, PART_NAMES } from '../game/rules'
import { WEAPONS, FISTS, ITEMS } from '../game/data'
import { bus, questMarkers, weightOf, carryMax } from '../game/logic'
import { QUESTS, INTRO } from '../game/story'
import { Bar } from './kit'
import { siteAt } from '../engine/terrain'
import { engine } from '../engine/engine'

function Compass() {
  const pose = useGame((s) => s.pose)
  const quests = useGame((s) => s.quests)
  void quests
  const heading = -pose.yaw
  const ticks = []
  const W = 520, FOV = Math.PI * 0.9
  const norm = (a: number) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a }
  for (let d = 0; d < 360; d += 15) {
    const rel = norm((d * Math.PI) / 180 - heading)
    if (Math.abs(rel) > FOV / 2) continue
    const x = W / 2 + (rel / FOV) * W
    const lab = { 0: 'С', 90: 'В', 180: 'Ю', 270: 'З' }[d as 0]
    ticks.push(<div key={d} className="absolute top-0 text-center" style={{ left: x, transform: 'translateX(-50%)' }}>{lab ? <span className="text-amber-300 text-xs font-bold">{lab}</span> : <span className="text-stone-500 text-[9px]">{d % 45 === 0 ? d : '·'}</span>}</div>)
  }
  const marks = questMarkers().map((m, i) => {
    const b = Math.atan2(m.x - pose.x, -(m.z - pose.z))
    const rel = norm(b - heading)
    const x = W / 2 + Math.max(-FOV / 2, Math.min(FOV / 2, rel)) / FOV * W
    const dist = Math.round(Math.hypot(m.x - pose.x, m.z - pose.z))
    return <div key={i} className="absolute top-4 text-[10px] text-center" style={{ left: x, transform: 'translateX(-50%)' }}><div className="text-amber-400 leading-none">◆</div><div className="text-amber-200/80 whitespace-nowrap">{dist} м</div></div>
  })
  return (
    <div className="relative h-10 overflow-hidden" style={{ width: W, maskImage: 'linear-gradient(90deg, transparent, #000 15%, #000 85%, transparent)' }}>
      {ticks}{marks}
      <div className="absolute left-1/2 top-0 -translate-x-1/2 text-amber-400 text-[10px]">▼</div>
    </div>
  )
}

function Minimap() {
  const ref = useRef<HTMLCanvasElement>(null)
  const pose = useGame((s) => s.pose)
  const radar = useGame((s) => s.radar)
  const showMarkers = useGame((s) => s.settings.showMarkers)
  useEffect(() => {
    const c = ref.current; if (!c) return
    const g = c.getContext('2d')!; const S = c.width, R = S / 2
    g.clearRect(0, 0, S, S)
    g.save(); g.beginPath(); g.arc(R, R, R - 2, 0, 7); g.clip()
    g.fillStyle = 'rgba(6,10,8,.8)'; g.fillRect(0, 0, S, S)
    g.strokeStyle = 'rgba(111,168,106,.25)'; g.lineWidth = 1
    for (const r of [R * 0.33, R * 0.66, R - 3]) { g.beginPath(); g.arc(R, R, r, 0, 7); g.stroke() }
    g.beginPath(); g.moveTo(R, 0); g.lineTo(R, S); g.moveTo(0, R); g.lineTo(S, R); g.stroke()
    const sc = (R - 4) / 60
    const cy = Math.cos(pose.yaw), sy = Math.sin(pose.yaw)
    const toS = (dx: number, dz: number) => ({ x: R + (dx * cy - dz * sy) * sc, y: R - (-dx * sy - dz * cy) * sc })
    // периметр сайта
    const site = siteAt(pose.x, pose.z)
    if (site) { const p = toS(site.x - pose.x, site.z - pose.z); g.strokeStyle = 'rgba(217,150,43,.35)'; g.beginPath(); g.arc(p.x, p.y, site.r * sc, 0, 7); g.stroke() }
    for (const e of radar) { const p = toS(e.x, e.z); g.fillStyle = e.k === 2 ? '#ff4a3a' : e.k === 1 ? '#e0b030' : '#6fd08a'; g.beginPath(); g.arc(p.x, p.y, 3, 0, 7); g.fill() }
    if (showMarkers) for (const m of questMarkers()) {
      const dx = m.x - pose.x, dz = m.z - pose.z; const d = Math.hypot(dx, dz); const k = d > 56 ? 56 / d : 1
      const p = toS(dx * k, dz * k); g.fillStyle = '#ffc040'; g.save(); g.translate(p.x, p.y); g.rotate(Math.PI / 4); g.fillRect(-3, -3, 6, 6); g.restore()
    }
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(R, R - 6); g.lineTo(R + 4, R + 4); g.lineTo(R - 4, R + 4); g.closePath(); g.fill()
    g.restore()
    g.strokeStyle = 'rgba(217,150,43,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(R, R, R - 1, 0, 7); g.stroke()
  }, [pose, radar, showMarkers])
  return <canvas ref={ref} width={150} height={150} className="rounded-full" />
}

export function Hud() {
  const s = useGame()
  const d = derived(s.character)
  const w = WEAPONS[s.equipped.weapon] ?? FISTS
  const reserve = w.ammo ? s.inventory[w.ammo] ?? 0 : 0
  const mag = s.mags[w.id] ?? w.mag
  const cond = s.cond[w.id] ?? 100
  const [hurt, setHurt] = useState(0)
  const [hit, setHit] = useState<{ t: number; kill: boolean } | null>(null)
  useEffect(() => {
    const a = bus.on('hurt', () => { setHurt((h) => h + 1) })
    const b = bus.on('hitmarker', (kill: boolean) => { setHit({ t: Date.now(), kill }); setTimeout(() => setHit(null), 160) })
    return () => { a(); b() }
  }, [])
  const quest = Object.entries(s.quests).filter(([, q]) => q.status === 'active')
  const site = siteAt(s.pose.x, s.pose.z)
  const near = site && Math.hypot(s.pose.x - site.x, s.pose.z - site.z) < site.r + 25
  const wr = weightOf() / carryMax()
  const aiming = false
  const spreadPx = 8 + (s.tactical ? 0 : 0)
  return (
    <div className="fixed inset-0 pointer-events-none text-stone-200 select-none">
      {/* вспышка урона */}
      {hurt > 0 && <div key={hurt} className="fixed inset-0" style={{ background: 'radial-gradient(ellipse at center, transparent 40%, rgba(180,20,10,.7))', animation: 'hurt .5s ease-out forwards' }} />}
      {s.hp < d.hpMax * 0.3 && <div className="fixed inset-0" style={{ background: 'radial-gradient(ellipse at center, transparent 50%, rgba(160,10,10,.35))' }} />}
      {s.tactical && <div className="fixed inset-0" style={{ background: 'radial-gradient(ellipse at center, rgba(40,120,200,.0) 40%, rgba(30,100,190,.28))', boxShadow: 'inset 0 0 120px rgba(40,140,255,.25)' }} />}
      {s.rad > 40 && <div className="fixed inset-0" style={{ background: `radial-gradient(ellipse at center, transparent 45%, rgba(110,190,40,${(s.rad - 40) / 250}))` }} />}

      {/* компас */}
      {s.settings.showCompass && <div className="absolute top-2 left-1/2 -translate-x-1/2"><Compass /></div>}

      {/* левый верх: время/место/кредиты/уведомления */}
      <div className="absolute top-3 left-4 w-80">
        <div className="text-xs tracking-widest text-amber-400/90">{fmtTime(s.time)} · {near ? site!.name : 'ПУСТОШЬ'}</div>
        <div className="text-[11px] text-stone-400">{s.money} кр. · ур. {s.character.level}{s.character.skillPoints + s.character.perkPoints > 0 && <span className="text-green-400"> · есть очки развития</span>}</div>
        <div className="mt-3 space-y-1">
          {s.notes.map((n) => (
            <div key={n.id} className={`note text-xs px-2 py-1 border-l-2 bg-black/55 ${n.kind === 'good' ? 'border-green-500 text-green-200' : n.kind === 'bad' ? 'border-red-500 text-red-300' : n.kind === 'warn' ? 'border-amber-500 text-amber-200' : n.kind === 'xp' ? 'border-sky-400 text-sky-200' : 'border-stone-500 text-stone-200'}`}>{n.text}</div>
          ))}
        </div>
      </div>

      {/* правый верх: миникарта и задания */}
      <div className="absolute top-3 right-4 w-[240px] flex flex-col items-end gap-2">
        {s.settings.showMinimap && <Minimap />}
        {s.settings.showFps && <div className="text-[10px] text-stone-500">{s.fps} FPS · {engine.gl2 ? 'WebGL2' : 'WebGL1'}</div>}
        {s.settings.showMarkers && quest.slice(0, 3).map(([id, q]) => (
          <div key={id} className="panel px-2 py-1 w-full text-right">
            <div className="text-[10px] text-amber-400 tracking-widest uppercase">{QUESTS[id].title}</div>
            <div className="text-[11px] text-stone-300 leading-tight">{QUESTS[id].stages[q.stage]?.slice(0, 110)}{(QUESTS[id].stages[q.stage]?.length ?? 0) > 110 ? '…' : ''}</div>
          </div>
        ))}
        {s.settings.showThreat && s.threat > 0.1 && <div className="text-right w-full"><div className="text-[10px] tracking-widest text-red-400 mb-0.5">{s.threat > 0.8 ? 'БОЙ' : s.threat > 0.3 ? 'ПОИСК' : 'УГРОЗА'}</div><div className="h-1 bg-black/60"><div className="h-full bg-red-500" style={{ width: `${s.threat * 100}%` }} /></div></div>}
      </div>

      {/* прицел */}
      <div className="absolute left-1/2 top-1/2">
        {!aiming && (
          <div style={{ transform: 'translate(-50%,-50%)' }} className="relative">
            <div className="absolute w-1 h-1 rounded-full bg-white/90" style={{ left: -2, top: -2 }} />
            {[0, 90, 180, 270].map((a) => <div key={a} className="absolute bg-white/60" style={{ width: 6, height: 1.5, left: -3, top: -0.75, transform: `rotate(${a}deg) translateX(${spreadPx}px)` }} />)}
          </div>
        )}
        {hit && <div style={{ transform: 'translate(-50%,-50%)' }} className={`absolute text-2xl font-black ${hit.kill ? 'text-red-500' : 'text-white'}`}>✕</div>}
        {(s.interactPrompt || s.holdPrompt) && (
          <div className="absolute top-8 -translate-x-1/2 text-center whitespace-nowrap">
            {s.interactPrompt && <div className="bg-black/70 border border-amber-500/50 px-3 py-1 text-sm text-amber-200">{s.interactPrompt}</div>}
            {s.holdPrompt && <div className="mt-1 text-xs text-stone-300 bg-black/60 px-2 py-0.5">{s.holdPrompt}</div>}
          </div>
        )}
      </div>

      {/* цель */}
      {s.target && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 w-64 text-center">
          <div className="text-xs tracking-widest text-stone-200">{s.target.name}{s.target.part && <span className="text-sky-300"> · {PART_NAMES[s.target.part as 'head']}{s.target.chance !== undefined && ` · ${s.target.chance}%`}</span>}</div>
          <Bar value={s.target.hp} max={s.target.max} color="#c0463a" h={5} />
        </div>
      )}

      {/* тактика */}
      {s.tactical && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 text-center">
          <div className="text-sky-300 tracking-[.4em] text-xs mb-1 flick">ТАКТИЧЕСКИЙ РЕЖИМ</div>
          <div className="flex gap-1 justify-center">{Array.from({ length: d.apMax }).map((_, i) => <div key={i} className={`w-3 h-5 border ${i < Math.floor(s.ap) ? 'bg-sky-400/80 border-sky-200' : 'border-sky-900'}`} />)}</div>
          <div className="text-[11px] text-stone-300 mt-1">Цель: <span className="text-sky-300">{PART_NAMES[s.aimPart]}</span> (V) · выстрел {w.ap} AP · Q — выход</div>
        </div>
      )}

      {/* состояние */}
      <div className="absolute bottom-4 left-4 w-72 space-y-1.5">
        <div className="flex gap-1 text-[10px]">
          {s.bleeding && <span className="text-red-400 border border-red-700/60 px-1">КРОВОТЕЧЕНИЕ</span>}
          {s.infection && <span className="text-lime-400 border border-lime-700/60 px-1">ИНФЕКЦИЯ</span>}
          {s.rad > 15 && <span className="text-lime-300 border border-lime-700/60 px-1">РАД {Math.round(s.rad)}</span>}
          {s.hunger > 60 && <span className="text-amber-400 border border-amber-700/60 px-1">ГОЛОД</span>}
          {s.thirst > 60 && <span className="text-sky-300 border border-sky-700/60 px-1">ЖАЖДА</span>}
          {wr > 1 && <span className="text-orange-400 border border-orange-700/60 px-1">ПЕРЕГРУЗ</span>}
        </div>
        <Bar value={s.hp} max={d.hpMax} color="#c98a3a" label="Здоровье" h={9} warn={s.hp < d.hpMax * 0.25} />
        <Bar value={s.stamina} max={d.staminaMax} color="#6fa86a" label="Выносливость" h={5} />
      </div>

      {/* оружие */}
      <div className="absolute bottom-4 right-4 text-right">
        <div className="text-[11px] tracking-widest uppercase text-stone-400">{w.name}{cond < 60 && <span className="text-orange-400"> · износ {Math.round(100 - cond)}%</span>}</div>
        {w.mag > 0 ? (
          <div className="text-4xl font-bold text-amber-300 leading-none">{mag}<span className="text-lg text-stone-500"> / {reserve}</span></div>
        ) : <div className="text-xl text-stone-400">{w.type === 'throw' ? `×${s.inventory.g_frag ?? 0}` : '—'}</div>}
        <div className="flex gap-1 justify-end mt-2">
          {s.quick.map((q, i) => (
            <div key={i} className={`w-8 h-8 border text-[9px] flex flex-col items-center justify-center bg-black/50 ${q && s.equipped.weapon === q ? 'border-amber-400 text-amber-300' : 'border-stone-700 text-stone-500'}`}>
              <div className="text-[8px] text-stone-600">{i + 1}</div><div className="leading-none truncate w-7 text-center">{q ? ITEMS[q].name.slice(0, 5) : ''}</div>
              {q && ITEMS[q].cat !== 'weapon' && <div className="text-[8px] text-amber-500">×{s.inventory[q] ?? 0}</div>}
            </div>
          ))}
        </div>
      </div>

      {/* вступление */}
      {s.intro && (
        <div className="absolute inset-x-0 top-1/3 text-center px-20">
          {INTRO.map((t, i) => <div key={i} className="text-lg text-stone-200/90 mb-3" style={{ opacity: 0, animation: `fadeUp 4.5s ${i * 4.2}s forwards`, textShadow: '0 0 12px #000' }}>{t}</div>)}
        </div>
      )}
      {s.hudMsg && <div className="absolute bottom-40 inset-x-0 text-center text-amber-200">{s.hudMsg}</div>}
    </div>
  )
}
