const TIME_ELAPSED = 0x88bf, DISJOINT = 0x8fbb

/** Время видеокарты на кадр. Есть не в каждом браузере, тогда остаётся null, а не выдуманное число. */
export class GpuTimer {
  private readonly gl: WebGL2RenderingContext | null
  private readonly pending: WebGLQuery[] = []
  private current: WebGLQuery | null = null
  ms: number | null = null
  constructor(context: unknown) {
    const gl = context as WebGL2RenderingContext | null
    this.gl = gl?.getExtension?.('EXT_disjoint_timer_query_webgl2') ? gl : null
  }
  begin() {
    if (!this.gl || this.current || this.pending.length > 3) return
    this.current = this.gl.createQuery()
    if (this.current) this.gl.beginQuery(TIME_ELAPSED, this.current)
  }
  end() {
    const { gl } = this
    if (!gl) return
    if (this.current) { gl.endQuery(TIME_ELAPSED); this.pending.push(this.current); this.current = null }
    while (this.pending.length && gl.getQueryParameter(this.pending[0], gl.QUERY_RESULT_AVAILABLE)) {
      const query = this.pending.shift()!
      if (!gl.getParameter(DISJOINT)) { const ms = (gl.getQueryParameter(query, gl.QUERY_RESULT) as number) / 1e6; this.ms = this.ms === null ? ms : this.ms + (ms - this.ms) * 0.1 }
      gl.deleteQuery(query)
    }
  }
}

export function gpuName(context: unknown): string {
  const gl = context as WebGL2RenderingContext | null
  const info = gl?.getExtension?.('WEBGL_debug_renderer_info')
  return String((info && gl?.getParameter(info.UNMASKED_RENDERER_WEBGL)) || gl?.getParameter?.(gl.RENDERER) || 'неизвестно')
}
