export function migrate(d: any): any {
  if (!d.v || d.v < 2) {
    d.v = 2
    d.stats ??= { kills: 0, peaceful: 0, secrets: 0 }
    d.economy ??= { energy: 0.25, food: 0, water: 0, metal: 0, electronics: 0, medical: 0 }
    d.propMods ??= {}
  }
  d.stash ??= {}
  return d
}
