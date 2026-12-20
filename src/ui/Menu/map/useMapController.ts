import { useEffect, useRef, useState } from 'react'
import { useGame } from '../../../game/store'
import { type MapKind } from './model'
import { renderMap } from './render'
export function useMapController() {
  const s = useGame()

  const ref = useRef<HTMLCanvasElement>(null)

  const [view, setView] = useState({ x: s.pose.x, z: s.pose.z, zoom: 0.5 })

  const [kinds, setKinds] = useState<Record<MapKind, boolean>>({ hub: true, archive: true, hostile: true, site: true })

  const [showQuests, setShowQuests] = useState(true)

  const drag = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    const c = ref.current
    if (!c) return
    renderMap(c, view, s, kinds, showQuests)
  }, [view, s.discovered, s.pose, s.quests, kinds, showQuests])
  return { s, ref, view, setView, kinds, setKinds, showQuests, setShowQuests, drag }
}
export type MapControllerState = ReturnType<typeof useMapController>
