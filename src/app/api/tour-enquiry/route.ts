import { createHash } from "node:crypto"
import { after } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { isPossiblePhoneNumber } from "libphonenumber-js"
import { sendAdmin } from "@/lib/admin-bot"
import { getTourPageData } from "@/lib/site-data"
import { resortSurchargePerPersonUsd } from "@/lib/resorts"
import { describeJourney } from "@/lib/tour-source"
import { catalog, localToday, quote, readChoice, southSlug } from "@/lib/south"
import { DESTINATIONS } from "@/app/park/park-config"
import { closed, type DayPlan } from "@/lib/vt-focus"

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
  const today = localToday()
  const choice = body.south === undefined ? null : readChoice(body.south, today)
  if (
    body.south !== undefined &&
    (!choice ||
      choice.adults + choice.kids.length !== guests ||
      slug !== (choice.seat === "balcony" ? southSlug.hilton : southSlug.bavaria))
  )
    return fail(400)
  const data = await getTourPageData(slug)
  const tier = data?.tour.pricingTiers.find((t) => t.guestCount === guests)
  if (!data || (!tier && !choice)) return fail(400)
  const custom =
    choice &&
    quote(
      choice,
      catalog(
        data.tour.pricingTiers,
        data.tour.pricingTiers,
        data.settings.usdVndRate,
        DESTINATIONS.pq_honthom.extras,
      ),
    )
  if (custom && custom.fingerprint !== body.pricing) return fail(409)
  const resort = body.resort === "kamran" ? "kamran" : null
  const each = (tier?.priceAdultUsd ?? 0) + resortSurchargePerPersonUsd(resort, slug, guests)
  const total = each * guests
  if (!custom && body.total !== total) return fail(409)
  // One CRM row and one notification for retries of the same quote on this local day.
  const id = createHash("sha256")
    .update(
      JSON.stringify(
        custom ? ["south", today, phone, choice] : ["tour-enquiry", today, phone, slug, guests, total],
      ),
    )
    .digest("hex")
    .slice(0, 32)
  const ref = "VTQ-" + id.slice(0, 10)
  const title = custom ? "Юг · " + custom.variant : data.tour.title
  const note = (
    custom
      ? [
          ref,
          "Конструктор юга",
          custom.details,
          custom.calculation,
          describeJourney(body.journey),
          "Запрос, бронь не оформлена. Согласие на связь в WhatsApp.",
        ]
      : [
          ref,
          "Сайт · расчёт " + slug,
          `${guests} × $${each} = $${total}`,
          resort && "Камрань",
          describeJourney(body.journey),
          "Уточнить дату и отель. Согласие на связь в WhatsApp.",
        ]
  )
    .filter(Boolean)
    .join(" · ")
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  })
  const { error } = await db.from("crm_clients").insert({
    id,
    contact: phone,
    channel: "whatsapp",
    status: "new",
    name: "Заявка с сайта",
    people: guests,
    tour: title,
    ...(custom ? (custom.total === null ? {} : { price_usd: custom.total }) : { price_usd: total }),
    note,
    remind_on: today,
  })
  if (error && error.code !== "23505") {
    console.error("tour-enquiry", error.code)
    return fail(503)
  }
  if (!error)
    after(async () => {
      let planning = ""
      if (custom) {
        planning = "Уточнить дату, гида, стол и расписание до подтверждения."
        if (choice?.date) {
          const host = data.guides.find((g) => g.instagram?.includes("viktor_vietnam") || g.name === "Виктор")
          const plan = await db
            .from("vt_plan")
            .select("data")
            .eq("data->>date", choice.date)
            .limit(80)
            .then(
              (result) => result,
              () => null,
            )
          const conflict =
            host?.bookedDates.includes(choice.date) ||
            plan?.data?.some(({ data: p }) => p && !closed(p as DayPlan) && p.group === "Туры" && !p.watch)
          planning = conflict
            ? "В плане есть пересечение. Проверить второго гида и машину, Виктора не обещать."
            : "Сверить личный календарь Виктора, дорогу и гида до подтверждения."
          if (!plan || plan.error) planning += " План туров не загрузился."
        }
        if (custom.s.pass !== "none" && custom.s.guide) planning += " Включить проход гида в закупку один раз."
      }
      const delivered = await sendAdmin(
        [
          "Новая заявка на тур",
          title,
          "WhatsApp " + phone,
          note,
          ...(planning ? [planning] : []),
          "https://victour.online/admin/clients?tab=leads",
        ].join("\n"),
        { disablePreview: true },
      )
      if (!delivered) console.error("tour-enquiry: Telegram unavailable", ref)
    })
  return Response.json({ ok: true })
}
