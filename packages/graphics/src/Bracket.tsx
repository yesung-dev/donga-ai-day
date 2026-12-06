import { matchWinner, seriesWins, type BroadcastState, type Gender, type Match, type RoundId } from "@arena/shared"
import { SchoolLogo } from "./SchoolLogo"
import { cx } from "./cx"

export function Bracket({ state }: { state: BroadcastState }) {
  const grade = state.boardGrade === "2" ? "2" : "1"
  const division = state.division === "f" || state.division === "x" ? state.division : "m"
  if (division === "x") return <Showdown state={state} grade={grade} />
  return (
    <section className="bx-full bx-bracket is-one">
      <header className="bx-bracket-head">
        <SchoolLogo className="bx-bracket-logo" />
        <h1>
          {grade}학년 {division === "f" ? "여자" : "남자"}
        </h1>
        <span className="bx-bracket-event">{state.eventName}</span>
      </header>
      <div className="bx-bracket-body">
        <GenderTree state={state} grade={grade} gender={division} />
      </div>
    </section>
  )
}

function Showdown({ state, grade }: { state: BroadcastState; grade: "1" | "2" }) {
  const match = state.matches.find((item) => item.grade === grade && item.round === "showdown")
  const teamA = state.teams.find((team) => team.id === match?.teamAId)
  const teamB = state.teams.find((team) => team.id === match?.teamBId)
  return (
    <section className="bx-full bx-bracket is-showdown">
      <header className="bx-bracket-head">
        <SchoolLogo className="bx-bracket-logo" />
        <h1>{grade}학년</h1>
        <span className="bx-bracket-event">{state.eventName}</span>
      </header>
      <div className="bx-showdown-stage">
        <div className="bx-showdown-side" data-side="a">
          <span>남자 1등</span>
          <strong>{teamA?.shortName ?? "미정"}</strong>
          <em>{teamA?.school ?? ""}</em>
          <b>{match ? seriesWins(match, "a") : 0}</b>
        </div>
        <i>VS</i>
        <div className="bx-showdown-side" data-side="b">
          <span>여자 1등</span>
          <strong>{teamB?.shortName ?? "미정"}</strong>
          <em>{teamB?.school ?? ""}</em>
          <b>{match ? seriesWins(match, "b") : 0}</b>
        </div>
      </div>
    </section>
  )
}

function GenderTree({
  state,
  grade,
  gender,
}: {
  state: BroadcastState
  grade: "1" | "2"
  gender: Gender
}) {
  const pick = (round: RoundId, number: number) =>
    state.matches.find((match) => match.grade === grade && match.gender === gender && match.round === round && match.number === number)
  const final = pick("final", 1)
  const winner = final ? matchWinner(final) : null
  const champion = winner === "a" ? final?.teamAId : winner === "b" ? final?.teamBId : ""
  return (
    <div className="bx-tree">
      <div className="bx-tree-col">
        {[1, 2, 3, 4].map((number) => (
          <TreeCard key={number} state={state} match={pick("prelim", number)} fallback={`예선 ${number}`} activeId={state.activeMatchId} />
        ))}
      </div>
      <div className="bx-tree-col">
        {[1, 2].map((number) => (
          <TreeCard key={number} state={state} match={pick("semi", number)} fallback={`준결승 ${number}`} activeId={state.activeMatchId} />
        ))}
      </div>
      <div className="bx-tree-col">
        <TreeCard state={state} match={pick("third", 1)} fallback="3·4위전" activeId={state.activeMatchId} />
        <TreeCard state={state} match={final} fallback="결승" activeId={state.activeMatchId} />
      </div>
      <div className="bx-tree-champ">
        <span>1등</span>
        <strong>{teamName(state, champion) || "미정"}</strong>
      </div>
    </div>
  )
}

function TreeCard({
  state,
  match,
  fallback,
  activeId,
}: {
  state: BroadcastState
  match: Match | undefined
  fallback: string
  activeId: string | null
}) {
  const winner = match ? matchWinner(match) : null
  return (
    <article className={cx("bx-tree-card", match?.id === activeId && "is-live")}>
      <span>{fallback}</span>
      <TreeLine name={teamName(state, match?.teamAId)} score={match ? seriesWins(match, "a") : 0} win={winner === "a"} side="a" />
      <TreeLine name={teamName(state, match?.teamBId)} score={match ? seriesWins(match, "b") : 0} win={winner === "b"} side="b" />
    </article>
  )
}

function TreeLine({ name, score, win, side }: { name: string; score: number; win: boolean; side: "a" | "b" }) {
  return (
    <div className={cx("bx-tree-line", win && "is-win")} data-side={side}>
      <b>{name || "미정"}</b>
      <em>{score}</em>
    </div>
  )
}

function teamName(state: BroadcastState, teamId: string | undefined): string {
  if (!teamId) return ""
  return state.teams.find((team) => team.id === teamId)?.shortName ?? ""
}
