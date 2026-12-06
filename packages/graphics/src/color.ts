export const sideColor = { a: "#3DDCFF", b: "#FF4D6A" } as const

export function tint(hex: string, alpha: number): string {
  const raw = hex.replace("#", "")
  if (!/^[0-9a-fA-F]{6}$/.test(raw)) return `rgba(245, 196, 81, ${alpha})`
  const value = Number.parseInt(raw, 16)
  const red = (value >> 16) & 255
  const green = (value >> 8) & 255
  const blue = value & 255
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`
}
