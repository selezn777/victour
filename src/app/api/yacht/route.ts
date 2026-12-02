import { sendAdminHtml } from "@/lib/admin-bot-files"
import { validateYBooking } from "@/lib/yacht"
import { newYRef, saveYachtLead, yachtMessage, yachtSummaryRu } from "@/lib/yacht-server"

// Заявка на яхту Marmoris (мастер на /yacht): Виктору в админ-бот + лид в CRM.
// Если Telegram упал, заявка всё равно в CRM, турист видит «принято».

const RATE_LIMIT = 5
const RATE_WINDOW_MS = 10 * 60 * 1000
const recentByIp = new Map<string, number[]>()

function isRateLimited(ip: string): boolean {
  const now = Date.now()
  const recent = (recentByIp.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS)
  if (recent.length >= RATE_LIMIT) return true
  recent.push(now)
  recentByIp.set(ip, recent)
  if (recentByIp.size > 1000) recentByIp.clear()
  return false
}

export async function POST(request: Request) {
  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return Response.json({ ok: false, error: "invalid json" }, { status: 400 })
  }
  if (typeof body.website === "string" && body.website.trim()) return Response.json({ ok: true, ref: "YT-OK", delivered: true, summary: "" })

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown"
  if (isRateLimited(ip)) return Response.json({ ok: false, error: "rate_limited" }, { status: 429 })

  // «вчера» по Вьетнаму тоже пускаем: у туриста в РФ дата может отставать
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(Date.now() - 86400_000))
  const result = validateYBooking(body, today)
  if (!result.ok) return Response.json({ ok: false, error: "validation", errors: result.errors, step: result.step }, { status: 400 })
  const d = result.data

  const ref = newYRef()
  const [sent, saved] = await Promise.all([sendAdminHtml(yachtMessage(d, ref)), saveYachtLead(d, ref)])
  if (!sent && !saved) {
    console.error("yacht: booking not delivered:", ref, JSON.stringify(d))
    return Response.json({ ok: false, error: "failed" }, { status: 502 })
  }
  return Response.json({ ok: true, ref, delivered: !!sent, summary: yachtSummaryRu(d, ref) })
}
