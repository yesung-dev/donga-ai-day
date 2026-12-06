export const scenes = [
  { id: "standby", ko: "대기", en: "STANDBY" },
  { id: "bracket", ko: "대진표", en: "BRACKET" },
  { id: "booth", ko: "중계석", en: "BOOTH" },
  { id: "intro", ko: "인트로", en: "INTRO" },
  { id: "live", ko: "인게임", en: "LIVE" },
  { id: "result", ko: "결과", en: "RESULT" },
] as const

export type SceneId = (typeof scenes)[number]["id"]

export const widgetList = [
  { id: "topBar", ko: "상단 바", chrome: "frame" },
  { id: "bottomBar", ko: "하단 바", chrome: "frame" },
  { id: "leftBug", ko: "좌측 스코어", chrome: "float" },
  { id: "rightBug", ko: "우측 스코어", chrome: "float" },
  { id: "modeChip", ko: "세트", chrome: "float" },
] as const

export type WidgetId = (typeof widgetList)[number]["id"]

export type ChromeMode = "frame" | "float"
export type SeriesFormat = "bo1" | "bo3" | "bo5"
export type Grade = "1" | "2"
export type Gender = "m" | "f"
export type Division = "m" | "f" | "x"
export type RoundId = "prelim" | "semi" | "final" | "third" | "showdown"
export type Side = "a" | "b"
export type MatchStatus = "upcoming" | "live" | "done"
export type ScoreKind = "count" | "percent" | "none"

export type Mode = {
  id: string
  label: string
  short: string
  score: ScoreKind
  unit: string
}

export type Theme = {
  void: string
  plate: string
  ink: string
  muted: string
  gold: string
}

export type GameModule = {
  id: string
  name: string
  rosterSize: number
  modes: Mode[]
  theme: Theme
}

export type Player = {
  id: string
  teamId: string
  name: string
  handle: string
}

export type Team = {
  id: string
  name: string
  shortName: string
  school: string
  color: string
  logoUrl: string | null
  playerIds: string[]
  grade: Grade
  gender: Gender
  classNo: number
}

export type Game = {
  id: string
  modeId: string
  map: string
  winner: Side | null
  scoreA: number
  scoreB: number
  showGameScore: boolean
}

export type Match = {
  id: string
  teamAId: string
  teamBId: string
  format: SeriesFormat
  games: Game[]
  status: MatchStatus
  grade?: Grade
  gender?: Gender
  round?: RoundId
  number: number
}

export type WidgetLayout = {
  x: number
  y: number
  scale: number
  opacity: number
  visible: boolean
}

export type LayoutMap = Record<WidgetId, WidgetLayout>

export type BroadcastState = {
  version: 1 | 2
  eventName: string
  gameId: string
  teams: Team[]
  players: Player[]
  matches: Match[]
  activeMatchId: string | null
  division: Division
  boardGrade: Grade
  scene: SceneId
  chrome: ChromeMode
  spotlightPlayerId: string | null
  mvpPlayerId: string | null
  cameraLabel: string | null
  casters: [string, string]
  layout: LayoutMap
  updatedAt: number
}

export type Action =
  | { type: "set_scene"; scene: SceneId }
  | { type: "set_division"; division: Division }
  | { type: "set_board_grade"; grade: Grade }
  | { type: "set_chrome"; chrome: ChromeMode }
  | { type: "set_event_name"; name: string }
  | { type: "set_active_match"; matchId: string }
  | { type: "award_game"; side: Side; nextGameId: string; matchId?: string }
  | { type: "revoke_game"; side: Side; matchId?: string }
  | { type: "bump_game_score"; side: Side; delta: number }
  | { type: "set_show_game_score"; show: boolean }
  | { type: "set_mode"; modeId: string }
  | { type: "set_map"; map: string; matchId?: string }
  | { type: "set_spotlight"; playerId: string | null }
  | { type: "set_mvp"; playerId: string | null }
  | { type: "set_camera"; label: string }
  | { type: "set_caster"; index: 0 | 1; name: string }
  | { type: "patch_layout"; widgetId: WidgetId; patch: Partial<WidgetLayout> }
  | { type: "reset_layout" }
  | { type: "update_team"; teamId: string; patch: Partial<Pick<Team, "name" | "shortName" | "school" | "color">> }
  | { type: "update_player"; playerId: string; patch: Partial<Pick<Player, "name" | "handle">> }
  | { type: "set_logo"; teamId: string; logoUrl: string | null }
  | { type: "add_team"; teamId: string; playerIds: string[]; color: string; grade?: Grade }
  | { type: "add_player"; teamId: string; playerId: string }
  | { type: "remove_player"; playerId: string }
  | { type: "remove_team"; teamId: string }
  | { type: "import_roster"; grade: Grade; rows: { classNo: number; gender?: Gender; players: string[] }[] }
  | { type: "create_prelim"; grade: Grade; format: SeriesFormat }
  | { type: "create_bracket"; grade: Grade; format: SeriesFormat }
  | { type: "add_match"; matchId: string; gameId: string; teamAId: string; teamBId: string; format: SeriesFormat; grade?: Grade; number?: number }
  | { type: "update_match"; matchId: string; teamAId?: string; teamBId?: string; format?: SeriesFormat }
  | { type: "remove_match"; matchId: string }

export type Presence = { overlay: number; control: number }

export type ServerMessage =
  | { type: "snapshot"; state: BroadcastState; presence: Presence }
  | { type: "presence"; presence: Presence }

export type ClientMessage = { type: "action"; action: Action }

export const actionTypes: Action["type"][] = [
  "set_scene",
  "set_division",
  "set_board_grade",
  "set_chrome",
  "set_event_name",
  "set_active_match",
  "award_game",
  "revoke_game",
  "bump_game_score",
  "set_show_game_score",
  "set_mode",
  "set_map",
  "set_spotlight",
  "set_mvp",
  "set_camera",
  "set_caster",
  "patch_layout",
  "reset_layout",
  "update_team",
  "update_player",
  "set_logo",
  "add_team",
  "add_player",
  "remove_player",
  "remove_team",
  "add_match",
  "update_match",
  "remove_match",
  "import_roster",
  "create_prelim",
  "create_bracket",
]

const actionTypeSet = new Set<string>(actionTypes)

export function isAction(value: unknown): value is Action {
  if (!value || typeof value !== "object") return false
  const type = (value as { type?: unknown }).type
  return typeof type === "string" && actionTypeSet.has(type)
}
