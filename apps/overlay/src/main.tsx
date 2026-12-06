import { Stage, useBroadcast, useRemoteCamera } from "@arena/graphics"
import "@arena/graphics/styles.css"
import { useEffect } from "react"
import { createRoot } from "react-dom/client"
import "./overlay.css"

function useFit() {
  useEffect(() => {
    const apply = () => {
      const scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080)
      document.documentElement.style.setProperty("--fit", String(scale > 0 ? scale : 1))
    }
    apply()
    window.addEventListener("resize", apply)
    return () => window.removeEventListener("resize", apply)
  }, [])
}

function Overlay() {
  const { state, status, send, bindSignal } = useBroadcast("overlay")
  const stream = useRemoteCamera(send, bindSignal, status)
  useFit()
  return <div className="bx-fit">{state ? <Stage state={state} stream={stream} /> : null}</div>
}

const root = document.getElementById("root")
if (root) createRoot(root).render(<Overlay />)
