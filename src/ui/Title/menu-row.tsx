export const qualityName = (q: string) => ({ low: 'низкое', medium: 'среднее', high: 'высокое', ultra: 'ультра' })[q] ?? q

export function MenuRow({
  i,
  hotkey,
  label,
  hint,
  focused,
  disabled,
  onClick,
  onFocus,
}: {
  i: number
  hotkey: string
  label: string
  hint?: string
  focused?: boolean
  disabled?: boolean
  onClick: () => void
  onFocus: () => void
}) {
  return (
    <button
      type="button"
      className={`title-row ${focused ? 'is-focused' : ''}`}
      aria-label={label}
      aria-keyshortcuts={hotkey}
      title={hint}
      aria-describedby={hint ? `title-hint-${i}` : undefined}
      data-no-game-audio={hotkey === 'E' ? 'true' : undefined}
      disabled={disabled}
      onClick={onClick}
      onFocus={onFocus}
      onPointerEnter={() => {
        if (!disabled) onFocus()
      }}
    >
      <span className="title-row-number" aria-hidden="true">
        {String(i + 1).padStart(2, '0')}
      </span>
      <span className="title-row-copy">
        <span className="title-row-label">{label}</span>
        {hint && (
          <span id={`title-hint-${i}`} className="title-row-hint">
            {hint}
          </span>
        )}
      </span>
      <kbd className="title-row-key" aria-hidden="true">
        {hotkey}
      </kbd>
    </button>
  )
}
