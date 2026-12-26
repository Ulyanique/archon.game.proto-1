import type { TitleViewState } from './useTitleController'
export function Header({ ctx }: { ctx: TitleViewState }) {
  const { ready, menu } = ctx
  return (
    <header className="title-header title-fade">
      <div className="title-wordmark">
        <span className="title-dot" data-state={ready ? 'ok' : 'busy'} />
        {menu.badge}
      </div>
      <div className="title-status" role="status">
        {ready ? menu.status : 'ЗАПУСК СИСТЕМЫ…'}
      </div>
    </header>
  )
}
