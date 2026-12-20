import { G, useGame } from '../store'

export function setFlag(k: string, v: any = true) {
  useGame.setState((s) => ({ flags: { ...s.flags, [k]: v } }))
}

export const flag = (k: string) => G().flags[k]
