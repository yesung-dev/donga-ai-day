import { cx } from "@arena/graphics"
import type { SceneId } from "@arena/shared"

const steps: Array<{ id: SceneId; title: string; hint: string }> = [
  { id: "standby", title: "대기 화면", hint: "시작 전" },
  { id: "bracket", title: "대진표", hint: "남녀 순위" },
  { id: "booth", title: "중계석", hint: "카메라" },
  { id: "intro", title: "팀 소개", hint: "선수 명단" },
  { id: "live", title: "인게임", hint: "경기 중" },
  { id: "result", title: "결과 발표", hint: "승리 팀" },
]

export function SceneRail({ scene, onSelect }: { scene: SceneId; onSelect: (scene: SceneId) => void }) {
  return (
    <nav className="cr-scenes" aria-label="방송 화면">
      <div className="cr-rail-label">방송 화면</div>
      {steps.map((item) => (
        <button
          key={item.id}
          className={cx(scene === item.id && "is-on")}
          onClick={() => onSelect(item.id)}
          type="button"
        >
          <em>{scene === item.id ? "지금 나가는 중" : item.hint}</em>
          <strong>{item.title}</strong>
        </button>
      ))}
    </nav>
  )
}
