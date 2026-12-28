import { MenuRow } from './menu-row'
import type { TitleViewState } from './useTitleController'

export function Navigation({ ctx }: { ctx: TitleViewState }) {
  const { sel, setSel, nav, rows, selectionHint, menu } = ctx
  return (
    <section className="title-content title-rise" aria-label={`Добро пожаловать в ${menu.title}`}>
      <h1 className="title-name">{menu.title}</h1>
      <p className="title-tagline">
        <span aria-hidden="true" />
        {menu.tagline}
      </p>
      <p className="title-intro">{menu.intro}</p>
      <nav ref={nav} className="title-menu" aria-label="Главное меню">
        {rows.map((row, index) => (
          <MenuRow
            key={row.code}
            i={index}
            hotkey={row.code.slice(3)}
            label={row.label}
            hint={row.hint}
            focused={sel === index}
            disabled={!row.need}
            onFocus={() => setSel(index)}
            onClick={row.act}
          />
        ))}
      </nav>
      <div className="title-menu-context" aria-hidden="true">
        {selectionHint}
      </div>
    </section>
  )
}
