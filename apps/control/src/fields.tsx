import { useEffect, useRef, useState } from "react"

export function CommitText({
  value,
  onCommit,
  className,
  placeholder,
  maxLength,
  ariaLabel,
}: {
  value: string
  onCommit: (value: string) => void
  className?: string
  placeholder?: string
  maxLength?: number
  ariaLabel?: string
}) {
  const [draft, setDraft] = useState(value)
  const focused = useRef(false)

  useEffect(() => {
    if (!focused.current) setDraft(value)
  }, [value])

  return (
    <input
      className={className}
      value={draft}
      placeholder={placeholder}
      maxLength={maxLength}
      aria-label={ariaLabel}
      onFocus={() => {
        focused.current = true
      }}
      onBlur={() => {
        focused.current = false
        if (draft !== value) onCommit(draft)
      }}
      onChange={(event) => setDraft(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur()
      }}
    />
  )
}
