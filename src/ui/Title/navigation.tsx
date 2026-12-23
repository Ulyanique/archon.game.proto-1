import { MenuRow, qualityName } from './menu-row'
import type { TitleViewState } from './useTitleController'
export function Navigation({ ctx }: { ctx: TitleViewState }) {
  const { ready, quality, saves, sel, setSel, nav, lastSave, saveHint, surfaceExitAvailable, rows, selectionHint } = ctx
  const editorIndex = rows.findIndex((row) => row.code === 'KeyE')
  return (
    <section className="title-content title-rise" aria-label="Добро пожаловать в ARCHON">
      <h1 className="title-name">ARCHON</h1>
      <p className="title-tagline">
        <span aria-hidden="true" />
        Мир, который можно зачистить
      </p>
      <p className="title-intro">Процедурный мир · Свобода выбора · Физика Rapier</p>
      <nav ref={nav} className="title-menu" aria-label="Главное меню">
        <MenuRow
          i={0}
          hotkey="N"
          label={ready ? 'Новая игра' : 'Подготовка мира…'}
          hint={ready ? 'Начать сразу за стандартного персонажа' : 'Инициализация физики и мира'}
          focused={sel === 0}
          disabled={!ready}
          onFocus={() => setSel(0)}
          onClick={rows[0].act}
        />
        <MenuRow
          i={1}
          hotkey="C"
          label="Продолжить"
          hint={saveHint}
          focused={sel === 1}
          disabled={!ready || !lastSave}
          onFocus={() => setSel(1)}
          onClick={rows[1].act}
        />
        <MenuRow
          i={2}
          hotkey="L"
          label="Загрузить игру"
          hint={saves.length ? `Доступно сохранений: ${saves.length}` : 'Архив сохранений пуст'}
          focused={sel === 2}
          disabled={!ready || !saves.length}
          onFocus={() => setSel(2)}
          onClick={rows[2].act}
        />
        <MenuRow
          i={3}
          hotkey="O"
          label="Настройки"
          hint={`Графика: ${qualityName(quality)}`}
          focused={sel === 3}
          onFocus={() => setSel(3)}
          onClick={rows[3].act}
        />
        <MenuRow
          i={4}
          hotkey="H"
          label="Управление"
          hint="Клавиатура, мышь и основные действия"
          focused={sel === 4}
          onFocus={() => setSel(4)}
          onClick={rows[4].act}
        />
        <MenuRow
          i={5}
          hotkey="A"
          label="О проекте"
          hint="Мир и возможности ARCHON"
          focused={sel === 5}
          onFocus={() => setSel(5)}
          onClick={rows[5].act}
        />
        {surfaceExitAvailable && (
          <MenuRow
            i={6}
            hotkey="B"
            label="Выйти из бункера на поверхность"
            hint="Загрузить последнее сохранение и появиться у южных ворот Приёмной-9"
            focused={sel === 6}
            onFocus={() => setSel(6)}
            onClick={rows[6].act}
          />
        )}
        {editorIndex >= 0 && (
          <MenuRow
            i={editorIndex}
            hotkey="E"
            label="Редактор ARCHON"
            hint="Открыть рабочую среду сцен и моделей без выхода из игры"
            focused={sel === editorIndex}
            onFocus={() => setSel(editorIndex)}
            onClick={rows[editorIndex].act}
          />
        )}
      </nav>
      <div className="title-menu-context" aria-hidden="true">
        {selectionHint}
      </div>
    </section>
  )
}
