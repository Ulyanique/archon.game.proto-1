import type { TitleViewState } from './useTitleController'
export function Footer({ ctx }: { ctx: TitleViewState }) {
  const { titleReady } = ctx
  return (
    <footer className="title-footer">
      <div className="title-footer-system">
        <span>
          РЕНДЕР WEBGL2 <b>✓</b> · ЛОКАЛЬНЫЕ СОХРАНЕНИЯ
        </span>
        <span>{titleReady ? 'ПРОТОТИП / ПО ТУ СТОРОНУ СТЕН' : 'ПОДГОТОВКА ПАНОРАМЫ…'}</span>
      </div>
      <div className="title-keyboard-hint">
        <kbd>↑</kbd>
        <kbd>↓</kbd> выбор <span>·</span> <kbd>Enter</kbd> подтвердить
      </div>
    </footer>
  )
}
