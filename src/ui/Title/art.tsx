import type { TitleViewState } from './useTitleController'
export const titleRuins = new URL('../../assets/title-ruins.webp', import.meta.url).href
export function TitleArt({ ctx }: { ctx: TitleViewState }) {
  const { artReady, setArtReady } = ctx
  return (
    <>
      <img
        className={`title-art ${artReady ? 'is-ready' : ''}`}
        src={titleRuins}
        alt=""
        aria-hidden="true"
        fetchPriority="high"
        decoding="async"
        onLoad={() => setArtReady(true)}
        onError={() => setArtReady(false)}
      />
      <div className="title-grade" aria-hidden="true" />
      <div className="title-grain" aria-hidden="true" />
      <div className="title-vignette" aria-hidden="true" />
      <div className="title-frame" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </div>
    </>
  )
}
