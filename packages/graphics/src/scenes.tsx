import {
  formatLabel,
  nextMatch,
  resolve,
  type BroadcastState,
  type ResolvedMatch,
  type Side,
  type Team,
} from "@arena/shared"
import { Mark } from "./Mark"
import { SchoolLogo } from "./SchoolLogo"
import { sideColor, tint } from "./color"

export function Unset({ eventName }: { eventName: string }) {
  return (
    <section className="bx-full bx-standby">
      <SchoolLogo className="bx-standby-logo" />
      <h1>{eventName}</h1>
    </section>
  )
}

export function Standby({ state }: { state: BroadcastState }) {
  const resolved = resolve(state)
  const { match, teamA, teamB } = resolved
  if (!match) return <Unset eventName={state.eventName} />
  const upcoming = nextMatch(state)
  const upcomingA = upcoming ? state.teams.find((team) => team.id === upcoming.teamAId) : null
  const upcomingB = upcoming ? state.teams.find((team) => team.id === upcoming.teamBId) : null
  return (
    <section className="bx-full bx-standby">
      <SchoolLogo className="bx-standby-logo" />
      <h1>{state.eventName}</h1>
      <div className="bx-matchup">
        <MatchTeam team={teamA} side="a" />
        <div className="bx-matchup-vs">VS</div>
        <MatchTeam team={teamB} side="b" />
      </div>
      <div className="bx-standby-meta">{formatLabel(match.format)}</div>
      {upcoming ? (
        <div className="bx-later">
          다음 {upcoming.number}경기
          {upcomingA && upcomingB ? ` ${upcomingA.shortName} 대 ${upcomingB.shortName}` : ""}
        </div>
      ) : null}
    </section>
  )
}

function MatchTeam({ team, side }: { team: Team | null; side: Side }) {
  return (
    <div className="bx-matchup-team" data-side={side}>
      {team ? (
        <Mark team={team} size={64} color={sideColor[side]} />
      ) : (
        <span className="bx-mark bx-mono" style={{ width: 64, height: 64, color: sideColor[side], borderColor: sideColor[side] }} />
      )}
      <div>
        <strong>{team?.shortName ?? "미정"}</strong>
        <em>{team?.school || (side === "a" ? "블루" : "레드")}</em>
      </div>
    </div>
  )
}

export function Intro({ state }: { state: BroadcastState }) {
  const resolved = resolve(state)
  const { match } = resolved
  if (!match) return <Unset eventName={state.eventName} />
  return (
    <section className="bx-full bx-intro">
      <header className="bx-intro-top">
        <SchoolLogo className="bx-intro-logo" />
        <span className="event">{state.eventName}</span>
      </header>
      <div className="bx-intro-split">
        <IntroColumn resolved={resolved} side="a" />
        <IntroColumn resolved={resolved} side="b" />
        <div className="bx-vs">
          <span>VS</span>
        </div>
      </div>
    </section>
  )
}

function IntroColumn({
  resolved,
  side,
}: {
  resolved: ResolvedMatch
  side: Side
}) {
  const team = side === "a" ? resolved.teamA : resolved.teamB
  const players = side === "a" ? resolved.playersA : resolved.playersB
  const color = sideColor[side]
  return (
    <div className="bx-intro-col" data-side={side} data-dense={players.length >= 5 ? "true" : "false"} style={{ ["--side" as string]: color }}>
      <div className="bx-intro-body">
        <h2 className="bx-intro-name">{team?.shortName ?? (side === "a" ? "블루" : "레드")}</h2>
        <p className="bx-intro-school">{team?.school || "미정"}</p>
        {players.some((player) => player.name.trim() && player.name.trim() !== "선수") ? (
        <ol className="bx-roster">
          {players.filter((player) => player.name.trim() && player.name.trim() !== "선수").map((player) => {
            const handle = player.handle
            return (
              <li key={player.id}>
                {side === "b" ? (
                  <>
                    {handle ? <span className="tag">{handle}</span> : null}
                    <span className="name">{player.name}</span>
                  </>
                ) : (
                  <>
                    <span className="name">{player.name}</span>
                    {handle ? <span className="tag">{handle}</span> : null}
                  </>
                )}
              </li>
            )
          })}
        </ol>
        ) : (
          <p className="bx-roster-empty">명단 없음</p>
        )}
      </div>
    </div>
  )
}

export function Result({ state }: { state: BroadcastState }) {
  const resolved = resolve(state)
  const { match, teamA, teamB } = resolved
  if (!match) return <Unset eventName={state.eventName} />
  const winnerSide = resolved.winner
  const winner = winnerSide === "a" ? teamA : winnerSide === "b" ? teamB : null
  const winnerColor = winnerSide === "a" || winnerSide === "b" ? sideColor[winnerSide] : sideColor.a
  const upcoming = nextMatch(state)
  const upcomingA = upcoming ? state.teams.find((team) => team.id === upcoming.teamAId) : null
  const upcomingB = upcoming ? state.teams.find((team) => team.id === upcoming.teamBId) : null
  return (
    <section className="bx-full bx-result">
      {winner ? <div className="bx-result-glow" style={{ background: `radial-gradient(closest-side, ${tint(winnerColor, 0.5)}, transparent 72%)` }} /> : null}
      <div className="bx-result-body">
        <SchoolLogo className="bx-result-logo" />
        {winner ? (
          <>
            <div className="bx-result-school">{winner.school}</div>
            <h2 className="bx-result-name">{winner.shortName}</h2>
          </>
        ) : (
          <h2 className="bx-pending">세트 스코어</h2>
        )}
        <div className="bx-result-score">
          <div>
            <b key={resolved.winsA}>{resolved.winsA}</b>
            <small style={{ color: sideColor.a }}>{teamA?.shortName ?? "블루"}</small>
          </div>
          <i className="bx-result-bar" />
          <div>
            <b key={resolved.winsB}>{resolved.winsB}</b>
            <small style={{ color: sideColor.b }}>{teamB?.shortName ?? "레드"}</small>
          </div>
        </div>
      </div>
      {upcoming ? (
        <footer className="bx-result-next">
          다음 {upcoming.number}경기
          {upcomingA && upcomingB ? ` ${upcomingA.shortName} 대 ${upcomingB.shortName}` : ""}
        </footer>
      ) : null}
    </section>
  )
}
