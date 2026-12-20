import type { Dispatch, RefObject, SetStateAction } from 'react'
import type { SaveMeta } from '../../../engine/saves'
import type { GameState } from '../../../game/store'
import type { Mode } from '../types'
export interface TitleHookBindings {
  screen: GameState['screen']
  artReady: boolean
  mode: Mode
  titleReady: boolean
  setMode: Dispatch<SetStateAction<Mode>>
  setSaves: Dispatch<SetStateAction<SaveMeta[]>>
  setSel: Dispatch<SetStateAction<number>>
  sel: number
  nav: RefObject<HTMLElement | null>
  dialog: RefObject<HTMLDivElement | null>
  rows: { code: string; need: boolean; act: () => void }[]
}
