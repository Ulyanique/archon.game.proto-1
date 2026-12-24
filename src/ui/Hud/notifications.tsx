import { engine } from '../../engine/engine'
import { mineSectionAt, MINE } from '../../engine/subsurface/layout'
import { fmtTime } from '../../game/rules'
import type { HudViewState } from './useHudState'
export function Notifications({ ctx }: { ctx: HudViewState }) {
  const { time, near, site, money, character, notes } = ctx
  const underground = !engine.sceneRuntime && ctx.pose && mineSectionAt(ctx.pose.x, ctx.pose.y, ctx.pose.z)
  const scene = engine.sceneRuntime?.document.name
  const place = scene ?? (underground
    ? underground.kind === 'cave'
      ? 'КАРСТОВАЯ ПЕЩЕРА'
      : `ЦИНКОВЫЙ УКЛОН · −${Math.max(0, Math.round(MINE.floor - ctx.pose.y + 0.9))} м`
    : near
      ? site!.name
      : 'ПУСТОШЬ')
  return (
    <>
      <div className="absolute top-3 left-4 w-80">
        <div className="text-xs tracking-widest text-amber-400/90">
          {fmtTime(time)} · {place}
        </div>
        <div className="text-[11px] text-stone-400">
          {money} кр. · ур. {character.level}
          {character.skillPoints + character.perkPoints > 0 && <span className="text-green-400"> · есть очки развития</span>}
        </div>
        <div className="mt-3 space-y-1">
          {notes.map((n) => (
            <div
              key={n.id}
              className={`note text-xs px-2 py-1 border-l-2 bg-black/55 ${n.kind === 'good' ? 'border-green-500 text-green-200' : n.kind === 'bad' ? 'border-red-500 text-red-300' : n.kind === 'warn' ? 'border-amber-500 text-amber-200' : n.kind === 'xp' ? 'border-sky-400 text-sky-200' : 'border-stone-500 text-stone-200'}`}
            >
              {n.text}
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
