import { SettingsTab } from '../Menu'
import type { TitleViewState } from './useTitleController'
export function SettingsPane({ ctx }: { ctx: TitleViewState }) {
  const { back } = ctx
  return (
    <div className="panel p-5 w-[860px] max-h-[86vh] overflow-y-auto">
      <div className="flex justify-between items-center mb-3">
        <h2 className="panel-t">Настройки</h2>
        <button className="btn" onClick={back}>
          ← Назад
        </button>
      </div>
      <SettingsTab />
    </div>
  )
}
