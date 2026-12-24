import { useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { ACTIONS } from '../actions'
import { setStudio, useStudio, type Tool } from '../state/store'
import { OPENINGS } from '../viewport/tools/opening'
import { wallDefaults } from '../viewport/tools/wall'
import { IconButton, NumberField, Segments } from './fields'
import type { IconName } from './icons'

const TOOLS: readonly Tool[] = ['select', 'move', 'rotate', 'scale', 'draw', 'push', 'wall', 'opening']
function WallOptions() {
  const [, refresh] = useState(0), set = (field: keyof typeof wallDefaults) => (value: number) => { wallDefaults[field] = value; refresh((count) => count + 1) }
  return <><label>Высота<NumberField label="Высота стены" value={wallDefaults.height} min={0.1} max={100} step={0.1} unit="м" onEnd={() => {}} onChange={set('height')} /></label><label>Толщина<NumberField label="Толщина стены" value={wallDefaults.thickness} min={0.02} max={10} step={0.05} unit="м" onEnd={() => {}} onChange={set('thickness')} /></label></>
}
export function Toolbar() {
  const { tool, snap, space, openingKind, hint } = useStudio(useShallow((state) => ({ tool: state.tool, snap: state.snap, space: state.space, openingKind: state.openingKind, hint: state.hint })))
  return <>
    <div className="st-tools" role="toolbar" aria-label="Инструменты">
      {TOOLS.map((id, index) => { const action = ACTIONS.find((item) => item.id === `tool.${id}`)!; return <span key={id} data-split={index === 4 || undefined}><IconButton icon={id as IconName} label={action.label} keys={action.keys} active={tool === id} onClick={action.run} /></span> })}
      <span data-split><IconButton icon="magnet" label={snap ? 'Привязка включена' : 'Привязка выключена'} keys="G" active={snap} onClick={() => setStudio({ snap: !snap })} /></span>
      <button type="button" className="st-axis" title="Оси манипулятора · X" onClick={() => setStudio({ space: space === 'world' ? 'local' : 'world' })}>{space === 'world' ? 'Мир' : 'Свои'}</button>
    </div>
    {(tool === 'wall' || tool === 'opening' || hint) && <div className="st-tool-options">{tool === 'wall' && <WallOptions />}{tool === 'opening' && <Segments label="Вид проёма" value={openingKind} options={(Object.keys(OPENINGS) as (keyof typeof OPENINGS)[]).map((kind) => [kind, OPENINGS[kind].label] as const)} onChange={(kind) => setStudio({ openingKind: kind })} />}{hint && <span>{hint}</span>}</div>}
  </>
}
