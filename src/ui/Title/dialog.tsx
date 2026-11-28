import { CharacterCreate } from '../CharacterCreate'
import { About } from './about'
import { Controls } from './controls'
import { LoadPane } from './load-pane'
import { SettingsPane } from './settings-pane'
import type { TitleViewState } from './useTitleController'
export function Dialog({ ctx }: { ctx: TitleViewState }) {
  const { mode, dialog, back, dialogName } = ctx
  return (
    <>
      {mode !== 'menu' && (
        <div
          ref={dialog}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={dialogName}
          className="absolute inset-0 z-30 flex items-center justify-center title-modal-bg"
        >
          {mode === 'create' && <CharacterCreate onBack={back} />}
          {mode === 'load' && <LoadPane ctx={ctx} />}
          {mode === 'settings' && <SettingsPane ctx={ctx} />}
          {mode === 'controls' && <Controls onBack={back} />}
          {mode === 'about' && <About onBack={back} />}
        </div>
      )}
    </>
  )
}
