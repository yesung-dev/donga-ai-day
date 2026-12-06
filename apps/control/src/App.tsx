import { cx, useBroadcast, useLocalCamera } from "@arena/graphics"
import { widgetList, type SceneId, type WidgetId } from "@arena/shared"
import { useEffect, useState } from "react"
import { Desk } from "./Desk"
import { Preview } from "./Preview"
import { SceneRail } from "./SceneRail"

export function App() {
  const { state, presence, status, dispatch, replaceLayout, releaseLayout, send, bindSignal } = useBroadcast("control")
  const stream = useLocalCamera(state?.cameraLabel ?? null, send, bindSignal)
  const [editing, setEditing] = useState(false)
  const [selected, setSelected] = useState<WidgetId>("topBar")

  useEffect(() => {
    if (!state) return
    const visible = widgetList.filter((widget) => widget.chrome === state.chrome)
    if (!visible.some((widget) => widget.id === selected) && visible[0]) setSelected(visible[0].id)
  }, [state, selected])

  if (!state) {
    return (
      <div className="cr-boot">
        <span>{status === "offline" ? "끊김" : "연결"}</span>
        <strong>{status === "offline" ? "서버에 연결할 수 없습니다" : "연결 중"}</strong>
        <p>npm run dev</p>
      </div>
    )
  }

  const onAir = status === "open" && presence.overlay > 0

  function choose(scene: SceneId) {
    dispatch({ type: "set_scene", scene })
  }

  return (
    <div className="cr">
      <header className="cr-header">
        <div className="cr-brand">
          <i />
          <div>
            <strong>운영</strong>
            <span>오른쪽에서 수정</span>
          </div>
        </div>
        <div className="cr-event-read">{state.eventName}</div>
        <div className={cx("cr-presence", onAir && "is-hot")}>
          <i className="cr-tally" />
          <b>{status !== "open" ? "서버 끊김" : onAir ? "OBS 연결됨" : "OBS 없음"}</b>
          <span>{onAir ? "바꾼 내용이 방송에 나갑니다" : "OBS에 오버레이를 넣으세요"}</span>
        </div>
      </header>
      <aside className="cr-side">
        <Preview
          state={state}
          editing={editing}
          selected={selected}
          onSelect={setSelected}
          dispatch={dispatch}
          replaceLayout={replaceLayout}
          releaseLayout={releaseLayout}
          stream={stream}
        />
        <SceneRail scene={state.scene} onSelect={choose} />
      </aside>
      <Desk
        state={state}
        dispatch={dispatch}
        editing={editing}
        selected={selected}
        onEdit={setEditing}
        onSelect={setSelected}
      />
    </div>
  )
}
