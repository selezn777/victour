import { randomBytes } from "node:crypto"
import { createClient } from "@supabase/supabase-js"
import { Y_SEATS, Y_TOURS, findYZone, yDateRu, yQuote, yRub, type YDraft } from "@/lib/yacht"

// Заявка на яхту Marmoris: сообщение Виктору одним блоком (строки «поле - значение», без эмодзи,
// чтобы переслать Олегу: имя латиницей, телефон, отель и номер, сколько гостей) + лид в CRM.

export const newYRef = () => `YT-${randomBytes(3).toString("hex").toUpperCase()}`

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
const dmy = (iso: string) => iso.split("-").reverse().join(".")

export function yTourLabel(d: YDraft): string {
  const t = Y_TOURS.find((x) => x.id === d.tour)!
  const s = Y_SEATS.find((x) => x.id === d.seat)!
  return `${t.title} (${t.time}), ${d.seat === "whole" ? "вся яхта Marmoris 68" : s.title.toLowerCase()}`
}

export function yGuests(d: YDraft): string {
  return [`${d.adults} взр.`, d.kids ? `${d.kids} дет. 4-11` : "", d.babies ? `${d.babies} дет. до 4` : ""].filter(Boolean).join(" + ")
}

export function yachtMessage(d: YDraft, ref: string): string {
  const q = yQuote(d)
  const zone = findYZone(d.zone)
  const digits = d.whatsapp.replace(/\D/g, "")
  return [
    `<b>Яхта Marmoris</b> · ${ref}`,
    "",
    `Дата - ${dmy(d.date)}`,
    `Выход - ${esc(yTourLabel(d))}`,
    `Гостей - ${yGuests(d)}`,
    `Имя - ${esc(d.name)} - ${esc(d.nameEn)}`,
    `Телефон - <a href="https://wa.me/${digits}">${esc(d.whatsapp)}</a> (WhatsApp)`,
    d.transfer
      ? `Трансфер - ${esc(d.hotel)}${d.room ? `, номер ${esc(d.room)}` : ""}${zone ? ` (${zone.label.toLowerCase()})` : ""}`
      : `Трансфер - не нужен${d.hotel ? ` (отель ${esc(d.hotel)})` : ""}`,
    ...(d.birthday ? ["<b>День рождения</b> - торт и фотоуголок (сказать Олегу)"] : []),
    "",
    `Места - $${q.seatsUsd}${d.transfer ? `, трансфер ${q.transferUsd === null ? "посчитать" : `$${q.transferUsd}`}` : ""}${q.totalUsd !== null ? `, итого $${q.totalUsd}` : ""}`,
    d.ruCard ? `Предоплата - ${yRub(q.prepayUsd)} ($${q.prepayUsd}) на рос. карту` : "<b>Нет рос. карты</b> - договориться о предоплате",
    q.cashUsd !== null ? `<b>Остаток - $${q.cashUsd} на месте</b>` : "<b>Остаток - посчитать с трансфером</b>",
    ...(d.comment ? ["", `Комментарий - ${esc(d.comment)}`] : []),
  ].join("\n")
}

export function yachtSummaryRu(d: YDraft, ref: string): string {
  const q = yQuote(d)
  return [
    `🛥 Заявка на яхту Marmoris · ${ref}`,
    "",
    `📅 ${yDateRu(d.date)}, ${yTourLabel(d)}`,
    `👤 ${d.name}, ${yGuests(d)}`,
    d.transfer ? `🚐 Забрать: ${d.hotel}${d.room ? `, номер ${d.room}` : ""}` : "🚐 Без трансфера",
    q.totalUsd !== null ? `🧾 Итого: $${q.totalUsd}` : `🧾 Места $${q.seatsUsd}, трансфер посчитаем`,
    d.ruCard ? `💳 Предоплата ${yRub(q.prepayUsd)} ($${q.prepayUsd})` : "💳 Предоплату согласуем",
  ].join("\n")
}

export async function saveYachtLead(d: YDraft, ref: string): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const sk = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !sk) return false
  const q = yQuote(d)
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date())
  const db = createClient(url, sk, { auth: { persistSession: false } })
  const { error } = await db.from("crm_clients").insert({
    name: d.name,
    channel: "whatsapp",
    contact: d.whatsapp,
    status: "new",
    date_from: d.date,
    date_to: d.date,
    people: d.adults + d.kids + d.babies,
    tour: `Яхта Marmoris: ${yTourLabel(d)}`,
    price_usd: q.totalUsd ?? q.seatsUsd,
    note: [
      `Заявка с сайта ${ref}`,
      `гости: ${yGuests(d)}`,
      `латиницей: ${d.nameEn}`,
      d.transfer ? `трансфер: ${d.hotel}${d.room ? `, номер ${d.room}` : ""} (${findYZone(d.zone)?.label ?? "?"})` : "без трансфера",
      d.birthday ? "день рождения: торт и фотоуголок" : "",
      d.ruCard ? `предоплата ${yRub(q.prepayUsd)} ($${q.prepayUsd})` : "нет рос. карты, предоплату согласовать",
      d.comment && `комментарий: ${d.comment}`,
    ]
      .filter(Boolean)
      .join("; "),
    remind_on: today,
  })
  if (error) console.error("yacht: crm insert failed:", error.message)
  return !error
}
