import assert from "node:assert/strict"
import { test } from "node:test"
import { demoState } from "./demo"
import { isComplete, parseRoster, resolve, seriesWins } from "./logic"
import { reducer } from "./reducer"
import type { BroadcastState } from "./types"

test("award opens the next set until the series is decided", () => {
  const start = demoState()
  const tied = reducer(start, { type: "award_game", side: "b", nextGameId: "g-next" })
  const match = tied.matches[0]
  assert.equal(seriesWins(match, "a"), 1)
  assert.equal(seriesWins(match, "b"), 1)
  assert.equal(match.games.length, 3)
  assert.equal(match.games[2].winner, null)
  assert.equal(match.games[2].modeId, "brawlBall")
  assert.equal(match.games[2].map, "")
  assert.equal(isComplete(match), false)

  const decided = reducer(tied, { type: "award_game", side: "a", nextGameId: "g-unused" })
  assert.equal(seriesWins(decided.matches[0], "a"), 2)
  assert.equal(decided.matches[0].games.length, 3)
  assert.equal(decided.matches[0].status, "done")
  assert.equal(resolve(decided).winner, "a")
})

test("a decided best of three ignores another award", () => {
  let state = fresh("bo3")
  state = reducer(state, { type: "award_game", side: "a", nextGameId: "n1" })
  assert.equal(state.matches[0].games.length, 2)
  state = reducer(state, { type: "award_game", side: "a", nextGameId: "n2" })
  assert.equal(state.matches[0].status, "done")
  assert.equal(state.matches[0].games.length, 2)
  const frozen = reducer(state, { type: "award_game", side: "b", nextGameId: "n3" })
  assert.equal(frozen, state)
})

test("revoke removes only the latest map win", () => {
  let state = fresh("bo3")
  state = reducer(state, { type: "award_game", side: "a", nextGameId: "n1" })
  state = reducer(state, { type: "bump_game_score", side: "b", delta: 2 })
  const undone = reducer(state, { type: "revoke_game", side: "a" })
  assert.equal(seriesWins(undone.matches[0], "a"), 0)
  assert.equal(undone.matches[0].games.length, 1)
  assert.equal(undone.matches[0].games[0].winner, null)

  const ignored = reducer(undone, { type: "revoke_game", side: "b" })
  assert.equal(ignored, undone)
})

test("in-game score clamps and stays hidden on knockout", () => {
  let state = fresh("bo1")
  state = reducer(state, { type: "set_mode", modeId: "heist" })
  state = reducer(state, { type: "set_show_game_score", show: true })
  state = reducer(state, { type: "bump_game_score", side: "a", delta: 140 })
  state = reducer(state, { type: "bump_game_score", side: "b", delta: -4 })
  assert.equal(state.matches[0].games[0].scoreA, 100)
  assert.equal(state.matches[0].games[0].scoreB, 0)

  state = reducer(state, { type: "set_mode", modeId: "knockout" })
  const same = reducer(state, { type: "bump_game_score", side: "a", delta: 1 })
  assert.equal(same.updatedAt, state.updatedAt)
  assert.equal(same.matches[0].games[0].scoreA, 100)
})

test("layout patch and reset stay inside the stage bounds", () => {
  const start = demoState()
  const moved = reducer(start, {
    type: "patch_layout",
    widgetId: "leftBug",
    patch: { x: 4800, y: -20, scale: 9, visible: false },
  })
  assert.deepEqual(moved.layout.leftBug, {
    x: 2400,
    y: -20,
    scale: 2.2,
    opacity: 1,
    visible: false,
  })
  const reset = reducer(moved, { type: "reset_layout" })
  assert.equal(reset.layout.leftBug.x, 40)
  assert.equal(reset.layout.leftBug.visible, true)
})

test("teams and matches keep a valid pairing", () => {
  let state = fresh("bo1")
  state = reducer(state, {
    type: "add_team",
    teamId: "team-c",
    playerIds: ["c1", "c2", "c3"],
    color: "#7DFFB2",
  })
  assert.equal(state.teams.length, 3)
  const rejected = reducer(state, {
    type: "add_match",
    matchId: "bad",
    gameId: "bad-game",
    teamAId: "team-a",
    teamBId: "team-a",
    format: "bo1",
  })
  assert.equal(rejected.matches.length, 1)

  state = reducer(state, { type: "remove_team", teamId: "team-b" })
  assert.equal(state.teams.some((team) => team.id === "team-b"), false)
  assert.equal(state.matches.length, 0)
  assert.equal(state.activeMatchId, null)
})

test("rosters grow to five and matches can be removed", () => {
  let state = fresh("bo1")
  state = reducer(state, { type: "add_player", teamId: "team-a", playerId: "a2" })
  state = reducer(state, { type: "add_player", teamId: "team-a", playerId: "a3" })
  state = reducer(state, { type: "add_player", teamId: "team-a", playerId: "a4" })
  state = reducer(state, { type: "add_player", teamId: "team-a", playerId: "a5" })
  assert.equal(state.teams[0].playerIds.length, 5)
  state = reducer(state, { type: "add_player", teamId: "team-a", playerId: "a6" })
  const blocked = reducer(state, { type: "add_player", teamId: "team-a", playerId: "a7" })
  assert.equal(blocked.teams[0].playerIds.length, 6)
  state = reducer(state, { type: "remove_player", playerId: "a1" })
  assert.equal(state.teams[0].playerIds.includes("a1"), false)
  state = reducer(state, { type: "remove_match", matchId: "m1" })
  assert.equal(state.matches.length, 0)
  assert.equal(state.activeMatchId, null)
})

test("the same set win cannot be applied twice", () => {
  const start = fresh("bo3")
  const once = reducer(start, { type: "award_game", side: "a", nextGameId: "same-id" })
  const twice = reducer(once, { type: "award_game", side: "b", nextGameId: "same-id" })
  assert.equal(twice, once)
  assert.equal(seriesWins(twice.matches[0], "b"), 0)
})
test("an empty side cannot take the set", () => {
  const cleared = reducer(fresh("bo1"), { type: "update_match", matchId: "m1", teamBId: "" })
  const next = reducer(cleared, { type: "award_game", side: "b", nextGameId: "empty-side" })
  assert.equal(next, cleared)
  assert.equal(next.matches[0].games[0].winner, null)
})
test("unknown actions leave the state untouched", () => {
  const start = demoState()
  const next = reducer(start, { type: "not-real" } as never)
  assert.equal(next, start)
})

function fresh(format: BroadcastState["matches"][number]["format"]): BroadcastState {
  return {
    version: 1,
    eventName: "테스트",
    gameId: "brawlstars",
    teams: [
      { id: "team-a", name: "A", shortName: "A", school: "A고", color: "#3DDCFF", logoUrl: null, playerIds: ["a1"], grade: "1", gender: "m", classNo: 0 },
      { id: "team-b", name: "B", shortName: "B", school: "B고", color: "#FF4D6A", logoUrl: null, playerIds: ["b1"], grade: "1", gender: "m", classNo: 0 },
    ],
    players: [
      { id: "a1", teamId: "team-a", name: "가", handle: "" },
      { id: "b1", teamId: "team-b", name: "나", handle: "" },
    ],
    matches: [
      {
        id: "m1",
        teamAId: "team-a",
        teamBId: "team-b",
        format,
        status: "live",
        grade: "1",
        number: 1,
        games: [
          { id: "g0", modeId: "gemGrab", map: "테스트 맵", winner: null, scoreA: 0, scoreB: 0, showGameScore: false },
        ],
      },
    ],
    activeMatchId: "m1",
    division: "m",
    boardGrade: "1",
    scene: "live",
    chrome: "frame",
    spotlightPlayerId: null,
    mvpPlayerId: null,
    cameraLabel: null,
    casters: ["", ""],
    layout: demoState().layout,
    updatedAt: 0,
  }
}

test("pasted class list becomes stable teams and only the first round", () => {
  const empty = { ...fresh("bo3"), teams: [], players: [], matches: [], activeMatchId: null }
  const sheet = [
    "반\t선수",
    "1반\t김도윤\t이서준\t박하준",
    "2반 최민재 정유나 한시우",
    "3반\t오세린\t윤태호",
    "4반\t배수아\t강민",
    "5반\t가\t나",
    "6반\t다\t라",
    "7반\t마\t바",
  ].join("\n")
  const imported = reducer(empty, { type: "import_roster", grade: "1", rows: parseRoster(sheet) })
  assert.equal(imported.teams.length, 7)
  assert.equal(imported.teams.find((team) => team.classNo === 7)?.school, "1학년 7반 남")
  assert.equal(imported.teams.find((team) => team.classNo === 1)?.shortName, "1-1")
  assert.equal(imported.players.find((player) => player.id === "g1-c1-p2")?.name, "이서준")

  const renamed = reducer(imported, {
    type: "import_roster",
    grade: "1",
    rows: [{ classNo: 1, players: ["김도윤", "이서준", "새선수"] }],
  })
  assert.equal(renamed.teams.length, 7)
  assert.equal(renamed.players.find((player) => player.id === "g1-c1-p3")?.name, "새선수")
  assert.equal(renamed.players.filter((player) => player.teamId === "g1-c1").length, 3)

  const prelim = reducer(renamed, { type: "create_prelim", grade: "1", format: "bo3" })
  assert.deepEqual(
    prelim.matches.map((match) => [match.teamAId, match.teamBId]),
    [
      ["g1-c1", "g1-c2"],
      ["g1-c3", "g1-c4"],
      ["g1-c5", "g1-c6"],
    ],
  )
  assert.equal(prelim.matches.some((match) => match.teamAId === "g1-c7" || match.teamBId === "g1-c7"), false)
  assert.equal(prelim.activeMatchId, "prelim-1-1-2")

  const again = reducer(prelim, { type: "create_prelim", grade: "1", format: "bo5" })
  assert.equal(again, prelim)

  const second = reducer(prelim, { type: "import_roster", grade: "2", rows: Array.from({ length: 8 }, (_, index) => ({ classNo: index + 1, players: ["선수"] })) })
  const secondRound = reducer(second, { type: "create_prelim", grade: "2", format: "bo3" })
  assert.equal(secondRound.matches.filter((match) => match.grade === "2").length, 4)
  assert.equal(secondRound.activeMatchId, "prelim-1-1-2")
})

test("games are numbered before the classes are known", () => {
  const start = { ...fresh("bo3"), matches: [], activeMatchId: null }
  const first = reducer(start, {
    type: "add_match",
    matchId: "game-1",
    gameId: "game-1-set",
    teamAId: "",
    teamBId: "",
    format: "bo3",
    grade: "1",
  })
  assert.equal(first.matches[0].number, 1)
  assert.equal(first.activeMatchId, "game-1")
  const second = reducer(first, {
    type: "add_match",
    matchId: "game-2",
    gameId: "game-2-set",
    teamAId: "",
    teamBId: "",
    format: "bo3",
    grade: "1",
  })
  assert.equal(second.matches[1].number, 2)
  assert.equal(second.activeMatchId, "game-1")
  const filled = reducer(reducer(second, { type: "update_match", matchId: "game-2", teamAId: "team-a" }), {
    type: "update_match",
    matchId: "game-2",
    teamBId: "team-b",
  })
  assert.equal(filled.matches[1].teamAId, "team-a")
  assert.equal(filled.matches[1].teamBId, "team-b")
  const blocked = reducer(filled, { type: "update_match", matchId: "game-2", teamBId: "team-a" })
  assert.equal(blocked.matches[1].teamBId, "team-b")
})

test("the eight-team bracket fills the first round and leaves the later rounds open", () => {
  const base = { ...fresh("bo3"), teams: [], players: [], matches: [], activeMatchId: "keep-live" }
  const imported = reducer(base, {
    type: "import_roster",
    grade: "2",
    rows: Array.from({ length: 8 }, (_, index) => ({ classNo: index + 1, players: ["선수"] })),
  })
  const bracket = reducer(imported, { type: "create_bracket", grade: "2", format: "bo3" })
  assert.deepEqual(
    bracket.matches.filter((match) => match.gender === "m" && match.round === "prelim").map((match) => [match.teamAId, match.teamBId]),
    [
      ["g2-c1", "g2-c2"],
      ["g2-c3", "g2-c4"],
      ["g2-c5", "g2-c6"],
      ["g2-c7", "g2-c8"],
    ],
  )
  assert.equal(
    bracket.matches.filter((match) => match.round === "semi" || match.round === "final" || match.round === "third").every((match) => match.teamAId === "" && match.teamBId === ""),
    true,
  )
  assert.equal(bracket.matches.some((match) => match.grade === "2" && match.round === "showdown"), true)
  assert.equal(bracket.activeMatchId, "keep-live")
  const again = reducer(bracket, { type: "create_bracket", grade: "2", format: "bo5" })
  assert.equal(again, bracket)

  const seven = reducer(
    { ...base, activeMatchId: null },
    { type: "import_roster", grade: "1", rows: Array.from({ length: 7 }, (_, index) => ({ classNo: index + 1, players: ["선수"] })) },
  )
  const gradeOne = reducer(seven, { type: "create_bracket", grade: "1", format: "bo3" })
  const bye = gradeOne.matches.find((match) => match.round === "prelim" && match.number === 4)
  assert.equal(bye?.teamAId, "g1-c7")
  assert.equal(bye?.teamBId, "")
  assert.equal(gradeOne.matches.find((match) => match.round === "semi" && match.number === 2)?.teamBId, "g1-c7")
  assert.equal(gradeOne.matches.find((match) => match.round === "final")?.teamBId, "")

  let played = reducer(bracket, { type: "set_active_match", matchId: "bracket-2-m-prelim-1" })
  played = reducer(played, { type: "update_match", matchId: "bracket-2-m-prelim-1", format: "bo1" })
  played = reducer(played, { type: "award_game", side: "b", nextGameId: "prelim-winner" })
  assert.equal(played.matches.find((match) => match.gender === "m" && match.round === "semi" && match.number === 1)?.teamAId, "g2-c2")
  const undone = reducer(played, { type: "revoke_game", side: "b" })
  assert.equal(undone.matches.find((match) => match.gender === "m" && match.round === "semi" && match.number === 1)?.teamAId, "")
})
