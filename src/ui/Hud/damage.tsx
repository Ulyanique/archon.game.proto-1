import type { HudViewState } from './useHudState'
export function Damage({ ctx }: { ctx: HudViewState }) {
  const { hurt, hurtDirection, hp, d, tactical, rad } = ctx
  return (
    <>
      {hurtDirection && (
        <div
          key={hurtDirection.id}
          aria-hidden="true"
          className="pointer-events-none fixed left-1/2 top-1/2 z-10"
          style={{ transform: `rotate(${hurtDirection.angle}rad)` }}
        >
          <div
            className="absolute"
            style={{
              left: -13,
              top: -128,
              width: 26,
              height: 34,
              clipPath: 'polygon(50% 0, 100% 100%, 50% 76%, 0 100%)',
              background: 'linear-gradient(180deg, rgba(255,75,52,.95), rgba(205,24,20,.2))',
              filter: 'drop-shadow(0 0 8px rgba(255,45,30,.8))',
              animation: 'damage-direction .75s ease-out forwards',
            }}
          />
        </div>
      )}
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
