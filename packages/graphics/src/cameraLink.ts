import { useEffect, useRef, useState } from "react"
import type { LinkStatus, RtcMessage } from "./useBroadcast"

type Send = (payload: object) => void
type Bind = (handler: (message: RtcMessage) => void) => void

async function openCamera(deviceId?: string) {
  const requested: MediaTrackConstraints = {
    deviceId: deviceId ? { exact: deviceId } : undefined,
    width: { ideal: 1920 },
    height: { ideal: 1080 },
    frameRate: { ideal: 30 },
    aspectRatio: { ideal: 16 / 9 },
  }
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: false, video: requested })
  } catch {
    return navigator.mediaDevices.getUserMedia({
      audio: false,
      video: deviceId ? { deviceId: { exact: deviceId } } : true,
    })
  }
}

function sharpen(stream: MediaStream) {
  const track = stream.getVideoTracks()[0]
  if (!track) return
  track.contentHint = "detail"
  void track.applyConstraints({
    width: { ideal: 1920 },
    height: { ideal: 1080 },
    frameRate: { ideal: 30 },
  }).catch(() => undefined)
}

async function preferSharpEncoding(pc: RTCPeerConnection) {
  const sender = pc.getSenders().find((item) => item.track?.kind === "video")
  if (!sender) return
  const parameters = sender.getParameters()
  if (!parameters.encodings.length) parameters.encodings = [{}]
  parameters.degradationPreference = "maintain-resolution"
  parameters.encodings[0].maxBitrate = 8_000_000
  parameters.encodings[0].maxFramerate = 30
  parameters.encodings[0].scaleResolutionDownBy = 1
  await sender.setParameters(parameters).catch(() => undefined)
}

export function useLocalCamera(label: string | null, send: Send, bindSignal: Bind) {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const peers = useRef(new Set<string>())
  const connections = useRef(new Map<string, RTCPeerConnection>())
  const offerRef = useRef<(peerId: string) => void>(() => {})
  const sendRef = useRef(send)
  sendRef.current = send

  useEffect(() => {
    let current: MediaStream | null = null
    let cancelled = false

    async function open() {
      if (!label) {
        streamRef.current = null
        setStream(null)
        return
      }
      const devices = await navigator.mediaDevices.enumerateDevices()
      const match = devices.find((device) => device.kind === "videoinput" && device.label === label)
      current = await openCamera(match?.deviceId)
      sharpen(current)
      if (cancelled) {
        current.getTracks().forEach((track) => track.stop())
        return
      }
      streamRef.current = current
      setStream(current)
    }

    void open().catch(() => {
      streamRef.current = null
      setStream(null)
    })
    return () => {
      cancelled = true
      current?.getTracks().forEach((track) => track.stop())
      if (streamRef.current === current) streamRef.current = null
    }
  }, [label])

  useEffect(() => {
    async function offer(peerId: string) {
      if (!streamRef.current) return
      const existing = connections.current.get(peerId)
      if (existing && existing.connectionState !== "closed" && existing.connectionState !== "failed") {
        const track = streamRef.current.getVideoTracks()[0]
        const sender = existing.getSenders().find((item) => item.track?.kind === "video")
        if (sender && track) void sender.replaceTrack(track)
        return
      }
      existing?.close()
      const pc = new RTCPeerConnection()
      connections.current.set(peerId, pc)
      streamRef.current.getTracks().forEach((track) => pc.addTrack(track, streamRef.current as MediaStream))
      pc.onicecandidate = (event) => {
        if (!event.candidate) return
        sendRef.current({ type: "rtc", peerId, kind: "ice", data: event.candidate.toJSON() })
      }
      const description = await pc.createOffer()
      await pc.setLocalDescription(description)
      await preferSharpEncoding(pc)
      sendRef.current({ type: "rtc", peerId, kind: "offer", data: pc.localDescription })
    }

    offerRef.current = (peerId) => {
      void offer(peerId)
    }

    bindSignal((message) => {
      const pc = connections.current.get(message.peerId)
      if (message.kind === "hello") {
        peers.current.add(message.peerId)
        void offer(message.peerId)
        return
      }
      if (!pc || !message.data) return
      if (message.kind === "answer") void pc.setRemoteDescription(message.data as RTCSessionDescriptionInit)
      if (message.kind === "ice") void pc.addIceCandidate(message.data as RTCIceCandidateInit)
    })

    return () => {
      connections.current.forEach((pc) => pc.close())
      connections.current.clear()
    }
  }, [bindSignal])

  useEffect(() => {
    if (!stream) return
    for (const peerId of peers.current) offerRef.current(peerId)
  }, [stream])

  return stream
}

export function useRemoteCamera(send: Send, bindSignal: Bind, status: LinkStatus) {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const sendRef = useRef(send)
  sendRef.current = send

  useEffect(() => {
    const peerId = crypto.randomUUID()
    const pc = new RTCPeerConnection()
    pc.ontrack = (event) => {
      const [remote] = event.streams
      if (remote) setStream(remote)
    }
    pc.onicecandidate = (event) => {
      if (!event.candidate) return
      sendRef.current({ type: "rtc", peerId, kind: "ice", data: event.candidate.toJSON() })
    }
    bindSignal((message) => {
      if (message.peerId !== peerId || !message.data) return
      if (message.kind === "offer") {
        void pc.setRemoteDescription(message.data as RTCSessionDescriptionInit).then(async () => {
          const answer = await pc.createAnswer()
          await pc.setLocalDescription(answer)
          sendRef.current({ type: "rtc", peerId, kind: "answer", data: pc.localDescription })
        })
      }
      if (message.kind === "ice") void pc.addIceCandidate(message.data as RTCIceCandidateInit)
    })
    const hello = () => sendRef.current({ type: "rtc", peerId, kind: "hello" })
    if (status === "open") hello()
    const timer = window.setInterval(() => {
      if (pc.connectionState === "connected") return
      hello()
    }, 2000)
    return () => {
      window.clearInterval(timer)
      pc.close()
      setStream(null)
    }
  }, [bindSignal, status])

  return stream
}
