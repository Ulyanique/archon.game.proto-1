import { ControlsInterface } from '../settings/controls-interface'
import { GraphicsAudio } from '../settings/graphics-audio'
import { KeyBindings } from '../settings/key-bindings'
import { useSettingsController } from '../settings/useSettingsController'
export function SettingsTab() {
  const ctx = useSettingsController()
  return (
    <div className="grid grid-cols-3 gap-6">
      <GraphicsAudio ctx={ctx} />
      <ControlsInterface ctx={ctx} />
      <KeyBindings ctx={ctx} />
    </div>
  )
}
