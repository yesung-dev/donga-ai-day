import { useEffect, useRef } from "react"
import type { BroadcastState } from "@arena/shared"
import { SchoolLogo } from "./SchoolLogo"

export function Booth({ state, stream }: { state: BroadcastState; stream: MediaStream | null }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const message = stream ? "" : state.cameraLabel ? "콘솔에서 카메라 영상을 받는 중입니다" : "콘솔에서 카메라를 선택하세요"

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.srcObject = stream
    if (stream) void video.play().catch(() => undefined)
    return () => {
      video.srcObject = null
    }
  }, [stream])

  return (
    <section className="bx-booth">
      <video ref={videoRef} autoPlay muted playsInline />
      {message ? <div className="bx-booth-empty">{message}</div> : null}
      <SchoolLogo className="bx-booth-logo" />
      {state.casters.map((name, index) =>
        name.trim() ? (
          <b key={index} className={index === 0 ? "bx-booth-caster is-a" : "bx-booth-caster is-b"}>
            {name}
          </b>
        ) : null,
      )}
      <footer className="bx-booth-bar">
        <strong className="bx-booth-event">{state.eventName}</strong>
      </footer>
    </section>
  )
}
