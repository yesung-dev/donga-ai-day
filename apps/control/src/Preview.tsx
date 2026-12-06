import { Stage } from "@arena/graphics"
import { cx } from "@arena/graphics"
import { useEffect, useRef, useState } from "react"
import type { Action, BroadcastState, LayoutMap, WidgetId } from "@arena/shared"

export function Preview({
  state,
  editing,
  selected,
  onSelect,
  dispatch,
  replaceLayout,
  releaseLayout,
  stream,
}: {
  state: BroadcastState
  editing: boolean
  selected: WidgetId | null
  onSelect: (id: WidgetId) => void
  dispatch: (action: Action) => void
  replaceLayout: (layout: LayoutMap) => void
  releaseLayout: () => void
  stream: MediaStream | null
}) {
  const frameRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.45)
  const drag = useRef<null | { id: WidgetId; px: number; py: number; x: number; y: number; layout: LayoutMap }>(null)
  const timer = useRef<number | null>(null)
  const trailing = useRef<Action | null>(null)

  useEffect(() => {
    const node = frameRef.current
    if (!node) return
    const measure = () => {
      const rect = node.getBoundingClientRect()
      const next = Math.min((rect.width - 36) / 1920, (rect.height - 28) / 1080)
      setScale(Math.max(0.12, next))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  function queue(action: Action) {
    trailing.current = action
    if (timer.current !== null) return
    timer.current = window.setTimeout(() => {
      timer.current = null
      const pending = trailing.current
      trailing.current = null
      if (pending) dispatch(pending)
    }, 40)
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!editing) return
    const target = (event.target as HTMLElement).closest("[data-widget]") as HTMLElement | null
    if (!target?.dataset.widget) return
    const id = target.dataset.widget as WidgetId
    const widget = state.layout[id]
    if (!widget) return
    onSelect(id)
    drag.current = { id, px: event.clientX, py: event.clientY, x: widget.x, y: widget.y, layout: state.layout }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const current = drag.current
    if (!current) return
    const x = Math.round(current.x + (event.clientX - current.px) / scale)
    const y = Math.round(current.y + (event.clientY - current.py) / scale)
    if (x === current.layout[current.id].x && y === current.layout[current.id].y) return
    const layout: LayoutMap = {
      ...current.layout,
      [current.id]: { ...current.layout[current.id], x, y },
    }
    current.layout = layout
    replaceLayout(layout)
    queue({ type: "patch_layout", widgetId: current.id, patch: { x, y } })
  }

  function onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    const current = drag.current
    if (!current) return
    drag.current = null
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
    trailing.current = null
    const widget = current.layout[current.id]
    if (widget.x !== current.x || widget.y !== current.y) {
      dispatch({ type: "patch_layout", widgetId: current.id, patch: { x: widget.x, y: widget.y } })
      releaseLayout()
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  return (
    <div className="cr-monitor" ref={frameRef}>
      <div className="cr-bezel">
        <div className="cr-bezel-bar">
          <span>지금 OBS에 나가는 화면</span>
          <span>
            {state.scene === "standby" || state.scene === "bracket" || state.scene === "booth" || state.scene === "intro" || state.scene === "result"
              ? "화면 전체"
              : state.chrome === "frame"
                ? "위 97 · 아래 96"
                : "게임 위에 겹침"}
          </span>
        </div>
        <div
          className={cx("cr-canvas", editing && "is-editing")}
          style={{ width: 1920 * scale, height: 1080 * scale }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div style={{ width: 1920, height: 1080, transform: `scale(${scale})`, transformOrigin: "top left" }}>
            <Stage state={state} preview editing={editing} selected={selected} stream={stream} />
          </div>
        </div>
      </div>
    </div>
  )
}
