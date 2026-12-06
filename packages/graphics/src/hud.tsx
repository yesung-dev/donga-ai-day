import {
  formatLabel,
  type ResolvedMatch,
  type Side,
} from "@arena/shared"
import { sideColor } from "./color"
import { SchoolLogo } from "./SchoolLogo"
import { Mark } from "./Mark"

export function Diamond() {
  return (
    <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
      <path d="M4 0.6 7.4 4 4 7.4 0.6 4Z" fill="#f5c451" />
    </svg>
  )
}

function pad(value: number): string {
  return String(value).padStart(2, "0")
}

function seriesName(format: "bo1" | "bo3" | "bo5"): string {
  if (format === "bo1") return "단판"
  if (format === "bo5") return "5판 3선승"
  return "3판 2선승"
}

function ScoreBlock({ value, sub, side }: { value: number; sub: string | null; side: Side }) {
  return (
    <div className="bx-scoreblock" data-side={side}>
      <span className="bx-score" key={value}>
        {value}
      </span>
      {sub ? <span className="bx-subscore">{sub}</span> : null}
    </div>
  )
}

function TeamSide({
  resolved,
  side,
  compact = false,
}: {
  resolved: ResolvedMatch
  side: Side
  compact?: boolean
}) {
  const team = side === "a" ? resolved.teamA : resolved.teamB
  if (!resolved.match) return null
  const wins = side === "a" ? resolved.winsA : resolved.winsB
  return (
    <div className={compact ? "bx-bug" : "bx-side"} data-side={side}>
      {team ? <Mark team={team} size={compact ? 52 : 58} color={sideColor[side]} /> : <span className="bx-mark bx-mono" style={{ width: compact ? 52 : 58, height: compact ? 52 : 58, color: sideColor[side], borderColor: sideColor[side] }} />}
      <div className="bx-names">
        <div className="bx-short">{team?.shortName ?? "미정"}</div>
        <div className="bx-school">{team?.school || (side === "a" ? "블루" : "레드")}</div>
      </div>
      <div className="bx-grow" />
      <ScoreBlock value={wins} sub={null} side={side} />
    </div>
  )
}

export function TopBar({ resolved }: { resolved: ResolvedMatch }) {
  if (!resolved.match) return null
  return (
    <header className="bx-top">
      <TeamSide resolved={resolved} side="a" />
      <div className="bx-set">
        <span className="k">세트</span>
        <span className="n">{pad(resolved.setNumber)}</span>
      </div>
      <TeamSide resolved={resolved} side="b" />
    </header>
  )
}

export function BottomBar({ resolved, eventName }: { resolved: ResolvedMatch; eventName: string }) {
  if (!resolved.match) return null
  return (
    <footer className="bx-bottom">
      <div className="bx-bottom-mode">
        <div className="event">{eventName}</div>
      </div>
      <div className="bx-bottom-set">
        <span className="k">{seriesName(resolved.match.format)}</span>
      </div>
      <div className="bx-bottom-event">
        <SchoolLogo className="bx-bottom-logo" />
      </div>
    </footer>
  )
}

export function ScoreBug({ resolved, side }: { resolved: ResolvedMatch; side: Side }) {
  if (!resolved.match) return null
  return <TeamSide resolved={resolved} side={side} compact />
}

export function ModeChip({ resolved }: { resolved: ResolvedMatch }) {
  if (!resolved.match) return null
  return (
    <div className="bx-chip">
      <Diamond />
      <span className="set">
        {formatLabel(resolved.match.format)} · {resolved.setNumber}세트
      </span>
    </div>
  )
}
