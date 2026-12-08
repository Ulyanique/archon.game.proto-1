import type { TitleViewState } from './useTitleController'
export function Header({ ctx }: { ctx: TitleViewState }) {
  const { ready } = ctx
  return (
    <header className="title-header title-fade">
      <div className="title-wordmark">
        <span className="title-dot" data-state={ready ? 'ok' : 'busy'} />
        ПОСТЦИВИЛИЗАЦИОННАЯ RPG
      </div>
      <div className="title-status" role="status">
        {ready ? 'УЗЕЛ СВЯЗИ · КАНАЛ 7' : 'ЗАПУСК СИСТЕМЫ…'}
      </div>
    </header>
  )
}
