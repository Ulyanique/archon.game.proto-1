type DockLeaf = { kind: 'leaf'; id: string }
type DockSplit = { kind: 'split'; axis: 'x' | 'y'; ratio: number; first: DockNode; second: DockNode }
type DockNode = DockLeaf | DockSplit
type PanelState = { left?: number; top?: number; width?: number; height?: number; hidden?: boolean; collapsed?: boolean; pinned?: boolean }
type DropZone = 'left' | 'right' | 'top' | 'bottom'

type DragSession = {
  panel: HTMLElement
  titlebar: HTMLElement
  pointerId: number
  startX: number
  startY: number
  offsetX: number
  offsetY: number
  width: number
  height: number
  wasDocked: boolean
  active: boolean
  targetId?: string
  zone?: DropZone
  ghost?: HTMLElement
  move?: (event: PointerEvent) => void
  finish?: (event: PointerEvent) => void
}

const leaf = (id: string): DockLeaf => ({ kind: 'leaf', id })
const makeDefaultDockTree = (): DockNode => ({
  kind: 'split', axis: 'x', ratio: 0.18,
  first: leaf('panel-hierarchy'),
  second: {
    kind: 'split', axis: 'x', ratio: 0.76,
    first: { kind: 'split', axis: 'y', ratio: 0.72, first: leaf('scene'), second: leaf('panel-create') },
    second: leaf('panel-inspector'),
  },
})
const validPanelId = (id: string, allowed: Set<string>) => id === 'scene' || allowed.has(id)

export function setupLevelEditorDocking(workspace: HTMLElement, viewport: HTMLElement) {
  const panels = [...workspace.querySelectorAll<HTMLElement>('.floating-panel')]
  const panelById = new Map(panels.map((panel) => [panel.id, panel]))
  const panelIds = new Set(panelById.keys())
  const toggles = [...document.querySelectorAll<HTMLButtonElement>('[data-panel-toggle]')]
  const panelStateKey = 'archon.level-editor.panels.v3'
  const legacyPanelStateKey = 'archon.level-editor.panels.v2'
  const dockTreeKey = 'archon.level-editor.dock.v1'
  let panelStates: Record<string, PanelState> = {}
  let dockTree: DockNode = makeDefaultDockTree()
  let saveTimer = 0
  let zIndex = 80

  try {
    const current = localStorage.getItem(panelStateKey)
    if (current) panelStates = JSON.parse(current) as Record<string, PanelState>
    else {
      const legacy = JSON.parse(localStorage.getItem(legacyPanelStateKey) ?? '{}') as Record<string, PanelState>
      panelStates = Object.fromEntries(Object.entries(legacy).map(([id, state]) => [id, { ...state, hidden: false }]))
    }
  } catch { /* ignore malformed local layout */ }
  for (const panel of panels) {
    const state = panelStates[panel.id]
    if (!state) continue
    if (typeof state.left === 'number' && typeof state.top === 'number') {
      panel.style.left = `${state.left}px`; panel.style.top = `${state.top}px`
      panel.style.right = 'auto'; panel.style.bottom = 'auto'
    }
    if (typeof state.width === 'number') panel.style.width = `${Math.max(220, state.width)}px`
    if (typeof state.height === 'number') panel.style.height = `${Math.max(82, state.height)}px`
    if (typeof state.hidden === 'boolean') { panel.dataset.userHidden = String(state.hidden); panel.hidden = state.hidden }
    else panel.dataset.userHidden = 'false'
    panel.classList.toggle('collapsed', state.collapsed === true)
    panel.classList.toggle('pinned', state.pinned === true)
    const collapse = panel.querySelector<HTMLButtonElement>('[data-panel-collapse]')!
    collapse.textContent = state.collapsed ? '▢' : '−'
    collapse.title = state.collapsed ? 'Развернуть' : 'Свернуть'
    collapse.setAttribute('aria-expanded', String(state.collapsed !== true))
    const pin = panel.querySelector<HTMLButtonElement>('[data-panel-pin]')!
    pin.textContent = state.pinned ? '◆' : '◇'
    pin.title = state.pinned ? 'Открепить панель' : 'Закрепить панель в этом месте'
    pin.setAttribute('aria-pressed', String(state.pinned === true))
  }

  const validTree = (value: unknown): value is DockNode => {
    const seen = new Set<string>()
    const walk = (node: unknown): node is DockNode => {
      if (!node || typeof node !== 'object') return false
      const item = node as Partial<DockNode>
      if (item.kind === 'leaf') {
        if (typeof item.id !== 'string' || !validPanelId(item.id, panelIds) || seen.has(item.id)) return false
        seen.add(item.id); return true
      }
      if (item.kind !== 'split' || (item.axis !== 'x' && item.axis !== 'y') || typeof item.ratio !== 'number' || item.ratio < 0.12 || item.ratio > 0.88) return false
      return walk(item.first) && walk(item.second)
    }
    if (!walk(value)) return false
    return seen.has('scene')
  }
  try {
    const stored = JSON.parse(localStorage.getItem(dockTreeKey) ?? 'null') as unknown
    if (validTree(stored)) dockTree = stored
  } catch { /* start with the scene as one dock area */ }

  const isDocked = (id: string, node: DockNode = dockTree): boolean => node.kind === 'leaf' ? node.id === id : isDocked(id, node.first) || isDocked(id, node.second)

  const dockRoot = document.createElement('div')
  dockRoot.className = 'dock-root'
  dockRoot.setAttribute('aria-label', 'Компоновка рабочих панелей')
  let viewportAnchor: HTMLElement | null = viewport
  while (viewportAnchor?.parentElement && viewportAnchor.parentElement !== workspace) viewportAnchor = viewportAnchor.parentElement
  if (viewportAnchor?.parentElement !== workspace) viewportAnchor = null
  workspace.insertBefore(dockRoot, viewportAnchor)
  const dropPreview = document.createElement('div')
  dropPreview.className = 'dock-drop-preview'
  dropPreview.hidden = true
  dockRoot.append(dropPreview)

  const storePanelStates = () => {
    for (const panel of panels) {
      const previous = panelStates[panel.id] ?? {}
      const state: PanelState = {
        ...previous,
        hidden: panel.dataset.userHidden === 'true',
        collapsed: panel.classList.contains('collapsed'),
        pinned: panel.classList.contains('pinned'),
      }
      if (!isDocked(panel.id) && !panel.hidden) {
        const workspaceBounds = workspace.getBoundingClientRect(), bounds = panel.getBoundingClientRect()
        state.left = Math.round(bounds.left - workspaceBounds.left)
        state.top = Math.round(bounds.top - workspaceBounds.top)
        state.width = Math.round(bounds.width)
        state.height = Math.round(bounds.height)
      }
      panelStates[panel.id] = state
    }
    try { localStorage.setItem(panelStateKey, JSON.stringify(panelStates)) } catch { /* local storage is optional */ }
  }
  const storeTree = () => { try { localStorage.setItem(dockTreeKey, JSON.stringify(dockTree)) } catch { /* local storage is optional */ } }
  const scheduleSave = () => {
    window.clearTimeout(saveTimer)
    saveTimer = window.setTimeout(storePanelStates, 160)
  }
  const updateToggleStates = () => {
    for (const toggle of toggles) {
      const panel = panelById.get(toggle.dataset.panelToggle ?? '')
      toggle.setAttribute('aria-pressed', String(!!panel && !panel.hidden))
    }
  }

  const removePanel = (node: DockNode, id: string): DockNode | null => {
    if (node.kind === 'leaf') return node.id === id && id !== 'scene' ? null : node
    const first = removePanel(node.first, id), second = removePanel(node.second, id)
    if (!first) return second
    if (!second) return first
    return { ...node, first, second }
  }
  const insertPanel = (node: DockNode, targetId: string, panelId: string, zone: DropZone): DockNode => {
    if (node.kind === 'leaf') {
      if (node.id !== targetId) return node
      const axis = zone === 'left' || zone === 'right' ? 'x' : 'y'
      const next = leaf(panelId)
      return { kind: 'split', axis, ratio: 0.5, first: zone === 'left' || zone === 'top' ? next : node, second: zone === 'left' || zone === 'top' ? node : next }
    }
    return { ...node, first: insertPanel(node.first, targetId, panelId, zone), second: insertPanel(node.second, targetId, panelId, zone) }
  }
  const clearDockStyle = (panel: HTMLElement) => {
    panel.classList.remove('is-docked')
    for (const property of ['left', 'top', 'right', 'bottom', 'width', 'height', 'z-index']) panel.style.removeProperty(property)
  }
  const makeDocked = (panel: HTMLElement) => {
    panel.hidden = false
    clearDockStyle(panel)
    panel.classList.add('is-docked')
  }

  const renderTree = () => {
    dockRoot.replaceChildren()
    const hasExpandedLeaf = (node: DockNode): boolean => {
      if (node.kind === 'split') return hasExpandedLeaf(node.first) || hasExpandedLeaf(node.second)
      if (node.id === 'scene') return true
      const panel = panelById.get(node.id)
      return !!panel && !panel.hidden && !panel.classList.contains('collapsed')
    }
    const compactExtent = (node: DockNode, axis: 'x' | 'y'): number => {
      if (node.kind === 'leaf') return node.id !== 'scene' && (!panelById.get(node.id) || panelById.get(node.id)!.hidden || panelById.get(node.id)!.classList.contains('collapsed')) ? 30 : 0
      const first = compactExtent(node.first, axis), second = compactExtent(node.second, axis)
      return node.axis === axis ? first + second + 5 : Math.max(first, second)
    }
    const renderNode = (node: DockNode, parentAxis?: 'x' | 'y'): HTMLElement => {
      if (node.kind === 'leaf') {
        const pane = document.createElement('div')
        pane.className = 'dock-leaf'
        pane.dataset.dockLeaf = node.id
        const panelForState = panelById.get(node.id)
        const compact = node.id !== 'scene' && !!panelForState && (panelForState.hidden || panelForState.classList.contains('collapsed'))
        if (compact) pane.classList.add('is-compact')
        if (compact && parentAxis === 'x') pane.classList.add('dock-compact-horizontal')
        if (node.id === 'scene') {
          pane.append(viewport)
          return pane
        }
        const panel = panelById.get(node.id)
        if (!panel) return pane
        if (panel.hidden) {
          pane.classList.add('dock-leaf-empty')
          const empty = document.createElement('div'); empty.className = 'dock-empty-state'
          const label = document.createElement('span'); label.textContent = `${panel.querySelector('.window-title')?.textContent?.trim() || node.id} · панель скрыта`
          const actions = document.createElement('div'); actions.className = 'dock-empty-actions'
          const show = document.createElement('button'); show.type = 'button'; show.textContent = '↩'; show.setAttribute('aria-label', 'Показать панель')
          show.title = 'Восстановить панель в этой области'
          show.addEventListener('click', () => { panel.dataset.userHidden = 'false'; panel.hidden = false; makeDocked(panel); renderTree(); updateToggleStates(); scheduleSave() })
          const float = document.createElement('button'); float.type = 'button'; float.textContent = '↗'; float.setAttribute('aria-label', 'Открепить панель'); float.title = 'Открыть плавающим окном поверх сцены'
          float.addEventListener('click', () => undockPanel(panel))
          const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'quiet-danger'; remove.textContent = '×'; remove.setAttribute('aria-label', 'Убрать область'); remove.title = 'Удалить пустую область из компоновки'
          remove.addEventListener('click', () => { dockTree = removePanel(dockTree, panel.id) ?? leaf('scene'); renderTree(); storeTree(); scheduleSave() })
          actions.append(show, float, remove); empty.append(label, actions); pane.append(empty)
        } else {
          makeDocked(panel); pane.append(panel)
        }
        return pane
      }
      const split = document.createElement('div')
      split.className = `dock-split dock-split-${node.axis}`
      const first = renderNode(node.first, node.axis), second = renderNode(node.second, node.axis)
      first.classList.add('dock-child'); second.classList.add('dock-child')
      const firstExpanded = hasExpandedLeaf(node.first), secondExpanded = hasExpandedLeaf(node.second)
      if (!firstExpanded && secondExpanded) {
        first.style.flexGrow = '0'; first.style.flexShrink = '0'; first.style.flexBasis = `${compactExtent(node.first, node.axis)}px`
        second.style.flexGrow = '1'; second.style.flexShrink = '1'; second.style.flexBasis = '0'
      } else if (firstExpanded && !secondExpanded) {
        first.style.flexGrow = '1'; first.style.flexShrink = '1'; first.style.flexBasis = '0'
        second.style.flexGrow = '0'; second.style.flexShrink = '0'; second.style.flexBasis = `${compactExtent(node.second, node.axis)}px`
      } else if (!firstExpanded && !secondExpanded) {
        first.style.flexGrow = '0'; first.style.flexShrink = '0'; first.style.flexBasis = `${compactExtent(node.first, node.axis)}px`
        second.style.flexGrow = '0'; second.style.flexShrink = '0'; second.style.flexBasis = `${compactExtent(node.second, node.axis)}px`
      } else {
        first.style.flexGrow = String(node.ratio); second.style.flexGrow = String(1 - node.ratio)
        first.style.flexShrink = '1'; second.style.flexShrink = '1'; first.style.flexBasis = '0'; second.style.flexBasis = '0'
      }
      const divider = document.createElement('div')
      divider.className = `dock-divider dock-divider-${node.axis}`
      divider.setAttribute('role', 'separator')
      divider.setAttribute('aria-orientation', node.axis === 'x' ? 'vertical' : 'horizontal')
      const accordion = !firstExpanded || !secondExpanded
      divider.classList.toggle('is-accordion', accordion)
      divider.setAttribute('aria-disabled', String(accordion))
      divider.tabIndex = accordion ? -1 : 0
      divider.addEventListener('pointerdown', (event) => {
        if (event.button !== 0 || accordion) return
        event.preventDefault(); divider.setPointerCapture(event.pointerId)
        const bounds = split.getBoundingClientRect(), total = node.axis === 'x' ? bounds.width - divider.offsetWidth : bounds.height - divider.offsetHeight
        const move = (next: PointerEvent) => {
          if (next.pointerId !== event.pointerId) return
          const coordinate = node.axis === 'x' ? next.clientX - bounds.left : next.clientY - bounds.top
          node.ratio = Math.max(0.12, Math.min(0.88, coordinate / Math.max(1, total)))
          first.style.flexGrow = String(node.ratio); second.style.flexGrow = String(1 - node.ratio)
        }
        const finish = (up: PointerEvent) => {
          if (up.pointerId !== event.pointerId) return
          divider.removeEventListener('pointermove', move); divider.removeEventListener('pointerup', finish); divider.removeEventListener('pointercancel', finish)
          if (divider.hasPointerCapture(event.pointerId)) divider.releasePointerCapture(event.pointerId)
          storeTree(); scheduleSave()
        }
        divider.addEventListener('pointermove', move); divider.addEventListener('pointerup', finish); divider.addEventListener('pointercancel', finish)
      })
      divider.addEventListener('keydown', (event) => {
        if (accordion || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight' && event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return
        const positive = event.key === 'ArrowRight' || event.key === 'ArrowDown'
        node.ratio = Math.max(0.12, Math.min(0.88, node.ratio + (positive ? 0.025 : -0.025)))
        first.style.flexGrow = String(node.ratio); second.style.flexGrow = String(1 - node.ratio); storeTree()
        event.preventDefault()
      })
      split.append(first, divider, second)
      return split
    }
    dockRoot.append(renderNode(dockTree), dropPreview)
  }

  const positionFloating = (panel: HTMLElement) => {
    panel.hidden = false
    if (panel.parentElement !== workspace) workspace.append(panel)
    const state = panelStates[panel.id] ?? {}
    const workspaceBounds = workspace.getBoundingClientRect(), bounds = panel.getBoundingClientRect()
    const width = Math.min(state.width ?? (bounds.width || 360), workspace.clientWidth)
    const height = Math.min(state.height ?? (bounds.height || 280), workspace.clientHeight)
    panel.style.width = `${width}px`; panel.style.height = `${height}px`
    const currentLeft = Number.parseFloat(panel.style.left)
    const currentTop = Number.parseFloat(panel.style.top)
    const left = Number.isFinite(currentLeft) ? currentLeft : bounds.left - workspaceBounds.left
    const top = Number.isFinite(currentTop) ? currentTop : bounds.top - workspaceBounds.top
    const maxX = Math.max(12, workspace.clientWidth - width - 12)
    const maxY = Math.max(12, workspace.clientHeight - height - 12)
    panel.style.left = `${Math.max(12, Math.min(maxX, left))}px`
    panel.style.top = `${Math.max(12, Math.min(maxY, top))}px`
    panel.style.right = 'auto'; panel.style.bottom = 'auto'; panel.style.zIndex = String(++zIndex)
  }

  const undockPanel = (panel: HTMLElement, pointer?: { clientX: number; clientY: number; offsetX: number; offsetY: number }) => {
    dockTree = removePanel(dockTree, panel.id) ?? leaf('scene')
    renderTree()
    panel.dataset.userHidden = 'false'; panel.hidden = false
    clearDockStyle(panel)
    panel.classList.remove('pinned')
    const pin = panel.querySelector<HTMLButtonElement>('[data-panel-pin]')!
    pin.textContent = '◇'; pin.title = 'Закрепить панель'; pin.setAttribute('aria-pressed', 'false')
    const state = panelStates[panel.id] ?? {}
    const width = Math.min(state.width ?? Math.min(420, workspace.clientWidth * 0.42), workspace.clientWidth)
    const height = Math.min(state.height ?? Math.min(360, workspace.clientHeight * 0.55), workspace.clientHeight)
    panel.style.width = `${width}px`; panel.style.height = `${height}px`
    const workspaceBounds = workspace.getBoundingClientRect()
    const left = pointer ? pointer.clientX - workspaceBounds.left - Math.min(pointer.offsetX, width - 24) : state.left ?? workspace.clientWidth - width - 16
    const top = pointer ? pointer.clientY - workspaceBounds.top - Math.min(pointer.offsetY, height - 24) : state.top ?? 16
    const maxX = Math.max(12, workspace.clientWidth - width - 12), maxY = Math.max(12, workspace.clientHeight - height - 12)
    panel.style.left = `${Math.max(12, Math.min(maxX, left))}px`; panel.style.top = `${Math.max(12, Math.min(maxY, top))}px`
    panel.style.right = 'auto'; panel.style.bottom = 'auto'; panel.style.zIndex = String(++zIndex)
    workspace.append(panel)
    storeTree(); storePanelStates(); updateToggleStates()
  }

  const pointToZone = (rect: DOMRect, x: number, y: number): DropZone => {
    const nx = (x - rect.left) / Math.max(1, rect.width), ny = (y - rect.top) / Math.max(1, rect.height)
    if (nx < 0.24) return 'left'
    if (nx > 0.76) return 'right'
    if (ny < 0.24) return 'top'
    if (ny > 0.76) return 'bottom'
    const distances: Array<[DropZone, number]> = [['left', nx], ['right', 1 - nx], ['top', ny], ['bottom', 1 - ny]]
    return distances.sort((a, b) => a[1] - b[1])[0]![0]
  }
  const findTarget = (x: number, y: number) => {
    const candidates = [...dockRoot.querySelectorAll<HTMLElement>('.dock-leaf')].filter((pane) => {
      const r = pane.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
    }).sort((a, b) => a.clientWidth * a.clientHeight - b.clientWidth * b.clientHeight)
    const target = candidates[0]
    if (!target) return null
    return { pane: target, id: target.dataset.dockLeaf!, zone: pointToZone(target.getBoundingClientRect(), x, y) }
  }
  const showDropPreview = (target: ReturnType<typeof findTarget>) => {
    if (!target) { dropPreview.hidden = true; return }
    const bounds = target.pane.getBoundingClientRect(), workspaceBounds = workspace.getBoundingClientRect()
    const left = bounds.left - workspaceBounds.left, top = bounds.top - workspaceBounds.top
    dropPreview.dataset.zone = target.zone
    if (target.zone === 'left') Object.assign(dropPreview.style, { left: `${left}px`, top: `${top}px`, width: `${bounds.width / 2}px`, height: `${bounds.height}px` })
    else if (target.zone === 'right') Object.assign(dropPreview.style, { left: `${left + bounds.width / 2}px`, top: `${top}px`, width: `${bounds.width / 2}px`, height: `${bounds.height}px` })
    else if (target.zone === 'top') Object.assign(dropPreview.style, { left: `${left}px`, top: `${top}px`, width: `${bounds.width}px`, height: `${bounds.height / 2}px` })
    else Object.assign(dropPreview.style, { left: `${left}px`, top: `${top + bounds.height / 2}px`, width: `${bounds.width}px`, height: `${bounds.height / 2}px` })
    dropPreview.hidden = false
  }

  const beginDrag = (session: DragSession, event: PointerEvent) => {
    const dx = event.clientX - session.startX, dy = event.clientY - session.startY
    if (!session.active && Math.hypot(dx, dy) < 6) return
    if (!session.active) {
      session.active = true
      session.panel.classList.add('is-drag-source')
      const state = panelStates[session.panel.id]
      const width = session.wasDocked ? state?.width ?? Math.min(420, workspace.clientWidth * 0.42) : session.width
      const height = session.wasDocked ? state?.height ?? Math.min(380, workspace.clientHeight * 0.56) : session.height
      const ghost = document.createElement('div')
      ghost.className = 'dock-drag-ghost'
      ghost.style.width = `${width}px`; ghost.style.height = `${Math.min(height, workspace.clientHeight)}px`
      const title = document.createElement('strong'); title.textContent = session.panel.querySelector('.window-title')?.textContent?.trim() ?? 'Панель'
      const hint = document.createElement('span'); hint.textContent = 'Перетащите к краю области, чтобы разделить её'
      ghost.append(title, hint); workspace.append(ghost); session.ghost = ghost
    }
    const workspaceBounds = workspace.getBoundingClientRect()
    const ghost = session.ghost!
    const left = Math.max(0, Math.min(workspace.clientWidth - ghost.offsetWidth, event.clientX - workspaceBounds.left - Math.min(session.offsetX, ghost.offsetWidth - 24)))
    const top = Math.max(0, Math.min(workspace.clientHeight - ghost.offsetHeight, event.clientY - workspaceBounds.top - Math.min(session.offsetY, ghost.offsetHeight - 24)))
    ghost.style.left = `${left}px`; ghost.style.top = `${top}px`
    const target = findTarget(event.clientX, event.clientY)
    if (target?.id === session.panel.id) { session.targetId = session.panel.id; session.zone = undefined; showDropPreview(null) }
    else { session.targetId = target?.id; session.zone = target?.zone; showDropPreview(target) }
  }

  const finishDrag = (session: DragSession, event: PointerEvent) => {
    session.titlebar.removeEventListener('pointermove', session.move!)
    session.titlebar.removeEventListener('pointerup', session.finish!)
    session.titlebar.removeEventListener('pointercancel', session.finish!)
    if (session.titlebar.hasPointerCapture(session.pointerId)) session.titlebar.releasePointerCapture(session.pointerId)
    session.ghost?.remove(); dropPreview.hidden = true
    session.panel.classList.remove('is-drag-source')
    if (!session.active || session.targetId === session.panel.id) return
    const workspaceBounds = workspace.getBoundingClientRect()
    if (session.targetId && session.zone) {
      if (!session.wasDocked) {
        const bounds = session.panel.getBoundingClientRect()
        panelStates[session.panel.id] = { ...panelStates[session.panel.id], left: Math.round(bounds.left - workspaceBounds.left), top: Math.round(bounds.top - workspaceBounds.top), width: Math.round(bounds.width), height: Math.round(bounds.height) }
      }
      const withoutSource = removePanel(dockTree, session.panel.id)
      dockTree = insertPanel(withoutSource ?? leaf('scene'), session.targetId, session.panel.id, session.zone)
      makeDocked(session.panel)
      renderTree(); storeTree(); storePanelStates(); updateToggleStates()
      return
    }
    if (session.wasDocked) {
      undockPanel(session.panel, { clientX: event.clientX, clientY: event.clientY, offsetX: session.offsetX, offsetY: session.offsetY })
      return
    } else {
      const x = event.clientX - workspaceBounds.left - session.offsetX
      const y = event.clientY - workspaceBounds.top - session.offsetY
      session.panel.style.left = `${Math.max(0, Math.min(workspace.clientWidth - session.width, x))}px`
      session.panel.style.top = `${Math.max(0, Math.min(workspace.clientHeight - session.height, y))}px`
      session.panel.style.right = 'auto'; session.panel.style.bottom = 'auto'
      session.panel.style.width = `${session.width}px`; session.panel.style.height = `${session.height}px`
      session.panel.style.zIndex = String(++zIndex)
    }
    storeTree(); storePanelStates(); scheduleSave()
  }

  const attachPanelDrag = (panel: HTMLElement) => {
    const titlebar = panel.querySelector<HTMLElement>('.window-titlebar')!
    titlebar.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || panel.classList.contains('pinned') || (event.target as HTMLElement).closest('button')) return
      const bounds = panel.getBoundingClientRect()
      const session: DragSession = {
        panel, titlebar, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY,
        offsetX: event.clientX - bounds.left, offsetY: event.clientY - bounds.top,
        width: bounds.width, height: bounds.height, wasDocked: isDocked(panel.id), active: false,
      }
      session.move = (moveEvent) => { if (moveEvent.pointerId === session.pointerId) beginDrag(session, moveEvent) }
      session.finish = (upEvent) => { if (upEvent.pointerId === session.pointerId) finishDrag(session, upEvent) }
      titlebar.setPointerCapture(event.pointerId)
      titlebar.addEventListener('pointermove', session.move)
      titlebar.addEventListener('pointerup', session.finish)
      titlebar.addEventListener('pointercancel', session.finish)
      event.preventDefault()
      if (!session.wasDocked) panel.style.zIndex = String(++zIndex)
    })
  }

  for (const panel of panels) {
    panel.addEventListener('pointerdown', () => { if (!isDocked(panel.id)) panel.style.zIndex = String(++zIndex) })
    attachPanelDrag(panel)
    panel.querySelector<HTMLButtonElement>('[data-panel-pin]')!.addEventListener('click', (event) => {
      event.stopPropagation()
      const pinned = panel.classList.toggle('pinned')
      const button = panel.querySelector<HTMLButtonElement>('[data-panel-pin]')!
      button.textContent = pinned ? '◆' : '◇'
      button.title = pinned ? 'Открепить панель' : 'Закрепить панель'
      button.setAttribute('aria-pressed', String(pinned))
      scheduleSave()
    })
    panel.querySelector<HTMLButtonElement>('[data-panel-collapse]')!.addEventListener('click', () => {
      panel.classList.toggle('collapsed')
      const button = panel.querySelector<HTMLButtonElement>('[data-panel-collapse]')!
      button.textContent = panel.classList.contains('collapsed') ? '▢' : '−'
      button.title = panel.classList.contains('collapsed') ? 'Развернуть' : 'Свернуть'
      button.setAttribute('aria-expanded', String(!panel.classList.contains('collapsed')))
      if (isDocked(panel.id)) renderTree()
      scheduleSave()
    })
    panel.querySelector<HTMLButtonElement>('[data-panel-close]')!.addEventListener('click', () => {
      panel.dataset.userHidden = 'true'; panel.hidden = true; scheduleSave(); renderTree(); updateToggleStates()
    })
    new ResizeObserver(() => { if (!isDocked(panel.id)) scheduleSave() }).observe(panel)
  }

  window.addEventListener('archon-editor-mode', () => {
    for (const panel of panels) if (isDocked(panel.id) && panel.dataset.userHidden !== 'true') panel.hidden = false
    renderTree(); updateToggleStates()
  })
  for (const toggle of toggles) toggle.addEventListener('click', () => {
    const panel = panelById.get(toggle.dataset.panelToggle ?? '')
    if (!panel) return
    panel.hidden = !panel.hidden
    panel.dataset.userHidden = String(panel.hidden)
    if (isDocked(panel.id)) renderTree()
    else if (!panel.hidden) positionFloating(panel)
    const menu = document.querySelector<HTMLDetailsElement>('#window-menu')
    if (menu) menu.open = false
    updateToggleStates(); scheduleSave()
  })

  window.addEventListener('archon-reset-workspace', () => {
    dockTree = makeDefaultDockTree()
    panelStates = {}
    const defaultPanels = new Set(['panel-hierarchy', 'panel-create', 'panel-inspector'])
    for (const panel of panels) {
      panel.dataset.userHidden = 'false'
      panel.hidden = !defaultPanels.has(panel.id)
      panel.classList.remove('collapsed', 'pinned')
      clearDockStyle(panel)
      const pin = panel.querySelector<HTMLButtonElement>('[data-panel-pin]')!
      pin.textContent = '◇'; pin.title = 'Закрепить панель'; pin.setAttribute('aria-pressed', 'false')
      const collapse = panel.querySelector<HTMLButtonElement>('[data-panel-collapse]')!
      collapse.textContent = '−'; collapse.title = 'Свернуть'; collapse.setAttribute('aria-expanded', 'true')
    }
    renderTree()
    for (const panel of panels) if (!defaultPanels.has(panel.id) && panel.parentElement !== workspace) workspace.append(panel)
    storeTree(); storePanelStates(); updateToggleStates()
  })
  renderTree()
  window.addEventListener('resize', () => {
    const rect = workspace.getBoundingClientRect()
    for (const panel of panels) {
      if (panel.hidden || panel.closest('.dock-leaf') || !panel.style.left || !panel.style.top) continue
      const width = panel.offsetWidth, height = panel.offsetHeight
      panel.style.left = `${Math.max(0, Math.min(workspace.clientWidth - width, Number.parseFloat(panel.style.left) || 0))}px`
      panel.style.top = `${Math.max(0, Math.min(workspace.clientHeight - height, Number.parseFloat(panel.style.top) || 0))}px`
    }
    void rect
    scheduleSave()
  })
  updateToggleStates()
}
