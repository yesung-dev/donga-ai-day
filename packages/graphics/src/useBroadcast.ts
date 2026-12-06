import { useCallback, useEffect, useRef, useState } from "react"
import { reducer, type Action, type BroadcastState, type LayoutMap, type Presence } from "@arena/shared"

export type LinkStatus = "connecting" | "open" | "offline"
export type ClientRole = "overlay" | "control"

export type RtcMessage = {
  type: "rtc"
  peerId: string
  kind: "hello" | "offer" | "answer" | "ice"
  data?: RTCSessionDescriptionInit | RTCIceCandidateInit
}

function socketUrl(role: ClientRole): string {
  const port = window.location.port
  const host = port === "5173" || port === "5174" ? `${window.location.hostname}:4173` : window.location.host
  const protocol = window.location.protocol === "https:" ? "wss" : "ws"
  return `${protocol}://${host}/ws?role=${role}`
}

export function useBroadcast(role: ClientRole) {
  const [state, setState] = useState<BroadcastState | null>(null)
  const [presence, setPresence] = useState<Presence>({ overlay: 0, control: 0 })
  const [status, setStatus] = useState<LinkStatus>("connecting")
  const socketRef = useRef<WebSocket | null>(null)
  const signalRef = useRef<(message: RtcMessage) => void>(() => {})
  const bindSignal = useCallback((handler: (message: RtcMessage) => void) => {
    signalRef.current = handler
  }, [])
  const send = useCallback((payload: object) => {
    const socket = socketRef.current
    if (!socket || socket.readyState !== WebSocket.OPEN) return
    socket.send(JSON.stringify(payload))
  }, [])
  const layoutHold = useRef<LayoutMap | null>(null)
  const releaseTimer = useRef(0)

  useEffect(() => {
    let socket: WebSocket | null = null
    let closed = false
    let retry = 400
    let timer = 0

    const connect = () => {
      socket = new WebSocket(socketUrl(role))
      socketRef.current = socket
      socket.onopen = () => {
        retry = 400
        setStatus("open")
      }
      socket.onclose = () => {
        if (socketRef.current === socket) setStatus("offline")
        if (closed) return
        timer = window.setTimeout(connect, retry)
        retry = Math.min(retry * 1.6, 4000)
      }
      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(String(event.data)) as {
            type?: string
            state?: BroadcastState
            presence?: Presence
            peerId?: string
            kind?: string
          }
          if (message.presence) setPresence(message.presence)
          if (message.type === "snapshot" && message.state) {
            const incoming = message.state
            setState(layoutHold.current ? { ...incoming, layout: layoutHold.current } : incoming)
          }
          if (message.type === "rtc" && typeof message.peerId === "string" && typeof message.kind === "string") {
            signalRef.current(message as RtcMessage)
          }
        } catch {
          // A partial frame during reconnect is ignored.
        }
      }
    }

    connect()
    return () => {
      closed = true
      window.clearTimeout(timer)
      socket?.close()
    }
  }, [role])

  const dispatch = useCallback((action: Action) => {
    const socket = socketRef.current
    if (!socket || socket.readyState !== WebSocket.OPEN) return
    if (action.type === "reset_layout") layoutHold.current = null
    setState((current) => {
      if (!current) return current
      const next = reducer(current, action)
      if (layoutHold.current && action.type !== "reset_layout") return { ...next, layout: layoutHold.current }
      return next
    })
    socket.send(JSON.stringify({ type: "action", action }))
  }, [])

  const replaceLayout = useCallback((layout: LayoutMap) => {
    window.clearTimeout(releaseTimer.current)
    layoutHold.current = layout
    setState((current) => (current ? { ...current, layout } : current))
  }, [])

  const releaseLayout = useCallback(() => {
    window.clearTimeout(releaseTimer.current)
    releaseTimer.current = window.setTimeout(() => {
      layoutHold.current = null
    }, 280)
  }, [])

  return { state, presence, status, dispatch, replaceLayout, releaseLayout, send, bindSignal }
}
