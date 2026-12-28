import { useEffect, useRef, useState } from 'react'
import type { Preview } from '../library/catalog'
import { Icon, type IconName } from './icons'
import { thumbnails } from './viewport-ref'

/** Миниатюра рисуется только когда карточка появилась на экране. */
export function Thumb({ preview, icon = 'model', live }: { preview: Preview; icon?: IconName; live?: boolean }) {
  const box = useRef<HTMLSpanElement>(null)
  const [url, setUrl] = useState('')
  const swatch = preview && 'swatch' in preview ? preview.swatch : null
  const key = preview && ('graph' in preview ? preview.graph : 'mesh' in preview ? preview.mesh : preview)
  useEffect(() => {
    if (!preview || swatch) return
    let alive = true
    const load = () => { const wait = live ? 180 : 0; const timer = setTimeout(() => void thumbnails()?.get(preview).then((value) => { if (alive) setUrl(value) }).catch(() => undefined), wait); return () => clearTimeout(timer) }
    let cancel = () => {}
    const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) { observer.disconnect(); cancel = load() } }, { rootMargin: '80px' })
    observer.observe(box.current!)
    return () => { alive = false; cancel(); observer.disconnect() }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return <span ref={box} className="st-thumb">{swatch ? <i className="st-swatch" style={{ background: swatch }} /> : url ? <img src={url} alt="" draggable={false} /> : <Icon name={icon} size={20} />}</span>
}
