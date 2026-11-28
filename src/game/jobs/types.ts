export type JobKind = 'hunt' | 'gather' | 'scout'

export interface JobDef {
  id: string
  title: string
  desc: string
  kind: JobKind
  /** цель: тип врага / предмет / тип сайта */
  target: string
  need: number
  pay: number
  xp: number
  rep: number
  repFaction: 'settlers' | 'cult' | 'machines' | 'raiders'
}

export interface JobInstance {
  def: JobDef
  accepted: boolean
  done: boolean
  base: number
}
