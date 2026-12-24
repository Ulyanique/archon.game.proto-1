import type { CSSProperties } from 'react'
import { TitleArt } from './art'
import { Dialog } from './dialog'
import { Footer } from './footer'
import { Header } from './header'
import { Navigation } from './navigation'
import { useTitleController } from './useTitleController'
export { titleRuins } from './art'
export type { Mode } from './types'
export function Title({ ready }: { ready: boolean }) {
  const ctx = useTitleController(ready)
  const { mode } = ctx
  if (ctx.screen === 'game') return null
  return (
    <div className="fixed inset-0 z-20 title-root" style={{ '--title-gold': ctx.menu.accent } as CSSProperties}>
      <TitleArt ctx={ctx} />
      {ctx.menu.veil > 0 && <div className="title-veil" aria-hidden="true" style={{ opacity: ctx.menu.veil }} />}
      <div className="title-shell" inert={mode !== 'menu'}>
        <Header ctx={ctx} />
        <main className="title-main">
          <Navigation ctx={ctx} />
        </main>
        <Footer ctx={ctx} />
      </div>
      <Dialog ctx={ctx} />
    </div>
  )
}
