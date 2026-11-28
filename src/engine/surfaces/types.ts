export type FootstepSurface = 'dust' | 'concrete' | 'metal' | 'wood'

export type FootstepGait = 'walk' | 'crouch' | 'sprint'

export interface FootstepLayer {
  kind: 'noise' | 'tone'
  duration: number
  frequency: number
  end?: number
  q?: number
  gain: number
  delay?: number
}
