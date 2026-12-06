import { copyFile, mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import cors from "@fastify/cors"
import multipart from "@fastify/multipart"
import fastifyStatic from "@fastify/static"
import websocket from "@fastify/websocket"
import Fastify from "fastify"
import { demoState, hydrate, isAction, reducer, type Action, type BroadcastState, type Presence } from "@arena/shared"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..")
const dataDir = resolve(root, "data")
const stateFile = resolve(dataDir, "tournament.json")
const logoDir = resolve(dataDir, "logos")
const fontDir = resolve(root, "assets/fonts")
const brandDir = resolve(root, "assets/brand")
const port = 4173
const production = process.env.NODE_ENV === "production"

type Socket = {
  send: (data: string) => void
  readyState: number
  on: (event: "message" | "close", listener: (data?: unknown) => void) => void
}

type Client = { socket: Socket; role: "overlay" | "control" }

let state: BroadcastState = demoState()
let saveTimer: NodeJS.Timeout | null = null
const clients = new Set<Client>()

function presence(): Presence {
  let overlay = 0
  let control = 0
  for (const client of clients) {
    if (client.role === "overlay") overlay += 1
    else control += 1
  }
  return { overlay, control }
}

function send(socket: Socket, payload: unknown) {
  if (socket.readyState === 1) socket.send(JSON.stringify(payload))
}

function broadcast(kind: "snapshot" | "presence") {
  const payload = kind === "snapshot" ? { type: "snapshot", state, presence: presence() } : { type: "presence", presence: presence() }
  for (const client of clients) send(client.socket, payload)
}

async function persist() {
  const temporary = `${stateFile}.tmp`
  await writeFile(temporary, JSON.stringify(state, null, 2))
  await rename(temporary, stateFile)
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    saveTimer = null
    void persist().catch((error) => console.error(error))
  }, 180)
}

function apply(action: Action) {
  const next = reducer(state, action)
  if (next === state) return
  state = next
  broadcast("snapshot")
  scheduleSave()
}

async function load() {
  await mkdir(logoDir, { recursive: true })
  try {
    const raw = JSON.parse(await readFile(stateFile, "utf8")) as BroadcastState
    if (!raw || (raw.version !== 1 && raw.version !== 2) || !Array.isArray(raw.teams) || !Array.isArray(raw.matches)) {
      throw new Error("invalid tournament file")
    }
    state = hydrate(raw)
  } catch (error) {
    console.error(error)
    if (!existsSync(stateFile)) {
      state = demoState()
      await persist()
      return
    }
    await copyFile(stateFile, `${stateFile}.bak`).catch(() => undefined)
    state = demoState()
  }
}

function extensionFor(mime: string): string | null {
  if (mime === "image/png") return ".png"
  if (mime === "image/jpeg") return ".jpg"
  if (mime === "image/webp") return ".webp"
  return null
}

async function main() {
  await load()
  const app = Fastify({ logger: false })
  await app.register(cors, { origin: true })
  await app.register(multipart, { limits: { fileSize: 2_000_000 } })
  await app.register(websocket)

  app.get("/api/health", async () => ({ ok: true }))
  app.get("/api/state", async () => state)

  app.post("/api/action", async (request, reply) => {
    const body = request.body as { action?: unknown }
    if (!isAction(body?.action)) return reply.code(400).send({ error: "bad action" })
    apply(body.action)
    return state
  })

  app.post("/api/logo/:teamId", async (request, reply) => {
    const teamId = (request.params as { teamId: string }).teamId.replace(/[^a-zA-Z0-9_-]/g, "")
    if (!teamId || !state.teams.some((team) => team.id === teamId)) {
      return reply.code(404).send({ error: "team" })
    }
    const file = await request.file()
    if (!file) return reply.code(400).send({ error: "file" })
    const extension = extensionFor(file.mimetype)
    if (!extension) {
      await file.toBuffer()
      return reply.code(400).send({ error: "png, jpg, webp only" })
    }
    const filename = `${teamId}${extension}`
    await writeFile(resolve(logoDir, filename), await file.toBuffer())
    const logoUrl = `/logos/${filename}?v=${Date.now()}`
    apply({ type: "set_logo", teamId, logoUrl })
    return { url: logoUrl }
  })

  app.get("/ws", { websocket: true }, (socket, request) => {
    const query = request.query as { role?: string }
    const role = query.role === "overlay" ? "overlay" : "control"
    const client: Client = { socket: socket as unknown as Socket, role }
    clients.add(client)
    send(client.socket, { type: "snapshot", state, presence: presence() })
    broadcast("presence")
    client.socket.on("message", (data) => {
      try {
        const message = JSON.parse(String(data)) as { type?: string; action?: unknown }
        if (message.type === "action" && isAction(message.action)) apply(message.action)
        if (message.type === "rtc") {
          const target = role === "overlay" ? "control" : "overlay"
          for (const other of clients) {
            if (other !== client && other.role === target) send(other.socket, message)
          }
        }
      } catch {
        // Ignore malformed operator payloads.
      }
    })
    client.socket.on("close", () => {
      clients.delete(client)
      broadcast("presence")
    })
  })

  await app.register(fastifyStatic, { root: fontDir, prefix: "/fonts/", decorateReply: false })
  await app.register(fastifyStatic, { root: brandDir, prefix: "/brand/", decorateReply: false })
  await app.register(fastifyStatic, { root: logoDir, prefix: "/logos/", decorateReply: false })

  if (production) {
    const overlayDist = resolve(root, "apps/overlay/dist")
    const controlDist = resolve(root, "apps/control/dist")
    if (!existsSync(resolve(overlayDist, "index.html")) || !existsSync(resolve(controlDist, "index.html"))) {
      console.error("빌드가 없습니다. npm run build 를 먼저 실행하세요.")
      process.exit(1)
    }
    await app.register(fastifyStatic, { root: overlayDist, prefix: "/overlay/", decorateReply: false })
    await app.register(fastifyStatic, { root: controlDist, prefix: "/control/", decorateReply: false })
    app.get("/", async (_request, reply) => reply.redirect("/control/"))
    app.get("/overlay", async (_request, reply) => reply.redirect("/overlay/"))
    app.get("/control", async (_request, reply) => reply.redirect("/control/"))
  }

  await app.listen({ port, host: "127.0.0.1" })
  console.log("")
  console.log("방송 그래픽 서버  http://127.0.0.1:4173")
  if (production) {
    console.log("운영 콘솔        http://127.0.0.1:4173/control/")
    console.log("OBS 오버레이     http://127.0.0.1:4173/overlay/")
  } else {
    console.log("운영 콘솔        http://127.0.0.1:5174/")
    console.log("오버레이         http://127.0.0.1:5173/")
  }
  console.log("")
}

let closing = false
async function shutdown() {
  if (closing) return
  closing = true
  if (saveTimer) clearTimeout(saveTimer)
  await persist().catch(() => undefined)
  process.exit(0)
}

process.on("SIGINT", () => void shutdown())
process.on("SIGTERM", () => void shutdown())

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
