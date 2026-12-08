import type { HudViewState } from './useHudState'
export function Damage({ ctx }: { ctx: HudViewState }) {
  const { hurt, hp, d, tactical, rad } = ctx
  return (
    <>
      {hurt > 0 && (
        <div
          key={hurt}
          className="fixed inset-0"
          style={{
            background: 'radial-gradient(ellipse at center, transparent 40%, rgba(180,20,10,.7))',
            animation: 'hurt .5s ease-out forwards',
          }}
        />
      )}
      {hp < d.hpMax * 0.3 && (
        <div className="fixed inset-0" style={{ background: 'radial-gradient(ellipse at center, transparent 50%, rgba(160,10,10,.35))' }} />
      )}
      {tactical && (
        <div
          className="fixed inset-0"
          style={{
            background: 'radial-gradient(ellipse at center, rgba(40,120,200,.0) 40%, rgba(30,100,190,.28))',
            boxShadow: 'inset 0 0 120px rgba(40,140,255,.25)',
          }}
        />
      )}
      {rad > 40 && (
        <div
          className="fixed inset-0"
          style={{ background: `radial-gradient(ellipse at center, transparent 45%, rgba(110,190,40,${(rad - 40) / 250}))` }}
        />
      )}
    </>
  )
}
