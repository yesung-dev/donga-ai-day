import type { GameModule } from "./types"

/** Visual source of truth for the Brawl Stars broadcast. Mirrored in broadcast.css. */
export const brawlstars: GameModule = {
  id: "brawlstars",
  name: "브롤스타즈",
  rosterSize: 3,
  theme: {
    void: "#07080C",
    plate: "#0C0E13",
    ink: "#F4F0E6",
    muted: "#9C978C",
    gold: "#F5C451",
  },
  modes: [
    { id: "gemGrab", label: "젬 그랩", short: "GEM", score: "count", unit: "젬" },
    { id: "brawlBall", label: "브롤 볼", short: "BALL", score: "count", unit: "골" },
    { id: "heist", label: "하이스트", short: "HEIST", score: "percent", unit: "%" },
    { id: "hotZone", label: "핫 존", short: "ZONE", score: "percent", unit: "%" },
    { id: "knockout", label: "녹아웃", short: "KO", score: "none", unit: "" },
    { id: "bounty", label: "바운티", short: "BOUNTY", score: "count", unit: "별" },
    { id: "wipeout", label: "와이프아웃", short: "WIPE", score: "count", unit: "킬" },
  ],
}

export const teamPalette = ["#3DDCFF", "#FF4D6A", "#8D7CFF", "#7DFFB2", "#FFB15A", "#F5C451"]
