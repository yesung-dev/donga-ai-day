import { brawlstars } from "./brawlstars"
import { advanceBracket, currentGame, defaultLayout, isComplete, isSceneId, isWidgetId, prelimPairs, bracketPlan } from "./logic"
import type {
  Action,
  BroadcastState,
  Game,
  Gender,
  Grade,
  Match,
  MatchStatus,
  SeriesFormat,
  Side,
  WidgetLayout,
} from "./types"

export function reducer(state: BroadcastState, action: Action): BroadcastState {
  const next = apply(state, action)
  if (next === state) return state
  const advanced = advanceBracket(next)
  return { ...(advanced === next ? next : advanced), updatedAt: Date.now() }
}

function apply(state: BroadcastState, action: Action): BroadcastState {
  switch (action.type) {
    case "set_scene":
      return isSceneId(action.scene) ? { ...state, scene: action.scene } : state
    case "set_division":
      return action.division === "m" || action.division === "f" || action.division === "x" ? { ...state, division: action.division } : state
    case "set_board_grade":
      return action.grade === "1" || action.grade === "2" ? { ...state, boardGrade: action.grade } : state
    case "set_chrome":
      return action.chrome === "frame" || action.chrome === "float" ? { ...state, chrome: action.chrome } : state
    case "set_event_name": {
      const name = clip(action.name, 48)
      if (!name) return state
      return { ...state, eventName: name }
    }
    case "set_active_match":
      if (!state.matches.some((match) => match.id === action.matchId)) return state
      return restatus({ ...state, activeMatchId: action.matchId })
    case "award_game":
      return mapMatch(state, action.matchId ?? state.activeMatchId, (match) => award(match, action.side, action.nextGameId))
    case "revoke_game":
      return mapMatch(state, action.matchId ?? state.activeMatchId, (match) => revoke(match, action.side))
    case "bump_game_score":
      return mapMatch(state, state.activeMatchId, (match) => bump(match, action.side, action.delta))
    case "set_show_game_score":
      return mapMatch(state, state.activeMatchId, (match) => mapCurrent(match, (game) => {
        if (modeScore(game.modeId) === "none") return game
        return { ...game, showGameScore: action.show }
      }))
    case "set_mode":
      if (!brawlstars.modes.some((mode) => mode.id === action.modeId)) return state
      return mapMatch(state, state.activeMatchId, (match) => mapCurrent(match, (game) => ({ ...game, modeId: action.modeId })))
    case "set_map":
      return mapMatch(state, action.matchId ?? state.activeMatchId, (match) => mapCurrent(match, (game) => ({ ...game, map: clip(action.map, 32) ?? "" })))
    case "set_spotlight":
      if (action.playerId !== null && !state.players.some((player) => player.id === action.playerId)) return state
      return { ...state, spotlightPlayerId: action.playerId }
    case "set_mvp":
      if (action.playerId !== null && !state.players.some((player) => player.id === action.playerId)) return state
      return { ...state, mvpPlayerId: action.playerId }
    case "set_camera":
      return { ...state, cameraLabel: action.label.trim() || null }
    case "set_caster": {
      if (action.index !== 0 && action.index !== 1) return state
      const casters: [string, string] = [state.casters[0], state.casters[1]]
      casters[action.index] = clip(action.name, 24) ?? ""
      return { ...state, casters }
    }
    case "patch_layout": {
      if (!isWidgetId(action.widgetId)) return state
      const current = state.layout[action.widgetId]
      return {
        ...state,
        layout: { ...state.layout, [action.widgetId]: sanitizeWidget(current, action.patch) },
      }
    }
    case "reset_layout":
      return { ...state, layout: defaultLayout() }
    case "update_team":
      return {
        ...state,
        teams: state.teams.map((team) => {
          if (team.id !== action.teamId) return team
          const color = typeof action.patch.color === "string" && isHex(action.patch.color) ? action.patch.color : team.color
          return {
            ...team,
            name: pickText(action.patch.name, team.name, 24),
            shortName: pickText(action.patch.shortName, team.shortName, 12),
            school: pickText(action.patch.school, team.school, 32),
            color,
          }
        }),
      }
    case "update_player":
      return {
        ...state,
        players: state.players.map((player) => {
          if (player.id !== action.playerId) return player
          return {
            ...player,
            name: pickText(action.patch.name, player.name, 16),
            handle: action.patch.handle === undefined ? player.handle : clip(action.patch.handle, 24) ?? "",
          }
        }),
      }
    case "set_logo":
      if (!state.teams.some((team) => team.id === action.teamId)) return state
      return {
        ...state,
        teams: state.teams.map((team) =>
          team.id === action.teamId ? { ...team, logoUrl: action.logoUrl } : team,
        ),
      }
    case "add_team": {
      const ids = [...new Set(action.playerIds)].filter((id) => id)
      if (!action.teamId || ids.length < 1 || ids.length > 6) return state
      if (state.teams.some((team) => team.id === action.teamId)) return state
      if (ids.some((id) => state.players.some((player) => player.id === id))) return state
      const color = isHex(action.color) ? action.color : "#8D7CFF"
      return {
        ...state,
        teams: [
          ...state.teams,
          {
            id: action.teamId,
            name: "새 팀",
            shortName: "새팀",
            school: "새 학교",
            color,
            logoUrl: null,
            playerIds: ids,
            grade: action.grade === "2" ? "2" : "1",
            gender: "m",
            classNo: 0,
          },
        ],
        players: [
          ...state.players,
          ...ids.map((id, index) => ({
            id,
            teamId: action.teamId,
            name: `선수 ${index + 1}`,
            handle: "",
          })),
        ],
      }
    }
    case "add_player": {
      const team = state.teams.find((item) => item.id === action.teamId)
      if (!team || team.playerIds.length >= 6 || !action.playerId) return state
      if (state.players.some((player) => player.id === action.playerId)) return state
      return {
        ...state,
        teams: state.teams.map((item) =>
          item.id === team.id ? { ...item, playerIds: [...item.playerIds, action.playerId] } : item,
        ),
        players: [
          ...state.players,
          { id: action.playerId, teamId: team.id, name: `선수 ${team.playerIds.length + 1}`, handle: "" },
        ],
      }
    }
    case "remove_player": {
      const player = state.players.find((item) => item.id === action.playerId)
      if (!player) return state
      const team = state.teams.find((item) => item.id === player.teamId)
      if (!team || team.playerIds.length <= 1) return state
      return {
        ...state,
        teams: state.teams.map((item) =>
          item.id === team.id ? { ...item, playerIds: item.playerIds.filter((id) => id !== player.id) } : item,
        ),
        players: state.players.filter((item) => item.id !== player.id),
        spotlightPlayerId: state.spotlightPlayerId === player.id ? null : state.spotlightPlayerId,
        mvpPlayerId: state.mvpPlayerId === player.id ? null : state.mvpPlayerId,
      }
    }
    case "remove_team": {
      if (!state.teams.some((team) => team.id === action.teamId)) return state
      const matches = state.matches.filter(
        (match) => match.teamAId !== action.teamId && match.teamBId !== action.teamId,
      )
      const activeMatchId = matches.some((match) => match.id === state.activeMatchId)
        ? state.activeMatchId
        : matches[0]?.id ?? null
      return restatus({
        ...state,
        teams: state.teams.filter((team) => team.id !== action.teamId),
        players: state.players.filter((player) => player.teamId !== action.teamId),
        matches,
        activeMatchId,
        spotlightPlayerId: state.players.some(
          (player) => player.id === state.spotlightPlayerId && player.teamId !== action.teamId,
        )
          ? state.spotlightPlayerId
          : null,
        mvpPlayerId: state.players.some(
          (player) => player.id === state.mvpPlayerId && player.teamId !== action.teamId,
        )
          ? state.mvpPlayerId
          : null,
      })
    }
    case "add_match": {
      if (!action.matchId || !action.gameId) return state
      if (state.matches.some((match) => match.id === action.matchId)) return state
      if (!validPair(state, action.teamAId, action.teamBId) || !isFormat(action.format)) return state
      const teamA = state.teams.find((team) => team.id === action.teamAId)
      const grade = action.grade === "2" || action.grade === "1" ? action.grade : teamA?.grade ?? "1"
      const number = action.number && action.number > 0 ? action.number : nextNumber(state, grade)
      const match: Match = {
        id: action.matchId,
        teamAId: action.teamAId,
        teamBId: action.teamBId,
        format: action.format,
        status: "upcoming",
        grade,
        number,
        games: [openGame(action.gameId, "gemGrab")],
      }
      return {
        ...state,
        matches: [...state.matches, match],
        activeMatchId: state.activeMatchId ?? match.id,
      }
    }
    case "update_match": {
      return {
        ...state,
        matches: state.matches.map((match) => {
          if (match.id !== action.matchId) return match
          const teamAId = action.teamAId ?? match.teamAId
          const teamBId = action.teamBId ?? match.teamBId
          if (!validPair(state, teamAId, teamBId)) return match
          const format = action.format && isFormat(action.format) ? action.format : match.format
          return { ...match, teamAId, teamBId, format }
        }),
      }
    }
    case "remove_match": {
      const matches = state.matches.filter((match) => match.id !== action.matchId)
      if (matches.length === state.matches.length) return state
      const activeMatchId = state.activeMatchId === action.matchId ? matches[0]?.id ?? null : state.activeMatchId
      return restatus({ ...state, matches, activeMatchId })
    }
    case "import_roster":
      return importRoster(state, action.grade, action.rows)
    case "create_prelim":
      return createPrelim(state, action.grade, action.format)
    case "create_bracket":
      return createBracket(state, action.grade, action.format)
    default:
      return state
  }
}

function award(match: Match, side: Side, nextGameId: string): Match | null {
  if (side !== "a" && side !== "b") return null
  if (!(side === "a" ? match.teamAId : match.teamBId)) return null
  if (!nextGameId) return null
  if (match.games.some((game) => game.id === nextGameId)) return null
  if (isComplete(match)) return null
  const index = match.games.findIndex((game) => game.winner === null)
  if (index < 0) return null
  const games = match.games.map((game, gameIndex) => (gameIndex === index ? { ...game, winner: side } : game))
  const drafted: Match = { ...match, games }
  if (!isComplete(drafted)) {
    if (games.length >= 11) return null
    games.push(openGame(nextGameId, games[index].modeId))
  }
  return { ...drafted, games }
}

function revoke(match: Match, side: Side): Match | null {
  const lastWinner = [...match.games].reverse().find((game) => game.winner)?.winner
  if (lastWinner !== side) return null
  const games = match.games.slice()
  const last = games[games.length - 1]
  if (last.winner === null) {
    if (games.length < 2) return null
    games.pop()
    const previous = games[games.length - 1]
    games[games.length - 1] = { ...previous, winner: null }
    return { ...match, games }
  }
  games[games.length - 1] = { ...last, winner: null }
  return { ...match, games }
}

function bump(match: Match, side: Side, delta: number): Match | null {
  if (side !== "a" && side !== "b") return null
  if (!Number.isFinite(delta) || delta === 0) return null
  const game = currentGame(match)
  if (!game) return null
  const kind = modeScore(game.modeId)
  if (kind === "none") return null
  const max = kind === "percent" ? 100 : 99
  return mapCurrent(match, (current) => {
    const previous = side === "a" ? current.scoreA : current.scoreB
    const value = clamp(previous + delta, 0, max)
    if (value === previous) return current
    return side === "a" ? { ...current, scoreA: value } : { ...current, scoreB: value }
  })
}

function mapCurrent(match: Match, fn: (game: Game) => Game): Match | null {
  const index = match.games.findIndex((game) => game.winner === null)
  const target = index === -1 ? match.games.length - 1 : index
  if (target < 0) return null
  const next = fn(match.games[target])
  if (next === match.games[target]) return null
  const games = match.games.slice()
  games[target] = next
  return { ...match, games }
}

function mapMatch(state: BroadcastState, matchId: string | null, fn: (match: Match) => Match | null): BroadcastState {
  const index = state.matches.findIndex((match) => match.id === matchId)
  if (index < 0) return state
  const next = fn(state.matches[index])
  if (!next || next === state.matches[index]) return state
  const matches = state.matches.slice()
  matches[index] = next
  return restatus({ ...state, matches })
}

function restatus(state: BroadcastState): BroadcastState {
  const matches = state.matches.map((match) => {
    const status = statusFor(state, match)
    return status === match.status ? match : { ...match, status }
  })
  if (matches.every((match, index) => match === state.matches[index])) return state
  return { ...state, matches }
}

function statusFor(state: BroadcastState, match: Match): MatchStatus {
  if (isComplete(match)) return "done"
  if (match.id === state.activeMatchId) return "live"
  if (match.games.some((game) => game.winner)) return "live"
  return "upcoming"
}

function openGame(id: string, modeId: string): Game {
  return { id, modeId, map: "", winner: null, scoreA: 0, scoreB: 0, showGameScore: false }
}

function modeScore(modeId: string) {
  return brawlstars.modes.find((mode) => mode.id === modeId)?.score ?? "none"
}

function sanitizeWidget(current: WidgetLayout, patch: Partial<WidgetLayout>): WidgetLayout {
  return {
    x: numberIn(patch.x, current.x, -800, 2400),
    y: numberIn(patch.y, current.y, -800, 1600),
    scale: numberIn(patch.scale, current.scale, 0.4, 2.2),
    opacity: numberIn(patch.opacity, current.opacity, 0.15, 1),
    visible: typeof patch.visible === "boolean" ? patch.visible : current.visible,
  }
}

function numberIn(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback
  return clamp(value, min, max)
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function clip(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null
  return [...value.replace(/\s+/g, " ").trim()].slice(0, max).join("")
}

function pickText(value: unknown, fallback: string, max: number): string {
  if (value === undefined) return fallback
  const next = clip(value, max)
  return next ? next : fallback
}

function isHex(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value)
}

function isFormat(value: string): value is SeriesFormat {
  return value === "bo1" || value === "bo3" || value === "bo5"
}

function importRoster(
  state: BroadcastState,
  grade: Grade,
  rows: { classNo: number; gender?: "m" | "f"; players: string[] }[],
): BroadcastState {
  if (grade !== "1" && grade !== "2") return state
  const clean = rows
    .map((row) => ({
      classNo: row.classNo,
      gender: row.gender === "f" ? "f" as const : "m" as const,
      players: row.players.map((name) => name.trim()).filter(Boolean).slice(0, 6),
    }))
    .filter((row) => Number.isInteger(row.classNo) && row.classNo >= 1 && row.classNo <= 12 && row.players.length > 0)
  if (clean.length === 0) return state

  let teams = state.teams
  let players = state.players
  for (const row of clean) {
    const id = row.gender === "f" ? `g${grade}-c${row.classNo}-f` : `g${grade}-c${row.classNo}`
    const playerIds = row.players.map((_, index) => `${id}-p${index + 1}`)
    const existing = teams.find((team) => team.id === id)
    const mark = row.gender === "f" ? "여" : "남"
    const nextTeam = {
      id,
      name: `${grade}-${row.classNo}${mark}`,
      shortName: row.gender === "f" ? `여${grade}-${row.classNo}` : `${grade}-${row.classNo}`,
      school: `${grade}학년 ${row.classNo}반 ${mark}`,
      color: existing?.color ?? "#F4F0E6",
      logoUrl: existing?.logoUrl ?? null,
      playerIds,
      grade,
      gender: row.gender,
      classNo: row.classNo,
    }
    teams = existing ? teams.map((team) => (team.id === id ? { ...nextTeam, school: existing.school, shortName: existing.shortName } : team)) : [...teams, nextTeam]
    const keep = new Set(playerIds)
    players = players.filter((player) => player.teamId !== id || keep.has(player.id))
    playerIds.forEach((playerId, index) => {
      const found = players.some((player) => player.id === playerId)
      const name = row.players[index]
      players = found
        ? players.map((player) => (player.id === playerId ? { ...player, name, teamId: id } : player))
        : [...players, { id: playerId, teamId: id, name, handle: "" }]
    })
  }
  return { ...state, teams, players }
}

function createPrelim(state: BroadcastState, grade: Grade, format: SeriesFormat): BroadcastState {
  if ((grade !== "1" && grade !== "2") || !isFormat(format)) return state
  const sameGrade = state.matches.some((match) => classMatch(state, match, grade))
  if (sameGrade) return state
  const classes = state.teams
    .filter((team) => team.grade === grade && team.classNo > 0)
    .sort((left, right) => left.classNo - right.classNo)
  const created = prelimPairs(classes.map((team) => team.classNo)).flatMap(([classA, classB], index) => {
    const teamA = classes.find((team) => team.classNo === classA)
    const teamB = classes.find((team) => team.classNo === classB)
    if (!teamA || !teamB) return []
    const id = `prelim-${grade}-${classA}-${classB}`
    const match: Match = {
      id,
      teamAId: teamA.id,
      teamBId: teamB.id,
      format,
      status: "upcoming",
      grade,
      number: index + 1,
      games: [openGame(`${id}-g1`, "gemGrab")],
    }
    return [match]
  })
  if (created.length === 0) return state
  return {
    ...state,
    matches: [...state.matches, ...created],
    activeMatchId: state.activeMatchId ?? created[0].id,
  }
}

function createBracket(state: BroadcastState, grade: Grade, format: SeriesFormat): BroadcastState {
  if ((grade !== "1" && grade !== "2") || !isFormat(format)) return state
  const count = grade === "1" ? 7 : 8
  let next = state
  for (const classNo of Array.from({ length: count }, (_, index) => index + 1)) {
    next = ensureClassTeam(next, grade, classNo, "m")
    next = ensureClassTeam(next, grade, classNo, "f")
  }
  const created: Match[] = []
  for (const gender of ["m", "f"] as const) {
    if (next.matches.some((match) => match.grade === grade && match.gender === gender && match.round === "prelim")) continue
    for (const slot of bracketPlan()) {
      const id = `bracket-${grade}-${gender}-${slot.round}-${slot.number}`
      if (next.matches.some((match) => match.id === id) || created.some((match) => match.id === id)) continue
      created.push({
        id,
        teamAId: classTeamId(next, grade, slot.blue, gender),
        teamBId: classTeamId(next, grade, slot.red, gender),
        format,
        status: "upcoming",
        grade,
        gender,
        round: slot.round,
        number: slot.number,
        games: [openGame(`${id}-g1`, "gemGrab")],
      })
    }
  }
  const showdownId = `bracket-${grade}-showdown`
  if (!next.matches.some((match) => match.grade === grade && match.round === "showdown")) {
    created.push({
      id: showdownId,
      teamAId: "",
      teamBId: "",
      format,
      status: "upcoming",
      grade,
      round: "showdown",
      number: 1,
      games: [openGame(`${showdownId}-g1`, "gemGrab")],
    })
  }
  if (created.length === 0 && next === state) return state
  return {
    ...next,
    matches: [...next.matches, ...created],
    activeMatchId: state.activeMatchId ?? created[0]?.id ?? next.activeMatchId,
  }
}

function classTeamId(state: BroadcastState, grade: Grade, classNo: number | null, gender: Gender): string {
  if (!classNo) return ""
  return state.teams.find((team) => team.grade === grade && team.classNo === classNo && team.gender === gender)?.id ?? ""
}

function ensureClassTeam(state: BroadcastState, grade: Grade, classNo: number, gender: Gender): BroadcastState {
  if (state.teams.some((team) => team.grade === grade && team.classNo === classNo && team.gender === gender)) return state
  const id = gender === "f" ? `g${grade}-c${classNo}-f` : `g${grade}-c${classNo}`
  if (state.teams.some((team) => team.id === id) || state.players.some((player) => player.id === `${id}-p1`)) return state
  const mark = gender === "f" ? "여" : "남"
  return {
    ...state,
    teams: [
      ...state.teams,
      {
        id,
        name: `${grade}-${classNo}${mark}`,
        shortName: gender === "f" ? `여${grade}-${classNo}` : `${grade}-${classNo}`,
        school: `${grade}학년 ${classNo}반 ${mark}`,
        color: "#F4F0E6",
        logoUrl: null,
        playerIds: [`${id}-p1`],
        grade,
        gender,
        classNo,
      },
    ],
    players: [...state.players, { id: `${id}-p1`, teamId: id, name: "선수", handle: "" }],
  }
}

function classMatch(state: BroadcastState, match: Match, grade: Grade): boolean {
  const teamA = state.teams.find((team) => team.id === match.teamAId)
  const teamB = state.teams.find((team) => team.id === match.teamBId)
  return Boolean(teamA && teamB && teamA.grade === grade && teamB.grade === grade && teamA.classNo > 0 && teamB.classNo > 0)
}

function validPair(state: BroadcastState, teamAId: string, teamBId: string): boolean {
  if (teamAId && teamAId === teamBId) return false
  return knownSide(state, teamAId) && knownSide(state, teamBId)
}

function knownSide(state: BroadcastState, teamId: string): boolean {
  return teamId === "" || state.teams.some((team) => team.id === teamId)
}

function nextNumber(state: BroadcastState, grade: Grade): number {
  return state.matches.filter((match) => match.grade === grade).reduce((max, match) => Math.max(max, match.number || 0), 0) + 1
}
