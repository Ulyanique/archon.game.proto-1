import { engine } from '../../engine/engine'
import { QUESTS } from '../../game/story'
import { Minimap } from './minimap'
import type { HudViewState } from './useHudState'
export function Objectives({ ctx }: { ctx: HudViewState }) {
  const { settings, nearEvent, fps, quest, threat } = ctx
  return (
    <>
      <div className="absolute top-3 right-4 w-[240px] flex flex-col items-end gap-2">
        {settings.showMinimap && <Minimap />}
        {nearEvent && nearEvent.d < 80 && (
          <div
            className={`panel px-2 py-1 w-full text-right border-l-2 ${nearEvent.kind === 'ambush' ? 'border-red-500' : nearEvent.kind === 'anomaly' ? 'border-lime-500' : 'border-amber-500'}`}
          >
            <div className="text-[10px] tracking-widest uppercase text-stone-400">Событие рядом · {Math.round(nearEvent.d)} м</div>
            <div className="text-[11px] text-stone-200">{nearEvent.name}</div>
          </div>
        )}
        {settings.showFps && (
          <div className="text-[10px] text-stone-500">
            {fps} FPS · {engine.gl2 ? 'WebGL2' : 'WebGL1'}
          </div>
        )}
        {settings.showMarkers &&
          quest.slice(0, 3).map(([id, q]) => (
            <div key={id} className="panel px-2 py-1 w-full text-right">
              <div className="text-[10px] text-amber-400 tracking-widest uppercase">{QUESTS[id].title}</div>
              <div className="text-[11px] text-stone-300 leading-tight">
                {QUESTS[id].stages[q.stage]?.slice(0, 110)}
                {(QUESTS[id].stages[q.stage]?.length ?? 0) > 110 ? '…' : ''}
              </div>
            </div>
          ))}
        {settings.showThreat && threat > 0.1 && (
          <div className="text-right w-full">
            <div className="text-[10px] tracking-widest text-red-400 mb-0.5">
              {threat > 0.8 ? 'БОЙ' : threat > 0.3 ? 'ПОИСК' : 'УГРОЗА'}
            </div>
            <div className="h-1 bg-black/60">
              <div className="h-full bg-red-500" style={{ width: `${threat * 100}%` }} />
            </div>
          </div>
        )}
      </div>
    </>
  )
}
