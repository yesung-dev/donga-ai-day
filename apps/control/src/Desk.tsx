import { Mark, cx } from "@arena/graphics"
import {
  isComplete,
  matchHint,
  matchLabel,
  matchPhase,
  parseRoster,
  seriesWins,
  setNumber,
  widgetList,
  type Action,
  type BroadcastState,
  type Grade,
  type SeriesFormat,
  type Side,
  type Team,
  type WidgetId,
} from "@arena/shared"
import { useRef, useState } from "react"
import { CommitText } from "./fields"

const formats: SeriesFormat[] = ["bo1", "bo3", "bo5"]
const formatName: Record<SeriesFormat, string> = { bo1: "단판", bo3: "3판", bo5: "5판" }
const phases = { air: "지금 경기", done: "종료", progress: "진행", soon: "예정" } as const

export function Desk({
  state,
  dispatch,
  editing,
  selected,
  onEdit,
  onSelect,
}: {
  state: BroadcastState
  dispatch: (action: Action) => void
  editing: boolean
  selected: WidgetId | null
  onEdit: (editing: boolean) => void
  onSelect: (id: WidgetId) => void
}) {
  const grade: Grade = state.boardGrade === "2" ? "2" : "1"
  const division = state.division === "f" || state.division === "x" ? state.division : "m"
  const pool = state.matches.filter((item) => item.grade === grade && phaseOf(item) === division)
  const [pickedId, setPickedId] = useState<string | null>(null)
  const picked =
    pool.find((item) => item.id === pickedId) ??
    pool.find((item) => item.id === state.activeMatchId) ??
    pool.find((item) => !isComplete(item)) ??
    pool[0] ??
    null
  const onAir = Boolean(picked && picked.id === state.activeMatchId)
  const teamA = state.teams.find((team) => team.id === picked?.teamAId) ?? null
  const teamB = state.teams.find((team) => team.id === picked?.teamBId) ?? null
  const winsA = picked ? seriesWins(picked, "a") : 0
  const winsB = picked ? seriesWins(picked, "b") : 0
  const complete = picked ? isComplete(picked) : false
  const lastWinner = picked ? [...picked.games].reverse().find((game) => game.winner)?.winner : undefined
  const widgets = widgetList.filter((widget) => widget.chrome === state.chrome)
  const current = selected ? state.layout[selected] : null
  const [armed, setArmed] = useState<string | null>(null)
  const awardLock = useRef(0)

  function giveSet(side: Side) {
    if (!picked || !onAir) return
    if (!(side === "a" ? picked.teamAId : picked.teamBId)) return
    const now = Date.now()
    if (now - awardLock.current < 800) return
    awardLock.current = now
    dispatch({ type: "award_game", side, matchId: picked.id, nextGameId: crypto.randomUUID() })
  }

  function confirm(id: string, run: () => void) {
    if (armed === id) {
      run()
      setArmed(null)
      return
    }
    setArmed(id)
  }

  return (
    <aside className="cr-desk">
      <div className="cr-desk-main">
      <div className="cr-rail-label">경기 정보</div>
      <p className="cr-help">여기서 고친 이름과 선수는 바로 저장됩니다. 방송 화면은 왼쪽에서만 바뀝니다.</p>

      <span className="cr-label">대회 이름</span>
      <CommitText
        className="cr-field"
        value={state.eventName}
        ariaLabel="대회 이름"
        maxLength={48}
        onCommit={(name) => dispatch({ type: "set_event_name", name })}
      />

      {picked ? (
        <section className="cr-block">
          <h3>
            {matchLabel(picked)} · {setNumber(picked)}세트
            {complete ? " · 종료" : ""}
            {onAir ? "" : " · 방송 아님"}
          </h3>
          {onAir ? null : (
            <button className="cr-link" type="button" onClick={() => dispatch({ type: "set_active_match", matchId: picked.id })}>
              이 경기를 방송에 올리기
            </button>
          )}
          <div className="cr-row-actions">
            {formats.map((format) => (
              <button
                key={format}
                className={cx("cr-link", picked.format === format && "is-on")}
                type="button"
                onClick={() => dispatch({ type: "update_match", matchId: picked.id, format })}
              >
                {formatName[format]}
              </button>
            ))}
          </div>
          <button
            className="cr-win-main cr-win"
            type="button"
            style={{ ["--side" as string]: "#3DDCFF" }}
            disabled={!onAir || complete || !picked.teamAId}
            onClick={() => giveSet("a")}
          >
            <span className="cr-win-score">{winsA}</span>
            <span>
              <strong>블루 {teamA?.shortName ?? "상대 없음"} 이김</strong>
              <em>{picked.teamAId ? "이 세트를 블루 승리로 기록" : "팀이 없어 기록할 수 없습니다"}</em>
            </span>
          </button>
          <button
            className="cr-win-main cr-win"
            type="button"
            style={{ ["--side" as string]: "#FF4D6A" }}
            disabled={!onAir || complete || !picked.teamBId}
            onClick={() => giveSet("b")}
          >
            <span className="cr-win-score">{winsB}</span>
            <span>
              <strong>레드 {teamB?.shortName ?? "상대 없음"} 이김</strong>
              <em>{picked.teamBId ? "이 세트를 레드 승리로 기록" : "팀이 없어 기록할 수 없습니다"}</em>
            </span>
          </button>
          <button
            className="cr-link"
            type="button"
            disabled={!onAir || !lastWinner}
            onClick={() => lastWinner && picked && dispatch({ type: "revoke_game", side: lastWinner, matchId: picked.id })}
          >
            {lastWinner ? "방금 세트 취소" : "취소할 세트 없음"}
          </button>
        </section>
      ) : (
        <p className="cr-note">이 구분에는 경기가 없습니다.</p>
      )}

      <CameraSelect
        label={state.cameraLabel}
        casters={state.casters}
        onSelect={(label) => dispatch({ type: "set_camera", label })}
        onCaster={(index, name) => dispatch({ type: "set_caster", index, name })}
      />

      <section className="cr-block">
        <button className="cr-toggle" type="button" onClick={() => onEdit(!editing)}>
          그래픽 위치 조정
          <i className={cx("cr-switch", editing && "is-on")}>
            <i />
          </i>
        </button>
        {editing ? <p className="cr-note">미리보기에서 끌어다 놓습니다. 경기 중에는 꺼 두세요.</p> : null}
        {editing
          ? widgets.map((widget) => (
              <button
                key={widget.id}
                type="button"
                className={cx("cr-widget", selected === widget.id && "is-on")}
                onClick={() => onSelect(widget.id)}
              >
                {widget.ko}
              </button>
            ))
          : null}
        {editing && current && selected ? (
          <>
            <label className="cr-check">
              <input
                type="checkbox"
                checked={current.visible}
                onChange={(event) =>
                  dispatch({ type: "patch_layout", widgetId: selected, patch: { visible: event.target.checked } })
                }
              />
              이 그래픽 보이기
            </label>
            <button className="cr-link" type="button" onClick={() => dispatch({ type: "reset_layout" })}>
              기본 위치로
            </button>
          </>
        ) : null}
        <div className="cr-switcher" style={{ marginTop: 10 }}>
          <button
            type="button"
            className={cx(state.chrome === "frame" && "is-on")}
            onClick={() => dispatch({ type: "set_chrome", chrome: "frame" })}
          >
            빈칸에 맞추기
          </button>
          <button
            type="button"
            className={cx(state.chrome === "float" && "is-on")}
            onClick={() => dispatch({ type: "set_chrome", chrome: "float" })}
          >
            화면 위에 겹치기
          </button>
        </div>
      </section>
      </div>
      <div className="cr-desk-side">
        <GradeBoard state={state} dispatch={dispatch} armed={armed} onConfirm={confirm} pickedId={picked?.id ?? null} onPick={setPickedId} />
      </div>
    </aside>
  )
}

function TeamForm({
  team,
  state,
  dispatch,
  armed,
  onConfirm,
}: {
  team: Team
  state: BroadcastState
  dispatch: (action: Action) => void
  armed: string | null
  onConfirm: (id: string, run: () => void) => void
}) {
  const armedId = `team:${team.id}`
  return (
    <article className="cr-team">
      <div className="cr-team-head">
        <label className="cr-upload">
          <Mark team={team} size={44} />
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            aria-label={`${team.shortName} 로고`}
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ""
              if (file) void uploadLogo(team.id, file)
            }}
          />
        </label>
        <div style={{ flex: 1 }}>
          <span className="cr-label">{team.classNo > 0 ? (team.gender === "f" ? "여자" : "남자") : "그 외"} · 학년-반</span>
          <CommitText
            className="cr-field"
            value={team.school}
            ariaLabel="학년-반"
            maxLength={32}
            onCommit={(school) => dispatch({ type: "update_team", teamId: team.id, patch: { school } })}
          />
          <span className="cr-label">팀명</span>
          <CommitText
            className="cr-field"
            value={team.shortName}
            ariaLabel="팀명"
            maxLength={12}
            onCommit={(shortName) => dispatch({ type: "update_team", teamId: team.id, patch: { shortName } })}
          />
        </div>
      </div>
      {team.playerIds.map((playerId, index) => {
        const player = state.players.find((item) => item.id === playerId)
        if (!player) return null
        return (
          <div key={player.id}>
            <span className="cr-label">선수 {index + 1}</span>
            <div className="cr-player-edit">
              <CommitText
                className="cr-field"
                value={player.name}
                placeholder="이름"
                ariaLabel={`선수 ${index + 1} 이름`}
                maxLength={16}
                onCommit={(name) => dispatch({ type: "update_player", playerId: player.id, patch: { name } })}
              />
              <CommitText
                className="cr-field"
                value={player.handle}
                placeholder="아이디"
                ariaLabel={`선수 ${index + 1} 아이디`}
                maxLength={24}
                onCommit={(handle) => dispatch({ type: "update_player", playerId: player.id, patch: { handle } })}
              />
              <button
                className="cr-link"
                type="button"
                disabled={team.playerIds.length <= 1}
                onClick={() => dispatch({ type: "remove_player", playerId: player.id })}
              >
                빼기
              </button>
            </div>
          </div>
        )
      })}
      <div className="cr-row-actions">
        <button
          className="cr-link"
          type="button"
          disabled={team.playerIds.length >= 6}
          onClick={() => dispatch({ type: "add_player", teamId: team.id, playerId: crypto.randomUUID() })}
        >
          선수 추가
        </button>
        <button
          className="cr-link cr-danger"
          type="button"
          onClick={() => onConfirm(armedId, () => dispatch({ type: "remove_team", teamId: team.id }))}
        >
          {armed === armedId ? "한번 더: 팀과 경기 삭제" : "팀 삭제"}
        </button>
      </div>
    </article>
  )
}

function GradeBoard({
  state,
  dispatch,
  armed,
  onConfirm,
  pickedId,
  onPick,
}: {
  state: BroadcastState
  dispatch: (action: Action) => void
  armed: string | null
  onConfirm: (id: string, run: () => void) => void
  pickedId: string | null
  onPick: (matchId: string) => void
}) {
  const grade: Grade = state.boardGrade === "2" ? "2" : "1"
  const [sheet, setSheet] = useState("")
  const [note, setNote] = useState("")
  const [format, setFormat] = useState<SeriesFormat>("bo3")
  const expected = grade === "1" ? 7 : 8
  const division = state.division === "f" || state.division === "x" ? state.division : "m"
  const classes = state.teams
    .filter((team) => team.grade === grade && team.classNo > 0 && (division === "x" || team.gender === division))
    .sort((left, right) => Number(left.gender === "f") - Number(right.gender === "f") || left.classNo - right.classNo)
  const extras = state.teams.filter((team) => team.grade === grade && team.classNo === 0 && (division === "x" || team.gender === division))
  const options = [...classes, ...extras]
  const matches = state.matches
    .filter((match) => match.grade === grade && phaseOf(match) === division)
    .sort((left, right) => left.number - right.number)

  function paste() {
    const rows = parseRoster(sheet)
    if (rows.length === 0) {
      setNote("반과 이름을 찾지 못했습니다. 한 줄에 1반 김도윤 이서준 박하준 처럼 적거나 표에서 붙여 넣으세요.")
      return
    }
    dispatch({ type: "import_roster", grade, rows })
    const found = new Set(rows.map((row) => row.classNo))
    const missing = Array.from({ length: expected }, (_, index) => index + 1).filter((classNo) => !found.has(classNo))
    setNote(
      missing.length > 0
        ? `${rows.length}개 반을 넣었습니다. 아직 없는 반: ${missing.map((classNo) => `${classNo}반`).join(", ")}`
        : `${grade}학년 ${rows.length}개 반 명단을 넣었습니다.`,
    )
  }

  function addGame() {
    const matchId = crypto.randomUUID()
    dispatch({
      type: "add_match",
      matchId,
      gameId: `${matchId}-g1`,
      teamAId: "",
      teamBId: "",
      format,
      grade,
    })
    setNote("경기를 추가했습니다. 번호를 누르면 그 경기가 방송으로 나가고, 칸에서 블루와 레드를 고릅니다.")
  }

  function addBracket() {
    dispatch({ type: "create_bracket", grade, format })
    setNote(
      grade === "1"
        ? "남자는 3·4위전 다음 결승으로 끝내고, 여자도 같은 순서로 이어서 합니다. 8반이 없어서 7반은 준결승으로 올라갑니다. 마지막은 남녀 1등전입니다."
        : "남자는 3·4위전 다음 결승으로 끝내고, 여자도 같은 순서로 이어서 합니다. 둘 다 끝나면 남녀 1등전이 채워집니다.",
    )
  }

  const roundOrder = { prelim: 0, semi: 1, third: 2, final: 3, showdown: 4 } as const
  const ordered = [...matches].sort((left, right) => {
    const leftGender = left.round === "showdown" ? 2 : left.gender === "f" ? 1 : 0
    const rightGender = right.round === "showdown" ? 2 : right.gender === "f" ? 1 : 0
    const leftOrder = left.round ? roundOrder[left.round] : 9
    const rightOrder = right.round ? roundOrder[right.round] : 9
    return leftGender - rightGender || leftOrder - rightOrder || left.number - right.number
  })

  function assign(matchId: string, side: "a" | "b", teamId: string) {
    dispatch({
      type: "update_match",
      matchId,
      ...(side === "a" ? { teamAId: teamId } : { teamBId: teamId }),
    })
  }

  return (
    <>
      <section className="cr-block">
        <h3>경기 구분</h3>
        <div className="cr-switcher is-three">
          {(
            [
              ["m", "남자 경기"],
              ["f", "여자 경기"],
              ["x", "남녀 1등전"],
            ] as const
          ).map(([id, label]) => (
            <button key={id} className={cx(division === id && "is-on")} type="button" onClick={() => dispatch({ type: "set_division", division: id })}>
              {label}
            </button>
          ))}
        </div>
        <p className="cr-note">
          {division === "x"
            ? "남자 1등과 여자 1등이 끝나면 이 경기에 들어갑니다. 순위와는 별개입니다."
            : division === "f"
              ? "여자 경기만 보입니다. 남자 대진이 끝난 뒤에 진행하세요."
              : "남자 경기만 보입니다. 이 대진을 끝낸 다음 여자 경기로 넘기세요."}
        </p>
      </section>
      <section className="cr-block">
        <h3>학년 명단</h3>
        <div className="cr-switcher">
          {(["1", "2"] as const).map((item) => (
            <button key={item} className={cx(grade === item && "is-on")} type="button" onClick={() => dispatch({ type: "set_board_grade", grade: item })}>
              {item}학년 {item === "1" ? "7반" : "8반"}
            </button>
          ))}
        </div>
        <p className="cr-note">남자는 예선, 준결승, 3·4위전, 결승 순입니다. 남자를 끝낸 다음 여자도 같은 순서로 하고, 마지막에 남녀 1등전을 합니다.</p>
        <textarea
          className="cr-sheet"
          value={sheet}
          aria-label={`${grade}학년 명단`}
          placeholder={"1반 남\t김도윤\t이서준\t박하준\n1반 여\t최민재\t정유나\t한시우"}
          onChange={(event) => setSheet(event.target.value)}
        />
        <button className="cr-link" type="button" onClick={paste}>
          명단 넣기
        </button>
        {note ? <p className="cr-note">{note}</p> : null}
      </section>

      <section className="cr-block">
        <h3>{grade}학년 경기</h3>
        <div className="cr-row-actions">
          {formats.map((item) => (
            <button key={item} className={cx("cr-link", format === item && "is-on")} type="button" onClick={() => setFormat(item)}>
              {formatName[item]}
            </button>
          ))}
          <button className="cr-link" type="button" onClick={addGame}>
            경기 추가
          </button>
          <button className="cr-link" type="button" onClick={addBracket}>
            8강 대진 만들기
          </button>
        </div>
        <p className="cr-note">예선, 준결승, 3·4위전, 결승 순입니다. 남자를 끝낸 다음 여자도 같은 순서로 진행합니다.</p>
        {ordered.length === 0 ? <p className="cr-note">아직 경기가 없습니다.</p> : null}
        {ordered.map((item) => {
          const onAir = item.id === state.activeMatchId
          const pickedHere = item.id === pickedId
          const armedId = `match:${item.id}`
          const blue = state.teams.find((team) => team.id === item.teamAId)
          const red = state.teams.find((team) => team.id === item.teamBId)
          const hint = matchHint(item)
          const label = matchLabel(item)
          return (
            <article className={cx("cr-match-card", pickedHere && "is-picked", onAir && "is-on")} key={item.id}>
              <div className="cr-match-row">
                <button
                  className={cx("cr-match-jump", pickedHere && "is-picked", onAir && "is-on")}
                  type="button"
                  onClick={() => onPick(item.id)}
                >
                  <span>{onAir ? "방송 중" : phases[matchPhase(state, item)]}</span>
                  <strong>{label}</strong>
                  <em>
                    {blue?.shortName ?? "블루"} {seriesWins(item, "a")} : {seriesWins(item, "b")} {red?.shortName ?? "레드"}
                  </em>
                </button>
                {onAir ? null : (
                  <button className="cr-link" type="button" onClick={() => dispatch({ type: "set_active_match", matchId: item.id })}>
                    방송
                  </button>
                )}
                <button className="cr-link cr-danger" type="button" onClick={() => onConfirm(armedId, () => dispatch({ type: "remove_match", matchId: item.id }))}>
                  {armed === armedId ? "한번 더" : "삭제"}
                </button>
              </div>
              {hint ? <p className="cr-note">{hint}</p> : null}
              <label className="cr-side-slot">
                <span className="is-blue">블루</span>
                <select aria-label={`${label} 블루`} value={item.teamAId} onChange={(event) => assign(item.id, "a", event.target.value)}>
                  <option value="">아직 없음</option>
                  {options.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.classNo > 0 ? `${team.classNo}반 ${team.gender === "f" ? "여" : "남"}` : team.shortName}
                    </option>
                  ))}
                </select>
              </label>
              <label className="cr-side-slot">
                <span className="is-red">레드</span>
                <select aria-label={`${label} 레드`} value={item.teamBId} onChange={(event) => assign(item.id, "b", event.target.value)}>
                  <option value="">아직 없음</option>
                  {options.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.classNo > 0 ? `${team.classNo}반 ${team.gender === "f" ? "여" : "남"}` : team.shortName}
                    </option>
                  ))}
                </select>
              </label>
            </article>
          )
        })}
      </section>

      <section className="cr-block">
        <h3>{grade}학년 반</h3>
        {classes.length === 0 ? <p className="cr-note">표를 붙여 넣고 명단 넣기를 누르세요. 한 반에 1명부터 6명까지 됩니다.</p> : null}
        {classes.map((team) => (
          <TeamForm key={team.id} team={team} state={state} dispatch={dispatch} armed={armed} onConfirm={onConfirm} />
        ))}
        {extras.map((team) => (
          <TeamForm key={team.id} team={team} state={state} dispatch={dispatch} armed={armed} onConfirm={onConfirm} />
        ))}
        <button className="cr-link" type="button" onClick={() => addTeam(dispatch, grade)}>
          반이 아닌 팀 추가
        </button>
      </section>
    </>
  )
}

function phaseOf(match: { round?: string; gender?: string }): "m" | "f" | "x" {
  if (match.round === "showdown") return "x"
  return match.gender === "f" ? "f" : "m"
}

function CameraSelect({
  label,
  casters,
  onSelect,
  onCaster,
}: {
  label: string | null
  casters: [string, string]
  onSelect: (label: string) => void
  onCaster: (index: 0 | 1, name: string) => void
}) {
  const [cameras, setCameras] = useState<string[]>([])
  const [error, setError] = useState("")

  async function refresh() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      stream.getTracks().forEach((track) => track.stop())
      const devices = await navigator.mediaDevices.enumerateDevices()
      const names = devices
        .filter((device) => device.kind === "videoinput" && device.label)
        .map((device) => device.label)
      setCameras([...new Set(names)])
      setError("")
    } catch {
      setError("카메라 권한을 허용해야 목록이 나옵니다.")
    }
  }

  const options = label && !cameras.includes(label) ? [label, ...cameras] : cameras

  return (
    <section className="cr-block">
      <h3>중계석 카메라</h3>
        <p className="cr-note">콘솔에서만 카메라 권한을 묻습니다. 고른 뒤 왼쪽 중계석을 누르면 방송에 나갑니다.</p>
      <div className="cr-row-actions">
        <button className="cr-link" type="button" onClick={() => void refresh()}>
          카메라 목록
        </button>
      </div>
      <select className="cr-select" aria-label="중계석 카메라" value={label ?? ""} onChange={(event) => onSelect(event.target.value)}>
        <option value="">선택 안 함</option>
        {options.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </select>
      {error ? <p className="cr-note">{error}</p> : null}
      <span className="cr-label">캐스터</span>
      <div className="cr-caster-fields">
        <CommitText className="cr-field" value={casters[0]} ariaLabel="캐스터 1" placeholder="이름" maxLength={24} onCommit={(name) => onCaster(0, name)} />
        <CommitText className="cr-field" value={casters[1]} ariaLabel="캐스터 2" placeholder="이름" maxLength={24} onCommit={(name) => onCaster(1, name)} />
      </div>
    </section>
  )
}

function addTeam(dispatch: (action: Action) => void, grade: Grade) {
  dispatch({
    type: "add_team",
    teamId: crypto.randomUUID(),
    playerIds: [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()],
    color: "#F4F0E6",
    grade,
  })
}

async function uploadLogo(teamId: string, file: File) {
  const body = new FormData()
  body.append("file", file)
  await fetch(`/api/logo/${teamId}`, { method: "POST", body })
}
