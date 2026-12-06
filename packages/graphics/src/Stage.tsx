import { useEffect, useRef, useState, type CSSProperties } from "react"
import { resolve, type BroadcastState, type WidgetId, type WidgetLayout } from "@arena/shared"
import { Booth } from "./Booth"
import { sideColor } from "./color"
import { cx } from "./cx"
import { BottomBar, ModeChip, ScoreBug, TopBar } from "./hud"
import { Intro, Result, Standby, Unset } from "./scenes"
import { Bracket } from "./Bracket"
import { SchoolLogo } from "./SchoolLogo"

export type StageProps = {
  state: BroadcastState
  preview?: boolean
  editing?: boolean
  selected?: WidgetId | null
  stream?: MediaStream | null
}

function place(layout: WidgetLayout, id: WidgetId, selected: WidgetId | null): {
  "data-widget": WidgetId
  className: string
  style: CSSProperties
} {
  const layer = 3
  return {
    "data-widget": id,
    className: selected === id ? "bx-widget is-selected" : "bx-widget",
    style: {
      transform: `translate3d(${layout.x}px, ${layout.y}px, 0) scale(${layout.scale})`,
      opacity: layout.opacity,
      zIndex: selected === id ? 8 : layer,
    },
  }
}

export function Stage({ state, preview = false, editing = false, selected = null, stream = null }: StageProps) {
  const resolved = resolve(state)
  const [shown, setShown] = useState(state.scene)
  const [wipeKey, setWipeKey] = useState(0)
  const shownRef = useRef(state.scene)

  useEffect(() => {
    if (shownRef.current === state.scene) return
    setWipeKey((key) => key + 1)
    const timer = window.setTimeout(() => {
      shownRef.current = state.scene
      setShown(state.scene)
    }, 340)
    return () => window.clearTimeout(timer)
  }, [state.scene])

  const ready = Boolean(resolved.match)
  const full = shown === "standby" || shown === "bracket" || shown === "booth" || shown === "intro" || shown === "result"
  const showHud = ready && !full

  return (
    <div
      className={cx("bx-stage", editing && "is-editing", preview && "is-preview")}
      data-scene={shown}
      style={{
        ["--a" as string]: sideColor.a,
        ["--b" as string]: sideColor.b,
      }}
    >
      {showHud && state.chrome === "frame" && preview ? (
        <div className="bx-guide">
          <span>게임 화면</span>
        </div>
      ) : null}

      {showHud && state.chrome === "frame" && state.layout.topBar.visible ? (
        <div {...place(state.layout.topBar, "topBar", selected)}>
          <TopBar resolved={resolved} />
        </div>
      ) : null}
      {showHud && state.chrome === "frame" && state.layout.bottomBar.visible ? (
        <div {...place(state.layout.bottomBar, "bottomBar", selected)}>
          <BottomBar resolved={resolved} eventName={state.eventName} />
        </div>
      ) : null}
      {showHud && state.chrome === "float" && state.layout.leftBug.visible ? (
        <div {...place(state.layout.leftBug, "leftBug", selected)}>
          <ScoreBug resolved={resolved} side="a" />
        </div>
      ) : null}
      {showHud && state.chrome === "float" && state.layout.rightBug.visible ? (
        <div {...place(state.layout.rightBug, "rightBug", selected)}>
          <ScoreBug resolved={resolved} side="b" />
        </div>
      ) : null}
      {showHud && state.chrome === "float" && state.layout.modeChip.visible ? (
        <div {...place(state.layout.modeChip, "modeChip", selected)}>
          <ModeChip resolved={resolved} />
        </div>
      ) : null}

      {!ready && shown !== "booth" && shown !== "bracket" ? <Unset eventName={state.eventName} /> : null}
      {shown === "bracket" ? <Bracket state={state} /> : null}
      {shown === "booth" ? <Booth state={state} stream={stream} /> : null}
      {ready && shown === "standby" ? <Standby state={state} /> : null}
      {ready && shown === "intro" ? <Intro state={state} /> : null}
      {ready && shown === "result" ? <Result state={state} /> : null}
      {wipeKey > 0 ? (
        <div key={wipeKey} className="bx-wipe">
          <SchoolLogo className="bx-wipe-logo" />
        </div>
      ) : null}
    </div>
  )
}
