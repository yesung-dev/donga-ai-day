import { brawlstars } from "./brawlstars"
import type {
  BroadcastState,
  Game,
  Gender,
  Grade,
  LayoutMap,
  Match,
  Mode,
  Player,
  RoundId,
  SceneId,
  SeriesFormat,
  Side,
  Team,
  WidgetId,
} from "./types"
import { scenes, widgetList } from "./types"

export function defaultLayout(): LayoutMap {
  return {
    topBar: { x: 0, y: 0, scale: 1, opacity: 1, visible: true },
    bottomBar: { x: 0, y: 984, scale: 1, opacity: 1, visible: true },
    leftBug: { x: 40, y: 32, scale: 1, opacity: 1, visible: true },
    rightBug: { x: 1424, y: 32, scale: 1, opacity: 1, visible: true },
    modeChip: { x: 40, y: 868, scale: 1, opacity: 1, visible: true },
  }
}

export function winsNeeded(format: SeriesFormat): number {
  if (format === "bo1") return 1
  if (format === "bo5") return 3
  return 2
}

export function formatLabel(format: SeriesFormat): string {
  if (format === "bo1") return "단판"
  if (format === "bo5") return "5판 3선승"
  return "3판 2선승"
}

export function formatLong(format: SeriesFormat): string {
  return formatLabel(format)
}

export function seriesWins(match: Match, side: Side): number {
  return match.games.filter((game) => game.winner === side).length
}

export function isComplete(match: Match): boolean {
  const need = winsNeeded(match.format)
  return seriesWins(match, "a") >= need || seriesWins(match, "b") >= need
}

export function matchWinner(match: Match): Side | null {
  const need = winsNeeded(match.format)
  if (seriesWins(match, "a") >= need) return "a"
  if (seriesWins(match, "b") >= need) return "b"
  return null
}

export function currentGame(match: Match): Game | null {
  if (match.games.length === 0) return null
  return match.games.find((game) => game.winner === null) ?? match.games[match.games.length - 1]
}

export function setNumber(match: Match): number {
  const open = match.games.findIndex((game) => game.winner === null)
  if (open === -1) return Math.max(1, match.games.length)
  return open + 1
}

export function modeById(id: string): Mode {
  return brawlstars.modes.find((mode) => mode.id === id) ?? brawlstars.modes[0]
}

export function roster(state: BroadcastState, team: Team | null): Player[] {
  if (!team) return []
  return team.playerIds
    .map((id) => state.players.find((player) => player.id === id))
    .filter((player): player is Player => Boolean(player))
}

export type ResolvedMatch = {
  match: Match | null
  teamA: Team | null
  teamB: Team | null
  playersA: Player[]
  playersB: Player[]
  winsA: number
  winsB: number
  game: Game | null
  mode: Mode
  setNumber: number
  winner: Side | null
  complete: boolean
}

export function resolve(state: BroadcastState): ResolvedMatch {
  const match = state.matches.find((item) => item.id === state.activeMatchId) ?? null
  const teamA = match ? state.teams.find((team) => team.id === match.teamAId) ?? null : null
  const teamB = match ? state.teams.find((team) => team.id === match.teamBId) ?? null : null
  const game = match ? currentGame(match) : null
  return {
    match,
    teamA,
    teamB,
    playersA: roster(state, teamA),
    playersB: roster(state, teamB),
    winsA: match ? seriesWins(match, "a") : 0,
    winsB: match ? seriesWins(match, "b") : 0,
    game,
    mode: modeById(game?.modeId ?? "gemGrab"),
    setNumber: match ? setNumber(match) : 1,
    winner: match ? matchWinner(match) : null,
    complete: match ? isComplete(match) : false,
  }
}

export function teamOf(state: BroadcastState, playerId: string | null): { player: Player; team: Team } | null {
  if (!playerId) return null
  const player = state.players.find((item) => item.id === playerId)
  if (!player) return null
  const team = state.teams.find((item) => item.id === player.teamId)
  if (!team) return null
  return { player, team }
}

export function sideOf(state: BroadcastState, teamId: string): Side {
  const match = state.matches.find((item) => item.id === state.activeMatchId)
  if (match && match.teamBId === teamId) return "b"
  return "a"
}

export function gameScoreText(game: Game | null, side: Side): string | null {
  if (!game || !game.showGameScore) return null
  const mode = modeById(game.modeId)
  if (mode.score === "none") return null
  const value = side === "a" ? game.scoreA : game.scoreB
  if (mode.score === "percent") return `${value}%`
  return `${value} ${mode.unit}`
}

export function nextMatch(state: BroadcastState): Match | null {
  return (
    state.matches.find((match) => match.id !== state.activeMatchId && !isComplete(match)) ?? null
  )
}

export type MatchPhase = "air" | "done" | "progress" | "soon"

export function matchPhase(state: BroadcastState, match: Match): MatchPhase {
  if (isComplete(match)) return "done"
  if (match.id === state.activeMatchId) return "air"
  if (match.games.some((game) => game.winner)) return "progress"
  return "soon"
}

export function isSceneId(value: unknown): value is SceneId {
  return scenes.some((scene) => scene.id === value)
}

export function isWidgetId(value: unknown): value is WidgetId {
  return widgetList.some((widget) => widget.id === value)
}

const sceneIds = new Set<string>(scenes.map((scene) => scene.id))

export function hydrate(raw: BroadcastState): BroadcastState {
  const base = defaultLayout()
  const layout = { ...base }
    if (raw.version === 2) {
    for (const widget of widgetList) {
      const saved = raw.layout?.[widget.id]
      if (!saved) continue
      layout[widget.id] = {
        x: finite(saved.x, base[widget.id].x),
        y: finite(saved.y, base[widget.id].y),
        scale: finite(saved.scale, 1),
        opacity: finite(saved.opacity, 1),
        visible: typeof saved.visible === "boolean" ? saved.visible : true,
      }
    }
    if (layout.rightBug.x === 1490) layout.rightBug.x = 1424
  }
  const scene = sceneIds.has(raw.scene) ? raw.scene : "live"
  const hydrated: BroadcastState = {
    ...raw,
    version: 2 as const,
    scene,
    chrome: raw.chrome === "float" ? "float" : "frame",
    teams: Array.isArray(raw.teams) ? raw.teams.map((team) => ({
      ...team,
      grade: team.grade === "2" ? "2" : "1",
      gender: team.gender === "f" ? "f" : "m",
      classNo: typeof team.classNo === "number" ? team.classNo : 0,
    })) : [],
    players: Array.isArray(raw.players)
      ? raw.players.map((player) => {
          const saved = player as Player & { brawler?: string }
          const handle = typeof saved.handle === "string" ? saved.handle : typeof saved.brawler === "string" ? saved.brawler : ""
          return { id: saved.id, teamId: saved.teamId, name: saved.name, handle }
        })
      : [],
    matches: Array.isArray(raw.matches) ? numbered(raw.matches) : [],
    layout,
    cameraLabel: typeof raw.cameraLabel === "string" && raw.cameraLabel ? raw.cameraLabel : null,
    casters: casterPair(raw.casters),
    division: raw.division === "f" || raw.division === "x" ? raw.division : "m",
    boardGrade: raw.boardGrade === "2" ? "2" : "1",
  }
  return advanceBracket(hydrated)
}

function casterPair(value: unknown): [string, string] {
  const list = Array.isArray(value) ? value : []
  const name = (item: unknown) => (typeof item === "string" ? [...item.replace(/\s+/g, " ").trim()].slice(0, 24).join("") : "")
  return [name(list[0]), name(list[1])]
}

export function bracketPlan(): Array<{ round: RoundId; number: number; blue: number | null; red: number | null }> {
  return [
    { round: "prelim", number: 1, blue: 1, red: 2 },
    { round: "prelim", number: 2, blue: 3, red: 4 },
    { round: "prelim", number: 3, blue: 5, red: 6 },
    { round: "prelim", number: 4, blue: 7, red: 8 },
    { round: "semi", number: 1, blue: null, red: null },
    { round: "semi", number: 2, blue: null, red: null },
    { round: "third", number: 1, blue: null, red: null },
    { round: "final", number: 1, blue: null, red: null },
  ]
}

const roundNames: Record<RoundId, string> = {
  prelim: "예선",
  semi: "준결승",
  final: "결승",
  third: "3·4위전",
  showdown: "남녀 1등전",
}

export function matchLabel(match: Match): string {
  if (match.round === "showdown") return "남녀 1등전"
  const who = match.gender === "f" ? "여자" : "남자"
  if (match.round === "final") return `${who} 결승`
  if (match.round === "third") return `${who} 3·4위전`
  if (match.round === "prelim" || match.round === "semi") return `${who} ${roundNames[match.round]} ${match.number}`
  return `${match.number}경기`
}

export function matchHint(match: Match): string | null {
  if (match.round === "showdown") return "남자 1등과 여자 1등. 순위에는 넣지 않습니다."
  const who = match.gender === "f" ? "여자" : "남자"
  if (match.round === "semi" && match.number === 1) return `${who} 예선 1과 예선 2에서 이긴 팀`
  if (match.round === "semi" && match.number === 2) return `${who} 예선 3과 예선 4에서 이긴 팀`
  if (match.round === "third") return `${who} 준결승에서 진 두 팀. 결승보다 먼저 합니다.`
  if (match.round === "final") return `${who} 준결승에서 이긴 두 팀. 3·4위전 다음에 합니다.`
  return null
}

export function isRoundId(value: unknown): value is RoundId {
  return value === "prelim" || value === "semi" || value === "final" || value === "third" || value === "showdown"
}

export function advanceBracket(state: BroadcastState): BroadcastState {
  const feeds: Array<{ from: RoundId; fromNumber: number; outcome: "win" | "loss"; to: RoundId; toNumber: number; side: Side }> = [
    { from: "prelim", fromNumber: 1, outcome: "win", to: "semi", toNumber: 1, side: "a" },
    { from: "prelim", fromNumber: 2, outcome: "win", to: "semi", toNumber: 1, side: "b" },
    { from: "prelim", fromNumber: 3, outcome: "win", to: "semi", toNumber: 2, side: "a" },
    { from: "prelim", fromNumber: 4, outcome: "win", to: "semi", toNumber: 2, side: "b" },
    { from: "semi", fromNumber: 1, outcome: "win", to: "final", toNumber: 1, side: "a" },
    { from: "semi", fromNumber: 2, outcome: "win", to: "final", toNumber: 1, side: "b" },
    { from: "semi", fromNumber: 1, outcome: "loss", to: "third", toNumber: 1, side: "a" },
    { from: "semi", fromNumber: 2, outcome: "loss", to: "third", toNumber: 1, side: "b" },
  ]
  let matches = state.matches
  for (const grade of ["1", "2"] as const) {
    for (const gender of ["m", "f"] as const) {
      for (const feed of feeds) {
        const source = matches.find((match) => match.grade === grade && match.gender === gender && match.round === feed.from && match.number === feed.fromNumber)
        const target = matches.find((match) => match.grade === grade && match.gender === gender && match.round === feed.to && match.number === feed.toNumber)
        if (!source || !target) continue
        const placed = placeTeam(target, feed.side, qualifiedTeam(source, feed.outcome))
        if (placed === target) continue
        matches = matches.map((match) => (match.id === placed.id ? placed : match))
      }
    }
    const showdown = matches.find((match) => match.grade === grade && match.round === "showdown")
    const boysFinal = matches.find((match) => match.grade === grade && match.gender === "m" && match.round === "final" && match.number === 1)
    const girlsFinal = matches.find((match) => match.grade === grade && match.gender === "f" && match.round === "final" && match.number === 1)
    if (showdown && boysFinal) {
      const placed = placeTeam(showdown, "a", qualifiedTeam(boysFinal, "win"))
      if (placed !== showdown) matches = matches.map((match) => (match.id === placed.id ? placed : match))
    }
    const showdownNow = matches.find((match) => match.grade === grade && match.round === "showdown")
    if (showdownNow && girlsFinal) {
      const placed = placeTeam(showdownNow, "b", qualifiedTeam(girlsFinal, "win"))
      if (placed !== showdownNow) matches = matches.map((match) => (match.id === placed.id ? placed : match))
    }
  }
  if (matches === state.matches) return state
  return { ...state, matches }
}

function qualifiedTeam(match: Match, outcome: "win" | "loss"): string {
  const winner = matchWinner(match)
  if (winner) {
    const winnerId = winner === "a" ? match.teamAId : match.teamBId
    const loserId = winner === "a" ? match.teamBId : match.teamAId
    return outcome === "win" ? winnerId : loserId
  }
  if (match.round !== "prelim" || outcome !== "win" || match.games.some((game) => game.winner)) return ""
  if (match.teamAId && !match.teamBId) return match.teamAId
  if (match.teamBId && !match.teamAId) return match.teamBId
  return ""
}

function placeTeam(match: Match, side: Side, teamId: string): Match {
  const teamAId = side === "a" ? teamId : match.teamAId
  const teamBId = side === "b" ? teamId : match.teamBId
  if (teamAId && teamAId === teamBId) return match
  if (teamAId === match.teamAId && teamBId === match.teamBId) return match
  return { ...match, teamAId, teamBId }
}

export function prelimPairs(classNos: number[]): Array<[number, number]> {
  const sorted = [...new Set(classNos)].filter((item) => item > 0).sort((a, b) => a - b)
  const pairs: Array<[number, number]> = []
  for (let index = 0; index + 1 < sorted.length; index += 2) pairs.push([sorted[index], sorted[index + 1]])
  return pairs
}

export function parseRoster(text: string): { classNo: number; gender: Gender; players: string[] }[] {
  const rows: { classNo: number; gender: Gender; players: string[] }[] = []
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const cells = trimmed.split(/\t|,/).map((part) => part.trim()).filter(Boolean)
    const parts = cells.length > 1 ? cells : trimmed.split(/\s+/).filter(Boolean)
    const parsed = classAndGender(parts[0] ?? "")
    if (!parsed) continue
    let gender = parsed.gender
    let names = parts.slice(1)
    if (!parsed.marked && isGenderWord(names[0] ?? "")) {
      gender = names[0].startsWith("여") ? "f" : "m"
      names = names.slice(1)
    }
    const players = names.filter((name) => name !== "선수" && !isGenderWord(name)).slice(0, 6)
    if (players.length === 0) continue
    rows.push({ classNo: parsed.classNo, gender, players })
  }
  return rows
}

function isGenderWord(token: string): boolean {
  return token === "남" || token === "여" || token === "남자" || token === "여자"
}

function classAndGender(token: string): { classNo: number; gender: Gender; marked: boolean } | null {
  const combined = token.match(/^(\d+)\s*반?\s*(남|여|남자|여자)$/)
  if (combined) {
    const classNo = boundedClass(Number(combined[1]))
    if (!classNo) return null
    return { classNo, gender: combined[2].startsWith("여") ? "f" : "m", marked: true }
  }
  const classNo = classNumber(token)
  if (!classNo) return null
  return { classNo, gender: "m", marked: false }
}

function classNumber(token: string): number | null {
  const dash = token.match(/^\d+-(\d+)$/)
  if (dash) return boundedClass(Number(dash[1]))
  const cleaned = token.replace(/학년/g, "")
  const match = cleaned.match(/^(\d+)\s*반?$/)
  if (!match) return null
  return boundedClass(Number(match[1]))
}

function boundedClass(value: number): number | null {
  if (!Number.isInteger(value) || value < 1 || value > 12) return null
  return value
}

function numbered(matches: Match[]): Match[] {
  const used: Record<Grade, Set<number>> = { "1": new Set(), "2": new Set() }
  const graded = matches.map((match) => ({ match, grade: (match.grade === "2" ? "2" : "1") as Grade }))
  for (const item of graded) {
    if (typeof item.match.number === "number" && item.match.number > 0) used[item.grade].add(item.match.number)
  }
  return graded.map(({ match, grade }) => {
    let number = match.number
    if (typeof number !== "number" || number <= 0) {
      number = 1
      while (used[grade].has(number)) number += 1
      used[grade].add(number)
    }
    return {
      ...match,
      grade,
      number,
      round: isRoundId(match.round) ? match.round : undefined,
      gender: match.round === "showdown" ? undefined : match.gender === "f" ? "f" : "m",
      teamAId: typeof match.teamAId === "string" ? match.teamAId : "",
      teamBId: typeof match.teamBId === "string" ? match.teamBId : "",
    }
  })
}

function finite(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback
}
