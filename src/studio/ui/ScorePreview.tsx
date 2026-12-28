import { useEffect, useRef, useState } from 'react'
import { ScoreEngine } from '../../engine/scene-audio/score'
import type { ScoreMood } from '../../engine/scene/types'
import { useStudio } from '../state/store'

/** Прослушивание музыки уровня тем же синтезатором, что звучит в игре. */
export function ScorePreview({ mood, volume }: { mood: ScoreMood; volume: number }) {
  const [on, setOn] = useState(false), playing = useStudio((state) => state.play !== 'idle')
  const live = useRef<{ context: AudioContext; score: ScoreEngine } | null>(null)
  useEffect(() => { if (playing) setOn(false) }, [playing])
  useEffect(() => {
    if (!on) return
    const context = new AudioContext(), score = new ScoreEngine(context, context.destination)
    live.current = { context, score }
    void context.resume()
    return () => { live.current = null; score.dispose(); void context.close() }
  }, [on])
  useEffect(() => { live.current?.score.play(mood, volume) }, [on, mood, volume])
  return <div className="st-buttons"><button type="button" disabled={mood === 'none' || playing} aria-pressed={on} onClick={() => setOn(!on)}>{on ? 'Остановить музыку' : 'Послушать музыку'}</button></div>
}
