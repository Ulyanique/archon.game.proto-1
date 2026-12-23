import { useEffect, useState } from 'react'
import { Box, GitBranch, Layers3, Palette, Play, Save, Gamepad2 } from 'lucide-react'

export function LevelEditorApp() {
  const [workspaceMode, setWorkspaceMode] = useState<'level' | 'models' | 'model-preview' | 'model-edit' | 'materials' | 'logic'>('models')
  const selectMode = (mode: 'level' | 'models' | 'model-preview' | 'model-edit' | 'materials' | 'logic') => {
    setWorkspaceMode(mode)
    const panels: Record<typeof mode, string[]> = {
      level: ['panel-hierarchy', 'panel-inspector'],
      models: ['panel-create', 'panel-hierarchy', 'panel-inspector'],
      'model-preview': ['panel-create'],
      'model-edit': ['panel-create', 'panel-hierarchy', 'panel-inspector', 'panel-history', 'panel-materials'],
      materials: ['panel-hierarchy', 'panel-inspector', 'panel-materials'],
      logic: ['panel-hierarchy', 'panel-inspector', 'panel-graph'],
    }
    document.querySelectorAll<HTMLElement>('.floating-panel').forEach((panel) => {
      panel.hidden = panel.dataset.userHidden === 'true' || (mode === 'model-preview' ? panel.id !== 'panel-create' : !panel.closest('.dock-leaf') && !panels[mode].includes(panel.id))
    })
    document.body.dataset.workspaceMode = mode
    window.dispatchEvent(new CustomEvent('archon-editor-mode', { detail: mode }))
    const statusMode = document.querySelector<HTMLElement>('#status-workspace')
    if (statusMode) statusMode.textContent = ({ level: 'УРОВЕНЬ', models: 'МОДЕЛИ', 'model-preview': 'ПРЕДПРОСМОТР', 'model-edit': 'МОДЕЛЬ', materials: 'МАТЕРИАЛЫ', logic: 'ЛОГИКА' } as const)[mode]
  }
  useEffect(() => {
    const menus = [...document.querySelectorAll<HTMLDetailsElement>('.menu-dropdown')]
    const closeMenus = () => menus.forEach((menu) => { menu.open = false })
    const onToggle = (event: Event) => {
      const active = event.currentTarget as HTMLDetailsElement
      if (active.open) menus.forEach((menu) => { if (menu !== active) menu.open = false })
    }
    const onPointerDown = (event: PointerEvent) => {
      const current = (event.target as HTMLElement).closest<HTMLDetailsElement>('.menu-dropdown')
      if (!current) closeMenus()
      else menus.forEach((menu) => { if (menu !== current) menu.open = false })
    }
    const onClick = (event: MouseEvent) => {
      if ((event.target as HTMLElement).closest('.menu-popover button')) closeMenus()
    }
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') closeMenus() }
    menus.forEach((menu) => menu.addEventListener('toggle', onToggle))
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('click', onClick)
    document.addEventListener('keydown', onKeyDown)
    const onResetWorkspace = () => selectMode('models')
    const onModelPreview = () => selectMode('model-preview')
    const onCloseModelPreview = () => selectMode('models')
    const onModelAuthoring = () => selectMode('model-edit')
    const onCloseModelAuthoring = () => selectMode('models')
    const onRestoreWorkspace = (event: Event) => {
      const mode = (event as CustomEvent<'level' | 'models' | 'model-edit' | 'materials' | 'logic'>).detail
      if (mode === 'level' || mode === 'models' || mode === 'model-edit' || mode === 'materials' || mode === 'logic') selectMode(mode)
    }
    window.addEventListener('archon-restore-workspace', onRestoreWorkspace)
    window.addEventListener('archon-reset-workspace', onResetWorkspace)
    window.addEventListener('archon-model-preview', onModelPreview)
    window.addEventListener('archon-close-model-preview', onCloseModelPreview)
    window.addEventListener('archon-model-authoring', onModelAuthoring)
    window.addEventListener('archon-close-model-authoring', onCloseModelAuthoring)
    // Mount the scene controller after React creates the workbench DOM, then apply the default workspace.
    void import('./level-editor').then(() => selectMode('models'))
    return () => {
      menus.forEach((menu) => menu.removeEventListener('toggle', onToggle))
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('click', onClick)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('archon-restore-workspace', onRestoreWorkspace)
      window.removeEventListener('archon-reset-workspace', onResetWorkspace)
      window.removeEventListener('archon-model-preview', onModelPreview)
      window.removeEventListener('archon-close-model-preview', onCloseModelPreview)
      window.removeEventListener('archon-model-authoring', onModelAuthoring)
      window.removeEventListener('archon-close-model-authoring', onCloseModelAuthoring)
    }
  }, [])

  return (
    <div className="app">
      <header className="top">
        <span className="brand"><span className="brand-mark">A</span><span>ARCHON</span></span>
        <nav className="program-menus" aria-label="Главное меню редактора">
          <details className="menu-dropdown"><summary>Файл</summary><div className="menu-popover">
            <button id="new-level" type="button">Новый уровень <kbd>Ctrl+N</kbd></button>
            <button id="load" type="button">Открыть уровень…</button>
            <button type="button" data-command="duplicate-level">Сохранить копию уровня…</button>
            <div className="menu-divider" />
            <button type="button" data-command="save">Сохранить <kbd>Ctrl+S</kbd></button>
            <button type="button" data-command="rename-level">Переименовать текущий уровень…</button>
            <button type="button" data-command="restore-backup">Восстановить предыдущую версию…</button>
            <button type="button" data-command="playtest">Тестировать уровень</button>
            <div className="menu-divider" />
            <button type="button" data-command="exit-editor">Выйти в главное меню</button>
          </div></details>
          <details className="menu-dropdown"><summary>Правка</summary><div className="menu-popover">
            <button type="button" data-command="undo">Отменить <kbd>Ctrl+Z</kbd></button>
            <button type="button" data-command="redo">Повторить <kbd>Ctrl+Shift+Z</kbd></button>
            <div className="menu-divider" />
            <button type="button" data-command="duplicate">Дублировать <kbd>Ctrl+D</kbd></button>
            <button type="button" data-command="delete">Удалить <kbd>Del</kbd></button>
          </div></details>
          <details className="menu-dropdown"><summary>Добавить</summary><div className="menu-popover">
            <button type="button" data-add-model="box">Куб / блок</button>
            <button type="button" data-add-model="cylinder">Цилиндр</button>
            <button type="button" data-add-model="sphere">Сфера</button>
            <button type="button" data-add-model="barrel">Бочка</button>
            <button type="button" data-add-model="crate">Ящик</button>
            <div className="menu-divider" />
            <button type="button" data-command="add-floor">Платформа пола 20 × 20</button>
            <button type="button" data-command="draw-wall" aria-pressed="false">Инструмент стены</button>
            <button type="button" data-command="add-trigger">Триггер события + Blueprint</button>
            <button type="button" data-show-panel="panel-create">Другие модели…</button>
          </div></details>
          <details className="menu-dropdown"><summary>Инструменты</summary><div className="menu-popover">
            <button type="button" data-tool-mode="translate">Перемещение <kbd>W</kbd></button>
            <button type="button" data-tool-mode="rotate">Вращение <kbd>E</kbd></button>
            <button type="button" data-tool-mode="scale">Масштаб <kbd>R</kbd></button>
            <div className="menu-divider" />
            <button type="button" data-command="focus">Фокус на объекте <kbd>F</kbd></button>
            <button type="button" data-command="frame">Показать весь уровень <kbd>Home</kbd></button>
          </div></details>
          <details id="window-menu" className="menu-dropdown"><summary>Окна</summary><div className="menu-popover menu-grid">
            <button type="button" data-panel-toggle="panel-create">Создание модели</button>
            <button type="button" data-panel-toggle="panel-hierarchy">Иерархия</button>
            <button type="button" data-panel-toggle="panel-inspector">Инспектор</button>
            <button type="button" data-panel-toggle="panel-spawn">Точка старта</button>
            <button type="button" data-panel-toggle="panel-start">Стартовые условия</button>
            <button type="button" data-panel-toggle="panel-audio">Музыка / звук уровня</button>
            <button type="button" data-panel-toggle="panel-materials">Библиотека материалов</button>
            <button type="button" data-panel-toggle="panel-graph">Blueprint-граф</button>
            <button type="button" data-panel-toggle="panel-quests">Квесты</button>
            <button type="button" data-panel-toggle="panel-scene">Сцена и сетка</button>
            <button type="button" data-panel-toggle="panel-lighting">Освещение / атмосфера</button>
            <button type="button" data-panel-toggle="panel-history">История / привязка</button>
            <div className="menu-divider" />
            <button type="button" data-command="reset-layout">Сбросить раскладку</button>
          </div></details>
          <details className="menu-dropdown"><summary>Справка</summary><div className="menu-popover help-popover">
            <span>ЛКМ — выбрать объект</span><span>ПКМ — контекстное меню</span><span>W / E / R — трансформ</span><span>F — фокус · Home — весь уровень</span><span>Панели — тянуть; край области — разделить; вне сцены — плавающая</span><span>Ctrl+S — сохранить</span>
          </div></details>
        </nav>
        <nav className="workspace-modes" aria-label="Режим рабочей среды">
          <button type="button" className={workspaceMode === 'level' ? 'active' : ''} aria-current={workspaceMode === 'level' ? 'page' : undefined} onClick={() => selectMode('level')}><Layers3 className="toolbar-icon" aria-hidden="true" />Уровень</button>
          <button type="button" className={workspaceMode === 'models' ? 'active' : ''} aria-current={workspaceMode === 'models' ? 'page' : undefined} onClick={() => selectMode('models')}><Box className="toolbar-icon" aria-hidden="true" />Модели</button>
          <button type="button" className={workspaceMode === 'materials' ? 'active' : ''} aria-current={workspaceMode === 'materials' ? 'page' : undefined} onClick={() => selectMode('materials')}><Palette className="toolbar-icon" aria-hidden="true" />Материалы</button>
          <button type="button" className={workspaceMode === 'logic' ? 'active' : ''} aria-current={workspaceMode === 'logic' ? 'page' : undefined} onClick={() => selectMode('logic')}><GitBranch className="toolbar-icon" aria-hidden="true" />Логика</button>
        </nav>
        <span className="top-separator" />
        <input id="level-search" type="search" placeholder="Найти уровень…" aria-label="Поиск уровня" title="Фильтр списка уровней" />
        <select id="levels" aria-label="Уровень" title="Открыть уровень из репозитория" />
        <button id="refresh-levels" type="button" title="Обновить список уровней" aria-label="Обновить список уровней">↻</button>
        <input id="level-name" defaultValue="starter-bunker" aria-label="Имя уровня" title="Имя файла в levels/editor" />
        <button id="save" className="primary top-action" title="Сохранить в репозиторий"><Save className="toolbar-icon" aria-hidden="true" />Сохранить</button>
        <button id="playtest" className="top-action" title="Тестировать уровень"><Play className="toolbar-icon" aria-hidden="true" />Тест</button>
        <button id="exit-workbench" className="top-action exit-workbench" type="button" title="Вернуться в игру"><Gamepad2 className="toolbar-icon" aria-hidden="true" />Игра</button>
      </header>
      <main className="workspace">
        <section id="viewport" className="viewport" aria-label="3D-вид уровня">
          <div className="canvas-help">ЛКМ — выбрать · Gizmo — редактировать · перетащите кольцо маркера, чтобы переместить точку старта; стрелку или Shift+перетаскивание — повернуть · колёсико — зум · ПКМ — орбита</div>
          <div id="wall-tool-options" className="wall-tool-options" hidden aria-label="Параметры инструмента стен">
            <strong>Стена</strong>
            <label>Высота <input id="wall-height" type="number" min="0.2" max="20" step="0.1" defaultValue="3" /> м</label>
            <label>Толщина <input id="wall-thickness" type="number" min="0.05" max="2" step="0.05" defaultValue="0.2" /> м</label>
            <span>Esc — завершить</span>
          </div>
          <div id="model-preview-overlay" className="model-preview-overlay" hidden><span id="model-preview-name">Предпросмотр модели</span><small>ЛКМ — орбита · колесо — масштаб</small><button id="source-patch-review-button" type="button" hidden>Сверить исходник</button><button id="model-preview-return" type="button">Вернуться к сцене уровня</button></div>
        </section>

        <section id="panel-create" className="floating-panel" data-panel="create" aria-label="Создание модели">
          <header className="window-titlebar"><span className="window-title">Браузер содержимого <span id="asset-count" className="pill">0</span></span><span className="window-controls"><button type="button" data-panel-pin title="Закрепить панель" aria-pressed="false">◇</button><button type="button" data-panel-collapse title="Свернуть" aria-expanded="true">−</button><button type="button" data-panel-close title="Скрыть">×</button></span></header>
          <div className="window-content asset-browser-content">
            <div className="asset-browser-toolbar"><input id="asset-search" type="search" placeholder="Поиск объектов…" aria-label="Поиск объектов" /><select id="asset-category" aria-label="Категория объектов"><option value="all">Все категории</option><option value="primitive">Примитивы</option><option value="props">Предметы и декор</option><option value="light">Освещение</option><option value="kit">Игровой набор</option><option value="vehicle">Транспорт</option><option value="actors">Акторы</option><option value="weapons">Оружие</option><option value="furniture">Мебель</option><option value="devices">Устройства</option></select><button id="asset-view-toggle" type="button" aria-pressed="false" title="Переключить вид списка">☷</button><button id="add-model" title="Добавить выбранный объект">＋ В сцену</button></div>
            <select id="model-picker" className="asset-picker-hidden" aria-label="Выбранный объект" hidden />
            <div id="asset-browser" className="asset-browser-grid" aria-label="Библиотека моделей" />
            <div className="small asset-browser-hint">Перетащите объект в сцену · двойной щелчок — добавить в центре сцены</div>
            <div className="asset-browser-actions"><button id="preview-model" type="button">Показать отдельно</button><button id="edit-runtime-model" type="button" hidden>Редактировать детали багги</button><button id="close-model-preview" type="button" hidden>Вернуться к уровню</button></div>
            <div id="model-library-controls" className="model-library-controls"><button id="new-model-assembly" type="button">Новая составная модель</button><select id="saved-models" aria-label="Составная модель из репозитория"><option value="">Мои модели…</option></select><button id="open-model-assembly" type="button">Открыть</button></div>
            <div id="model-authoring-controls" className="model-authoring-controls" hidden><input id="model-assembly-name" aria-label="Имя составной модели" placeholder="Имя модели в репозитории" /><button id="save-model-assembly" type="button" className="primary">Сохранить модель</button><button id="close-model-assembly" type="button">К уровню</button></div>
          </div>
        </section>

        <section id="panel-hierarchy" className="floating-panel" data-panel="hierarchy" aria-label="Иерархия объектов">
          <header className="window-titlebar"><span className="window-title">Иерархия <span id="object-count" className="pill">0</span></span><span className="window-controls"><button type="button" data-panel-pin title="Закрепить панель" aria-pressed="false">◇</button><button type="button" data-panel-collapse title="Свернуть" aria-expanded="true">−</button><button type="button" data-panel-close title="Скрыть">×</button></span></header>
          <div className="window-content hierarchy-content">
            <div className="hierarchy-tools"><input id="object-search" type="search" placeholder="Найти объект…" aria-label="Поиск в иерархии" /><select id="object-filter" aria-label="Фильтр объектов"><option value="all">Все</option><option value="gameplay">Игровые роли</option><option value="models">Модели</option><option value="lights">Свет</option></select></div>
            <div id="object-filter-count" className="hierarchy-filter-count" aria-live="polite" />
            <div id="object-list" className="object-list" />
            <div className="actions hierarchy-actions"><button id="add-selected-asset" type="button">＋ Добавить</button><button id="delete-selected-object" type="button" className="danger" disabled>Удалить</button><button id="focus-selected">Фокус · F</button><button id="frame-level">Весь уровень · Home</button></div>
          </div>
        </section>

        <section id="panel-inspector" className="floating-panel" data-panel="inspector" aria-label="Инспектор модели">
          <header className="window-titlebar"><span className="window-title">Инспектор</span><span className="window-controls"><button type="button" data-panel-pin title="Закрепить панель" aria-pressed="false">◇</button><button type="button" data-panel-collapse title="Свернуть" aria-expanded="true">−</button><button type="button" data-panel-close title="Скрыть">×</button></span></header>
          <div className="window-content"><div id="inspector-content" className="empty">Выберите объект в иерархии или на сцене.</div></div>
        </section>

        <section id="panel-spawn" hidden className="floating-panel" data-panel="spawn" aria-label="Точка старта игрока">
          <header className="window-titlebar"><span className="window-title">Точка старта игрока</span><span className="window-controls"><button type="button" data-panel-pin title="Закрепить панель" aria-pressed="false">◇</button><button type="button" data-panel-collapse title="Свернуть" aria-expanded="true">−</button><button type="button" data-panel-close title="Скрыть">×</button></span></header>
          <div className="window-content">
            <div id="spawn-fields" />
            <button id="spawn-from-selected" className="full">Поставить у выбранной модели</button>
            <div className="small" style={{ marginTop: 6 }}>Маркер задаёт позицию и направление появления в playtest.</div>
          </div>
        </section>

        <section id="panel-start" hidden className="floating-panel" data-panel="start" aria-label="Стартовые условия playtest">
          <header className="window-titlebar"><span className="window-title">Стартовые условия</span><span className="window-controls"><button type="button" data-panel-pin title="Закрепить панель" aria-pressed="false">◇</button><button type="button" data-panel-collapse title="Свернуть" aria-expanded="true">−</button><button type="button" data-panel-close title="Скрыть">×</button></span></header>
          <div className="window-content"><div id="start-state-editor" className="small" /></div>
        </section>

        <section id="panel-lighting" hidden className="floating-panel" data-panel="lighting" aria-label="Окружение уровня">
          <header className="window-titlebar"><span className="window-title">Окружение уровня</span><span className="window-controls"><button type="button" data-panel-pin title="Закрепить панель" aria-pressed="false">◇</button><button type="button" data-panel-collapse title="Свернуть" aria-expanded="true">−</button><button type="button" data-panel-close title="Скрыть">×</button></span></header>
          <div className="window-content"><div id="environment-editor" className="small" /></div>
        </section>

        <section id="panel-audio" hidden className="floating-panel" data-panel="audio" aria-label="Музыка и звук уровня">
          <header className="window-titlebar"><span className="window-title">Звук уровня</span><span className="window-controls"><button type="button" data-panel-pin title="Закрепить панель" aria-pressed="false">◇</button><button type="button" data-panel-collapse title="Свернуть" aria-expanded="true">−</button><button type="button" data-panel-close title="Скрыть">×</button></span></header>
          <div id="audio-editor" className="window-content" />
        </section>

        <section id="panel-materials" hidden className="floating-panel" data-panel="materials" aria-label="Библиотека материалов">
          <header className="window-titlebar"><span className="window-title">Материалы уровня <span id="material-count" className="pill">0</span></span><span className="window-controls"><button type="button" data-panel-pin title="Закрепить панель" aria-pressed="false">◇</button><button type="button" data-panel-collapse title="Свернуть" aria-expanded="true">−</button><button type="button" data-panel-close title="Скрыть">×</button></span></header>
          <div id="material-editor" className="window-content" />
        </section>

        <section id="panel-graph" hidden className="floating-panel blueprint-panel" data-panel="graph" aria-label="Blueprint-граф логики">
          <header className="window-titlebar"><span className="window-title">Blueprint · логика уровня</span><span className="window-controls"><button type="button" data-panel-pin title="Закрепить панель" aria-pressed="false">◇</button><button type="button" data-panel-collapse title="Свернуть" aria-expanded="true">−</button><button type="button" data-panel-close title="Скрыть">×</button></span></header>
          <div id="blueprint-editor" className="window-content blueprint-content" />
        </section>

        <section id="panel-quests" hidden className="floating-panel" data-panel="quests" aria-label="Авторские квесты">
          <header className="window-titlebar"><span className="window-title">Авторские квесты</span><span className="window-controls"><button type="button" data-panel-pin title="Закрепить панель" aria-pressed="false">◇</button><button type="button" data-panel-collapse title="Свернуть" aria-expanded="true">−</button><button type="button" data-panel-close title="Скрыть">×</button></span></header>
          <div className="window-content"><div id="quest-editor" className="small">Добавьте квест для уровня.</div></div>
        </section>

        <section id="panel-history" hidden className="floating-panel" data-panel="history" aria-label="История редактирования">
          <header className="window-titlebar"><span className="window-title">История / привязка</span><span className="window-controls"><button type="button" data-panel-pin title="Закрепить панель" aria-pressed="false">◇</button><button type="button" data-panel-collapse title="Свернуть" aria-expanded="true">−</button><button type="button" data-panel-close title="Скрыть">×</button></span></header>
          <div className="window-content">
            <div className="actions"><button id="undo">↶ Отменить</button><button id="redo">↷ Повторить</button></div>
            <div className="transform-preferences">
              <label className="small transform-snap-toggle"><input id="snap-toggle" type="checkbox" defaultChecked /> Привязка к сетке</label>
              <button id="transform-space" type="button" aria-pressed="false" title="Переключить локальные и мировые оси">Локальные оси</button>
              <label className="small">Шаг позиции<select id="snap-translation-step" aria-label="Шаг привязки позиции" defaultValue="0.25"><option value="0.1">0,1 м</option><option value="0.25">0,25 м</option><option value="0.5">0,5 м</option><option value="1">1 м</option></select></label>
              <label className="small">Шаг поворота<select id="snap-rotation-step" aria-label="Шаг привязки поворота" defaultValue="15"><option value="5">5°</option><option value="15">15°</option><option value="30">30°</option><option value="45">45°</option></select></label>
            </div>
            <div className="small" style={{ marginTop: 8 }}>Ctrl/Cmd+S сохранить · Ctrl/Cmd+D дублировать · Delete удалить · W/E/R — трансформ · F — фокус · Home — весь уровень</div>
          </div>
        </section>

        <section id="panel-scene" hidden className="floating-panel" data-panel="scene" aria-label="Настройки вида сцены">
          <header className="window-titlebar"><span className="window-title">Сцена и сетка</span><span className="window-controls"><button type="button" data-panel-pin title="Закрепить панель" aria-pressed="false">◇</button><button type="button" data-panel-collapse title="Свернуть" aria-expanded="true">−</button><button type="button" data-panel-close title="Скрыть">×</button></span></header>
          <div className="window-content scene-view-settings">
            <label><input id="editor-grid-visible" type="checkbox" defaultChecked /> Сетка отображения</label>
            <label className="scene-grid-step">Шаг линий сетки<select id="editor-grid-step" aria-label="Шаг линий сетки"><option value="0.25">0,25 м</option><option value="0.5">0,5 м</option><option value="1">1 м</option><option value="2">2 м</option><option value="5">5 м</option></select></label>
            <label><input id="editor-axes-visible" type="checkbox" defaultChecked /> Оси XYZ</label>
            <label><input id="editor-ground-visible" type="checkbox" defaultChecked /> Плоскость сцены</label>
            <p className="small">Видимость сетки не зависит от привязки трансформа к шагу.</p>
            <button id="open-level-environment" type="button">Настроить фон, туман и свет уровня…</button>
          </div>
        </section>
      </main>
      <dialog id="source-patch-review-dialog" className="source-patch-review-dialog" aria-labelledby="source-patch-review-title">
        <header className="source-patch-review-header"><div><h2 id="source-patch-review-title">Сверка authored patch</h2><p id="source-patch-review-summary" role="status" /></div><button id="source-patch-review-close" type="button" aria-label="Закрыть">×</button></header>
        <div id="source-patch-review-list" className="source-patch-review-list" />
        <footer><span>Изменения применяются локально; сохраните модель, чтобы записать миграцию. Backup создаётся автоматически.</span><button id="source-patch-review-done" type="button" className="primary">Готово</button></footer>
      </dialog>
      <footer className="statusbar" aria-label="Информация о сцене и выделении">
        <span className="status-chip"><i className="status-dot" /> <span id="status-workspace">МОДЕЛИ</span></span>
        <span className="status-item"><b>Объект</b><span id="status-selection">ничего не выбрано</span></span>
        <span className="status-item status-transform"><b id="status-tool">Перемещение</b><span id="status-transform">X 0.00&nbsp; Y 0.00&nbsp; Z 0.00</span></span>
        <span className="status-item"><b>Сцена</b><span id="status-object-count">0 объектов</span></span>
        <span className="recovery-indicator" role="status" aria-live="polite"><i className="status-dot" /><span id="recovery-state">Восстановление…</span></span>
        <span className="status-spacer" />
        <span id="save-state" className="save-state">Подключение…</span>
        <span className="status-coordinate" id="status-coordinate">Мир · метры</span>
      </footer>
      <div id="editor-loading" className="workbench-loading" role="status" aria-live="polite">
        <div className="workbench-loading-card">
          <div className="workbench-loading-kicker">ARCHON / EDITOR</div>
          <div id="editor-loading-label" className="workbench-loading-label">Подготовка редактора…</div>
          <div className="workbench-loading-track"><div id="editor-loading-progress" className="workbench-loading-fill" style={{ width: '4%' }} /></div>
          <div id="editor-loading-percent" className="workbench-loading-percent">04%</div>
        </div>
      </div>
      <div id="game-mode" className="game-mode" hidden>
        <iframe id="game-preview" title="Игровой режим тестового уровня" allow="fullscreen; pointer-lock; gamepad" />
        <div className="game-mode-bar"><span className="game-mode-label">PLAY MODE</span><button id="exit-playtest" type="button">⏹ Вернуться в редактор</button></div>
        <div id="game-loading" className="workbench-loading game-loading" role="status" aria-live="polite" hidden>
          <div className="workbench-loading-card">
            <div className="workbench-loading-kicker">ARCHON / PLAY MODE</div>
            <div id="game-loading-label" className="workbench-loading-label">Подготовка игрового уровня…</div>
            <div className="workbench-loading-track"><div id="game-loading-progress" className="workbench-loading-fill" style={{ width: '4%' }} /></div>
            <div id="game-loading-percent" className="workbench-loading-percent">04%</div>
          </div>
        </div>
      </div>
    </div>
  )
}
