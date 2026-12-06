import type { Team } from "@arena/shared"

export function Mark({ team, size, color = "#F4F0E6" }: { team: Team; size: number; color?: string }) {
  const style = { width: size, height: size }
  if (team.logoUrl) {
    return <img className="bx-mark" src={team.logoUrl} alt="" draggable={false} style={style} />
  }
  return (
    <span className="bx-mark bx-mono" style={{ ...style, color, borderColor: color, fontSize: Math.round(size * 0.42) }}>
      {team.shortName.slice(0, 1) || "팀"}
    </span>
  )
}
