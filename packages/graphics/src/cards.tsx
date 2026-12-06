import type { Player, Side, Team } from "@arena/shared"

export function PlayerCard({
  player,
  team,
  side,
}: {
  player: Player
  team: Team
  side: Side
}) {
  return (
    <aside className="bx-player" data-side={side} key={player.id}>
      <i className="stripe" />
      <div className="body">
        <div className="name">{player.name}</div>
        <div className="meta">
          {team.school} · {team.shortName}
        </div>
      </div>
      <div className="tag">{player.handle || "아이디 없음"}</div>
    </aside>
  )
}

export function MvpCard({
  player,
  team,
  side,
}: {
  player: Player
  team: Team
  side: Side
}) {
  return (
    <aside className="bx-mvp" data-side={side} key={player.id}>
      <div className="kicker">MVP</div>
      <div className="name">{player.name}</div>
      <div className="meta">
        <b>{team.shortName}</b>
        {"  "}
        {team.school}
        {player.handle ? `  ·  ${player.handle}` : ""}
      </div>
    </aside>
  )
}
