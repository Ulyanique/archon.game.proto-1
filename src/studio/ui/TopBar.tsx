import { useShallow } from 'zustand/react/shallow'
import { redo, setStudio, undo, useStudio, type SaveState } from '../state/store'
import { flushDraft, saveScene } from '../state/session'
import { play, stop, warmGame } from '../play/controller'
import { IconButton } from './fields'
import { Icon } from './icons'
import { SceneMenu } from './SceneMenu'

const SAVE: Record<SaveState, string> = { saved: 'Сохранено', draft: 'Черновик', saving: 'Сохранение…', error: 'Не сохранено', readonly: 'Только чтение' }
export async function exitStudio() {
  await flushDraft()
  if (window.parent !== window) window.parent.postMessage({ channel: 'archon-editor-exit' }, window.location.origin)
  else window.location.href = new URL('../', window.location.href).href
}
export function TopBar() {
  const { saveState, saveError, past, future, play: state, panel, library } = useStudio(useShallow((value) => ({ saveState: value.saveState, saveError: value.saveError, past: value.past, future: value.future, play: value.play, panel: value.panel, library: value.library })))
  return (
    <header className="st-top">
      <IconButton icon="exit" label="Выйти в игру" onClick={() => void exitStudio()} />
      <SceneMenu />
      <button type="button" className="st-save" data-state={saveState} title={saveError ?? 'Сохранить · Ctrl+S'} onClick={() => void saveScene()}>{SAVE[saveState]}</button>
      <IconButton icon="undo" label={past.length ? `Отменить: ${past[past.length - 1].label}` : 'Отменять нечего'} keys="Ctrl+Z" disabled={!past.length} onClick={undo} />
      <IconButton icon="redo" label={future.length ? `Повторить: ${future[future.length - 1].label}` : 'Повторять нечего'} keys="Ctrl+Shift+Z" disabled={!future.length} onClick={redo} />
      <span className="st-gap" />
      {state === 'idle' ? <button type="button" className="st-play" onPointerEnter={warmGame} onFocus={warmGame} onClick={() => void play()} title="Играть · F5"><Icon name="play" size={12} />Играть</button> : <button type="button" className="st-play" data-on onClick={stop} title="Остановить · F8"><Icon name="stop" size={12} />{state === 'loading' ? 'Запуск…' : 'Стоп'}</button>}
      <span className="st-gap" />
      <IconButton icon="library" label="Библиотека" keys="Space" active={library} onClick={() => setStudio({ library: !library })} />
      <IconButton icon="search" label="Поиск команд" keys="Ctrl+K" onClick={() => setStudio({ palette: true })} />
      <IconButton icon="help" label="Клавиши" keys="F1" onClick={() => setStudio({ help: true })} />
      <nav className="st-tabs" aria-label="Панель свойств">{([['object', 'Объект'], ['world', 'Мир'], ['menu', 'Меню игры']] as const).map(([id, name]) => <button key={id} type="button" aria-pressed={panel === id} onClick={() => setStudio({ panel: id })}>{name}</button>)}</nav>
    </header>
  )
}
