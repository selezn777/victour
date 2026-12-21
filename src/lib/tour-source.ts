export const tripSourceKey = "vt.trip.v1"
export type Journey = { source: string; views: string[] }
const label = (s: string) => s.replace(/[^\p{L}\p{N}_.:/-]/gu, "").slice(0, 210)
export function journey(): Journey {
  const empty = { source: "", views: [] }
  try {
    if (localStorage.getItem("viktour-cookie-consent") !== "accepted") return empty
    return JSON.parse(sessionStorage.getItem(tripSourceKey) || "null") || empty
  } catch {
    return empty
  }
}
export function remember(source?: URLSearchParams, view?: string) {
  try {
    if (localStorage.getItem("viktour-cookie-consent") !== "accepted") return
    const saved = journey()
    const tag = ["utm_source", "utm_campaign", "utm_content", "reel"]
      .map((k) => label(source?.get(k) || ""))
      .filter(Boolean)
      .join("/")
    if (tag && saved.source !== tag) {
      saved.source = tag
      saved.views = []
    }
    if (view && saved.views.at(-1) !== view) saved.views = [...saved.views.slice(-7), view]
    sessionStorage.setItem(tripSourceKey, JSON.stringify(saved))
  } catch {
    /* Browsers can disable storage. */
  }
}
export function describeJourney(j?: Partial<Journey>) {
  const src = typeof j?.source === "string" ? label(j.source.slice(0, 240)) : ""
  const steps = Array.isArray(j?.views)
    ? j.views
        .filter((v) => typeof v === "string" && /^[a-z0-9-]{1,60}(\/\d{1,3}\/\d{1,6})?$/.test(v))
        .slice(-8)
    : []
  return [
    src && "Источник " + src,
    steps.length ? "Просмотры и расчёты (тур/гостей/USD) " + steps.join(" → ") : "",
  ]
    .filter(Boolean)
    .join(" · ")
}
export const victorChat = "https://wa.me/84383714638?text="
