import { useLight, type Visibility } from '../../engine/light/state'

const VIEW: Record<Visibility, { text: string; tone: string }> = {
  dark: { text: 'В ТЕМНОТЕ', tone: 'text-sky-300 border-sky-800/70' },
  dim: { text: 'ПОЛУМРАК', tone: 'text-stone-300 border-stone-600/60' },
  lit: { text: 'НА СВЕТУ', tone: 'text-amber-300 border-amber-700/60' },
}
/** Заметность нужна тому, кто крадётся, поэтому видна только в приседе. */
export function LightChip() {
  const { visibility, crouch } = useLight()
  return crouch ? <span className={`border px-1 ${VIEW[visibility].tone}`}>{VIEW[visibility].text}</span> : null
}
