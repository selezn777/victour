import { createHash } from "node:crypto"
import { after } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { isPossiblePhoneNumber } from "libphonenumber-js"
import { sendAdmin } from "@/lib/admin-bot"
import { getTourPageData } from "@/lib/site-data"
import { resortSurchargePerPersonUsd } from "@/lib/resorts"
import { describeJourney } from "@/lib/tour-source"

const recent = new Map<string, number[]>()
function limited(ip: string) {
  const now = Date.now()
  const times = (recent.get(ip) || []).filter((t) => now - t < 600000)
  if (times.length >= 8) return true
  if (recent.size > 4000) recent.clear()
  recent.set(ip, [...times, now])
  return false
}
export async function POST(req: Request) {
  const fail = (status: number) => Response.json({ ok: false }, { status })
  const origin = req.headers.get("origin")
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== req.headers.get("host"))) return fail(403)
  if (
    !req.headers.get("content-type")?.includes("application/json") ||
    Number(req.headers.get("content-length")) > 6000
  )
    return fail(400)
  const ip = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0] || "local"
  if (limited(ip)) return fail(429)
  const body = await req.json().catch(() => null)
  if (
    !body ||
    body.website ||
    body.consent !== true ||
    typeof body.phone !== "string" ||
    !/^(\+\d{8,15})$/.test(body.phone) ||
    !isPossiblePhoneNumber(body.phone) ||
    typeof body.slug !== "string" ||
    !/^[a-z0-9-]{1,60}$/.test(body.slug) ||
    !Number.isInteger(body.guests)
  )
    return fail(400)
  const { slug, guests, phone } = body
  const data = await getTourPageData(slug)
  const tier = data?.tour.pricingTiers.find((t) => t.guestCount === guests)
  if (!data || !tier) return fail(400)
  const resort = body.resort === "kamran" ? "kamran" : null
  const each = tier.priceAdultUsd + resortSurchargePerPersonUsd(resort, slug, guests)
  const total = each * guests
  if (body.total !== total) return fail(409)
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date())
  // One CRM row and one notification for retries of the same quote on this local day.
  const id = createHash("sha256")
    .update(JSON.stringify(["tour-enquiry", today, phone, slug, guests, total]))
    .digest("hex")
    .slice(0, 32)
  const ref = "VTQ-" + id.slice(0, 10)
  const note = [
    ref,
    "Сайт · расчёт " + slug,
    `${guests} × $${each} = $${total}`,
    resort && "Камрань",
    describeJourney(body.journey),
    "Уточнить дату и отель. Согласие на связь в WhatsApp.",
  ]
    .filter(Boolean)
    .join(" · ")
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  })
  const { error } = await db
    .from("crm_clients")
    .insert({
      id,
      contact: phone,
      channel: "whatsapp",
      status: "new",
      name: "Заявка с сайта",
      people: guests,
      tour: data.tour.title,
      price_usd: total,
      note,
      remind_on: today,
    })
  if (error && error.code !== "23505") {
    console.error("tour-enquiry", error.code)
    return fail(503)
  }
  if (!error)
    after(async () => {
      const delivered = await sendAdmin(
        [
          "Новая заявка на тур",
          data.tour.title,
          "WhatsApp " + phone,
          note,
          "https://victour.online/admin/clients?tab=leads",
        ].join("\n"),
        { disablePreview: true },
      )
      if (!delivered) console.error("tour-enquiry: Telegram unavailable", ref)
    })
  return Response.json({ ok: true })
}
