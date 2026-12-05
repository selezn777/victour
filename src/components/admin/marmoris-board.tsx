"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"
import { ClientCard, type CrmClient } from "@/components/admin/clients-board"

// Яхты Marmoris отдельным разделом CRM (Виктор 05.12: «всех по Marmoris отдельно:
// кто забронирован и оплачен полностью, кто по предоплатам, все карточки в одном
// месте, номера, напоминалки, чтобы никого случайно не пропустили»).
//
// Данные брони - одна строка в заметке (без миграции базы), парсер ClientCard
// оставляет её в теле заметки, поэтому правки карточки её не теряют:
// «Marmoris: дата=2026-12-31; яхта=Sunset Sky x2; оплата=нет|часть|полностью; оплачено=125; сумма=250; отель=...; выезд=13:40; квитанция=000340»

type Pay = "нет" | "часть" | "полностью"
type Partner = "не отправлено" | "отправлено" | "подтвердил"
export type MarmorisInfo = {
  partner: Partner
  owe: number
  settled: boolean
  nameEn: string
  phone: string
  date: string | null
  boat: string
  pay: Pay
  paid: number
  total: number
  hotel: string
  pickup: string
  receipt: string
}

const LINE = /^Marmoris: (.*)$/m

export function parseMarmoris(c: Pick<CrmClient, "note" | "date_from" | "price_usd">): MarmorisInfo {
  const kv: Record<string, string> = {}
  const m = (c.note ?? "").match(LINE)
  for (const part of (m?.[1] ?? "").split(";")) {
    const i = part.indexOf("=")
    if (i > 0) kv[part.slice(0, i).trim()] = part.slice(i + 1).trim()
  }
  const partner = (["не отправлено", "отправлено", "подтвердил"] as Partner[]).includes(kv["партнёр"] as Partner) ? (kv["партнёр"] as Partner) : "не отправлено"
  const pay = (["нет", "часть", "полностью"] as Pay[]).includes(kv["оплата"] as Pay) ? (kv["оплата"] as Pay) : "нет"
  const total = Number(kv["сумма"]) || Number(c.price_usd) || 0
  return {
    partner,
    owe: Number(kv["олегу"]) || 0,
    settled: kv["олегу_оплачено"] === "да",
    nameEn: kv["имя"] ?? "",
    phone: kv["тел"] ?? "",
    date: /^\d{4}-\d{2}-\d{2}$/.test(kv["дата"] ?? "") ? kv["дата"] : null,
    boat: kv["яхта"] ?? "",
    pay,
    paid: pay === "полностью" ? Number(kv["оплачено"]) || total : Number(kv["оплачено"]) || 0,
    total,
    hotel: kv["отель"] ?? "",
    pickup: kv["выезд"] ?? "",
    receipt: kv["квитанция"] ?? "",
  }
}

function writeMarmoris(note: string | null, info: MarmorisInfo): string {
  const line =
    "Marmoris: " +
    [
      info.date && `дата=${info.date}`,
      info.boat && `яхта=${info.boat}`,
      `оплата=${info.pay}`,
      info.paid && `оплачено=${info.paid}`,
      info.total && `сумма=${info.total}`,
      info.hotel && `отель=${info.hotel}`,
      info.pickup && `выезд=${info.pickup}`,
      info.receipt && `квитанция=${info.receipt}`,
      info.nameEn && `имя=${info.nameEn}`,
      info.phone && `тел=${info.phone}`,
      `партнёр=${info.partner}`,
      info.owe && `олегу=${info.owe}`,
      info.settled && "олегу_оплачено=да",
    ]
      .filter(Boolean)
      .join("; ")
  const src = note ?? ""
  return LINE.test(src) ? src.replace(LINE, line) : [line, src].filter(Boolean).join("\n")
}

export const isMarmoris = (c: CrmClient) => /marmoris|яхт/i.test(`${c.tour ?? ""}\n${(c.note ?? "").match(LINE)?.[0] ?? ""}`)

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date())
const plusDays = (iso: string, d: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + d * 86400_000).toISOString().slice(0, 10)
const fmt = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("ru-RU", { day: "numeric", month: "short", weekday: "short" })
const due = (c: CrmClient) => c.status !== "lost" && !!c.remind_on && c.remind_on <= today()
/** Оплачено клиентом, а партнёр ещё не подтвердил - главный риск «пропустить» */
const partnerGap = (m: MarmorisInfo) => m.pay !== "нет" && m.partner !== "подтвердил"

// Цены сайта Marmoris за взрослого (розница для квитанции, 05.12)
const SITE = { sunset: { sky: 2_750_000, ocean: 2_250_000 }, morning: { sky: 2_450_000, ocean: 1_950_000 } }
const vnd = (n: number) => `${n.toLocaleString("ru-RU")} ₫`

/** Данные для Олега в его формате (Виктор 05.12: дата, утро/вечер, верх/низ, тел, имя англ, отель, номер, сколько, розница) */
function oegText(c: CrmClient, m: MarmorisInfo): string {
  const b = m.boat.toLowerCase()
  const morning = /утро|tropical|morning/.test(b)
  const whole = /68/.test(b) && /целик|whole|аренд/.test(b)
  const deck = whole ? "Яхта 68 целиком" : /ocean|низ/.test(b) ? "Нижняя (Ocean)" : "Верхняя (Sky Lounge)"
  const unit = whole ? 0 : SITE[morning ? "morning" : "sunset"][/ocean|низ/.test(b) ? "ocean" : "sky"]
  const pax = c.people ?? 0
  const d = m.date ? new Date(`${m.date}T00:00:00`).toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" }) : "?"
  return [
    `- дата: ${d}`,
    `- ${morning ? "утро (08:30-13:30)" : "вечер (15:00-20:30)"}`,
    `- ${deck}`,
    `- номер тел: ${m.phone || "?"}`,
    `- имя на английском: ${m.nameEn || "?"}`,
    `- отель и номер комнаты: ${m.hotel || "?"}`,
    `- сколько человек: ${pax || "?"}`,
    `- розничная цена: ${unit && pax ? `${pax} x ${vnd(unit)} = ${vnd(unit * pax)}` : whole ? "яхта целиком по прайсу" : "?"}`,
  ].join("\n")
}

type Row = { c: CrmClient; m: MarmorisInfo; day: string | null }
type Group = { key: string; title: string; hint: string; rows: Row[]; tone: string; open: boolean }

export function MarmorisBoard({ clients, tourTitles }: { clients: CrmClient[]; tourTitles: string[] }) {
  const groups = useMemo<Group[]>(() => {
    const t = today()
    const rows: Row[] = clients.filter(isMarmoris).map((c) => {
      const m = parseMarmoris(c)
      return { c, m, day: m.date ?? (m.pay !== "нет" || c.status === "booked" ? c.date_from : null) }
    })
    const byDay = (a: Row, b: Row) => (a.day ?? "9999").localeCompare(b.day ?? "9999")
    const byDue = (a: Row, b: Row) => Number(due(b.c)) - Number(due(a.c)) || (a.c.remind_on ?? "9999").localeCompare(b.c.remind_on ?? "9999")
    const past = (r: Row) => !!r.day && r.day < t
    const lost = (r: Row) => r.c.status === "lost"
    const take = new Set<Row>()
    const pick = (f: (r: Row) => boolean) => rows.filter((r) => !take.has(r) && f(r)).map((r) => (take.add(r), r))
    const done = pick((r) => lost(r) || (past(r) && r.m.pay === "полностью"))
    const full = pick((r) => r.m.pay === "полностью").sort(byDay)
    const part = pick((r) => r.m.pay === "часть").sort(byDay)
    const dated = pick((r) => !!(r.m.date ?? r.c.date_from)).sort((a, b) => byDue(a, b) || (a.m.date ?? a.c.date_from ?? "").localeCompare(b.m.date ?? b.c.date_from ?? ""))
    const rest = pick(() => true).sort(byDue)
    return [
      { key: "full", title: "✅ Оплачено полностью", hint: "накануне прислать время выезда", rows: full, tone: "text-emerald-400", open: true },
      { key: "part", title: "⚠️ Частичная предоплата", hint: "остаток за день до выхода", rows: part, tone: "text-amber-300", open: true },
      { key: "dated", title: "🔥 Знаем даты, ждём решение и оплату", hint: "проверить места в расписании перед бронью", rows: dated, tone: "text-sky-300", open: true },
      { key: "rest", title: "💬 Интерес без даты", hint: "спросить дату и состав", rows: rest, tone: "text-muted-foreground", open: false },
      { key: "done", title: "🗂 Прошли и отказы", hint: "", rows: done, tone: "text-muted-foreground", open: false },
    ]
  }, [clients])

  const all = groups.flatMap((g) => g.rows)
  const dueCount = all.filter((r) => due(r.c)).length
  const gaps = all.filter((r) => partnerGap(r.m) && r.c.status !== "lost")
  const oweOpen = all.filter((r) => r.m.owe && !r.m.settled).reduce((s, r) => s + r.m.owe, 0)
  const sum = (g: string, f: (r: Row) => number) => (groups.find((x) => x.key === g)?.rows ?? []).reduce((s, r) => s + f(r), 0)
  const soon = [...groups[0].rows, ...groups[1].rows].filter((r) => r.day && r.day >= today() && r.day <= plusDays(today(), 7))

  return (
    <div className="mt-5 space-y-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-md border border-border bg-card px-4 py-3 text-sm">
        <span className="font-semibold text-amber-300">
          🔔 Пора написать: <b className="text-base">{dueCount}</b>
        </span>
        <span className="text-muted-foreground">
          Оплачено полностью: <b className="text-emerald-400">{groups[0].rows.length}</b> · ${Math.round(sum("full", (r) => r.m.total))}
        </span>
        <span className="text-muted-foreground">
          Предоплата: <b className="text-amber-300">{groups[1].rows.length}</b> · внесли ${Math.round(sum("part", (r) => r.m.paid))}, остаток $
          {Math.round(sum("part", (r) => r.m.total - r.m.paid))}
        </span>
        <span className="text-muted-foreground">
          Ждём оплату: <b className="text-foreground">{groups[2].rows.length}</b> · ${Math.round(sum("dated", (r) => r.m.total))}
        </span>
        <span className={gaps.length ? "font-semibold text-red-400" : "text-muted-foreground"}>
          Не подтверждено Олегом: <b>{gaps.length}</b>
        </span>
        <span className="text-muted-foreground">
          Должны Олегу: <b className="text-foreground">{vnd(oweOpen)}</b>
        </span>
        <a
          href="https://chat.marmorisyacht.com/lich/?nn=ru"
          target="_blank"
          rel="noreferrer"
          className="ml-auto font-semibold text-primary underline-offset-2 hover:underline"
        >
          Свободные места ↗
        </a>
      </div>

      {soon.length > 0 && (
        <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm">
          <b>Ближайшие 7 дней:</b>{" "}
          {soon.map((r, i) => (
            <span key={r.c.id}>
              {i > 0 && " · "}
              {fmt(r.day!)} {r.c.name}
              {r.m.pickup && `, выезд ${r.m.pickup}`}
            </span>
          ))}
        </div>
      )}

      {groups.map((g) => (
        <details key={g.key} open={g.open && g.rows.length > 0} className="group rounded-md border border-border">
          <summary className="flex cursor-pointer flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3">
            <span className={cn("text-base font-semibold", g.tone)}>
              {g.title} ({g.rows.length})
            </span>
            {g.hint && <span className="text-xs text-muted-foreground">{g.hint}</span>}
          </summary>
          {g.rows.length === 0 ? (
            <p className="px-4 pb-4 text-sm text-muted-foreground">Пока никого</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 px-3 pb-3 md:grid-cols-2 xl:grid-cols-3">
              {g.rows.map((r) => (
                <div key={r.c.id} className="flex flex-col gap-0">
                  <BookingStrip row={r} />
                  <ClientCard c={r.c} tourTitles={tourTitles} />
                </div>
              ))}
            </div>
          )}
        </details>
      ))}
    </div>
  )
}

const PARTNER_PILL: Record<Partner, string> = {
  "не отправлено": "bg-red-500 text-white",
  отправлено: "bg-violet-500 text-white",
  подтвердил: "bg-emerald-600 text-white",
}

const PAY_PILL: Record<Pay, string> = {
  нет: "bg-zinc-700 text-zinc-100",
  часть: "bg-amber-400 text-amber-950",
  полностью: "bg-emerald-500 text-white",
}

/** Полоса брони над карточкой: дата яхты, оплата, отель, выезд - правятся на месте */
function BookingStrip({ row }: { row: Row }) {
  const { c, m } = row
  const router = useRouter()
  const [pending, start] = useTransition()
  const save = (next: Partial<MarmorisInfo>) =>
    start(async () => {
      const info = { ...m, ...next }
      const fields: Partial<CrmClient> = { note: writeMarmoris(c.note, info) }
      // Оплатили - напоминание накануне выхода (прислать время выезда / добрать остаток)
      if (next.pay && next.pay !== "нет" && info.date) fields.remind_on = plusDays(info.date, -1)
      if (next.pay === "полностью" && c.status !== "booked") fields.status = "booked"
      await createClient().from("crm_clients").update({ ...fields, updated_at: new Date().toISOString() }).eq("id", c.id)
      router.refresh()
    })
  const [copied, setCopied] = useState(false)
  const copyOleg = async () => {
    try {
      await navigator.clipboard.writeText(oegText(c, m))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
      if (m.partner === "не отправлено") save({ partner: "отправлено" })
    } catch {}
  }
  const askOwe = () => {
    const v = window.prompt("Сколько отдаём Олегу, ₫ (например 7650000)", String(m.owe || ""))
    if (v === null) return
    const settled = window.confirm("Уже отдали Олегу? OK - да, Отмена - ещё нет")
    save({ owe: Number(v.replace(/\D/g, "")) || 0, settled })
  }
  const ask = (label: string, key: "boat" | "hotel" | "pickup" | "receipt" | "nameEn" | "phone") => {
    const v = window.prompt(label, m[key])
    if (v !== null) save({ [key]: v.replace(/[;\n]/g, ",").trim() })
  }
  const askMoney = () => {
    const total = window.prompt("Сумма брони, $", String(m.total || ""))
    if (total === null) return
    const paid = m.pay === "часть" ? window.prompt("Уже внесли, $", String(m.paid || "")) : null
    save({ total: Number(total) || 0, ...(paid !== null ? { paid: Number(paid) || 0 } : {}) })
  }
  const left = m.total - m.paid

  return (
    <div className={cn("-mb-1 rounded-t-md border border-b-0 border-border bg-muted/40 px-4 pt-3 pb-4 text-sm", pending && "opacity-60")}>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1 font-semibold">
          🛥
          <input
            type="date"
            value={m.date ?? ""}
            onChange={(e) => save({ date: e.target.value || null })}
            aria-label="Дата яхты"
            className="h-8 rounded-md border border-input bg-transparent px-2 text-sm"
          />
        </label>
        <select
          value={m.pay}
          onChange={(e) => save({ pay: e.target.value as Pay })}
          aria-label="Оплата"
          className={cn("h-8 cursor-pointer rounded-md border-0 px-2.5 text-xs font-bold outline-none", PAY_PILL[m.pay])}
        >
          <option value="нет" className="bg-card text-foreground">Не оплачено</option>
          <option value="часть" className="bg-card text-foreground">Предоплата</option>
          <option value="полностью" className="bg-card text-foreground">Оплачено 100%</option>
        </select>
        <select
          value={m.partner}
          onChange={(e) => save({ partner: e.target.value as Partner })}
          aria-label="Олег"
          className={cn("h-8 cursor-pointer rounded-md border-0 px-2.5 text-xs font-bold outline-none", PARTNER_PILL[m.partner])}
        >
          <option value="не отправлено" className="bg-card text-foreground">Олегу не отправлено</option>
          <option value="отправлено" className="bg-card text-foreground">Олегу отправлено</option>
          <option value="подтвердил" className="bg-card text-foreground">Олег подтвердил</option>
        </select>
        {due(c) && <span className="rounded-md bg-amber-400/20 px-2 py-1 text-xs font-bold text-amber-300">🔔 написать</span>}
        {partnerGap(m) && <span className="rounded-md bg-red-500/20 px-2 py-1 text-xs font-bold text-red-300">оплачено, Олег не подтвердил</span>}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        <button type="button" onClick={() => ask("Яхта и места (Sunset Sky x2, 68 целиком...)", "boat")} className="text-left hover:text-primary">
          {m.boat || <span className="text-muted-foreground">+ яхта/места</span>}
        </button>
        <button type="button" onClick={askMoney} className="text-left hover:text-primary">
          {m.total ? (
            <>
              💵 ${m.total}
              {m.pay === "часть" && (
                <span className="text-amber-300">
                  {" "}
                  (внесли ${m.paid}, остаток ${left})
                </span>
              )}
            </>
          ) : (
            <span className="text-muted-foreground">+ сумма</span>
          )}
        </button>
        <button type="button" onClick={() => ask("Отель и номер", "hotel")} className="text-left hover:text-primary">
          {m.hotel ? `🏨 ${m.hotel}` : <span className="text-muted-foreground">+ отель</span>}
        </button>
        <button type="button" onClick={() => ask("Время выезда (pick up)", "pickup")} className="text-left hover:text-primary">
          {m.pickup ? `🚐 ${m.pickup}` : <span className="text-muted-foreground">+ выезд</span>}
        </button>
        <button type="button" onClick={() => ask("Имя на английском (как в паспорте)", "nameEn")} className="text-left hover:text-primary">
          {m.nameEn ? `🪪 ${m.nameEn}` : <span className="text-muted-foreground">+ имя англ.</span>}
        </button>
        <button type="button" onClick={() => ask("Телефон / WhatsApp", "phone")} className="text-left hover:text-primary">
          {m.phone ? `📞 ${m.phone}` : <span className="text-muted-foreground">+ телефон</span>}
        </button>
        <button type="button" onClick={askOwe} className="text-left hover:text-primary">
          {m.owe ? (
            <span className={m.settled ? "text-emerald-400" : "text-amber-300"}>
              🤝 Олегу {vnd(m.owe)} {m.settled ? "✓ отдали" : "· не отдали"}
            </span>
          ) : (
            <span className="text-muted-foreground">+ сколько Олегу</span>
          )}
        </button>
        <button type="button" onClick={copyOleg} className="text-left font-semibold text-primary">
          {copied ? "Скопировано ✓" : "📋 Для Олега"}
        </button>
        <button type="button" onClick={() => ask("Номер квитанции Marmoris", "receipt")} className="text-left hover:text-primary">
          {m.receipt ? `🧾 №${m.receipt}` : <span className="text-muted-foreground">+ квитанция</span>}
        </button>
      </div>
    </div>
  )
}
