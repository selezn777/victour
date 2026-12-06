"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"
import { buildNote, parseNote } from "@/lib/crm-note"
import { ClientCard, type CrmClient } from "@/components/admin/clients-board"
import { isMarmoris, parseMarmoris } from "@/components/admin/marmoris-board"

// Подготовка туров (Виктор 06.12): «система учёта подготовленности туров - найден ли гид,
// найдена ли машина, сколько получено, сколько нужно дополучить, какие нюансы,
// забронированы ли рестораны, катера, какие контакты, кто и с кем по фаст-трекам,
// передали ли документы, все ли документы, чек».
//
// Данные - одна скрытая строка заметки «Подготовка: {json}» (без миграции базы),
// parseNote/buildNote её сохраняют при любых правках карточки.

type Day = { d: string; what: string; time: string; guide: string; car: string; book: string; bookOk: boolean }
type Ft = "не нужен" | "нужен" | "документы получены" | "передано агенту" | "подтверждено"
const FT: Ft[] = ["не нужен", "нужен", "документы получены", "передано агенту", "подтверждено"]
type Prep = { days: Day[]; total: number; paid: number; ft: Ft; ftWho: string; receipt: boolean; contacts: string; nuances: string }

const emptyDay = (d = ""): Day => ({ d, what: "", time: "", guide: "", car: "", book: "", bookOk: false })

function parsePrep(c: CrmClient): Prep & { has: boolean } {
  const raw = parseNote(c.note).prep
  let j: Partial<Prep> = {}
  try {
    j = raw ? JSON.parse(raw) : {}
  } catch {}
  const fastTrack = /фаст/i.test(c.tour ?? "")
  return {
    has: !!raw,
    days: Array.isArray(j.days) ? j.days.map((x) => ({ ...emptyDay(), ...x })) : [],
    total: Number(j.total ?? c.price_usd) || 0,
    paid: Number(j.paid) || 0,
    ft: FT.includes(j.ft as Ft) ? (j.ft as Ft) : fastTrack ? "нужен" : "не нужен",
    ftWho: j.ftWho ?? "",
    receipt: !!j.receipt,
    contacts: j.contacts ?? "",
    nuances: j.nuances ?? "",
  }
}

function writePrep(note: string | null, p: Prep): string | null {
  const n = parseNote(note)
  const clean = (s: string) => s.replace(/\n+/g, " ").trim()
  const data: Prep = {
    ...p,
    days: p.days.map((x) => ({ ...x, what: clean(x.what), guide: clean(x.guide), car: clean(x.car), book: clean(x.book) })),
    // переносы строк в JSON экранируются, строка заметки остаётся одной
  }
  return buildNote({ ...n, prep: JSON.stringify(data) })
}

type Check = { ok: boolean; label: string }
function checks(c: CrmClient, p: Prep): Check[] {
  const out: Check[] = [{ ok: p.days.length > 0, label: "программа по дням" }]
  for (const d of p.days) {
    const day = d.d ? fmt(d.d) : "день ?"
    out.push({ ok: !!d.guide.trim(), label: `гид ${day}` })
    out.push({ ok: !!d.car.trim(), label: `машина ${day}` })
    if (d.book.trim()) out.push({ ok: d.bookOk, label: `бронь ${day}: ${d.book}` })
  }
  out.push({ ok: p.total > 0 && p.paid >= p.total, label: p.total ? `доплата $${Math.max(0, p.total - p.paid)}` : "сумма" })
  if (p.ft !== "не нужен") out.push({ ok: p.ft === "подтверждено", label: `фаст-трек: ${p.ft}` })
  if (isMarmoris(c)) out.push({ ok: parseMarmoris(c).partner === "подтвердил", label: "яхта: Олег подтвердил" })
  out.push({ ok: p.receipt, label: "чек клиенту" })
  return out
}

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date())
const plusDays = (iso: string, d: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + d * 86400_000).toISOString().slice(0, 10)
const fmt = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })

type Row = { c: CrmClient; p: Prep; first: string | null; last: string | null; list: Check[] }

export function PrepBoard({ clients, tourTitles }: { clients: CrmClient[]; tourTitles: string[] }) {
  const rows = useMemo<Row[]>(
    () =>
      clients
        .filter((c) => c.status !== "lost")
        .map((c) => ({ c, pp: parsePrep(c) }))
        .filter(({ c, pp }) => c.status === "booked" || pp.has || (isMarmoris(c) && parseMarmoris(c).pay !== "нет"))
        .map(({ c, pp }) => {
          const dates = [...pp.days.map((d) => d.d), c.date_from, c.date_to].filter((x): x is string => !!x).sort()
          return { c, p: pp, first: dates[0] ?? null, last: dates.at(-1) ?? null, list: checks(c, pp) }
        })
        .sort((a, b) => (a.first ?? "9999").localeCompare(b.first ?? "9999")),
    [clients],
  )
  const t = today()
  const past = rows.filter((r) => r.last && r.last < t)
  const live = rows.filter((r) => !past.includes(r))
  const soon = live.filter((r) => !r.first || r.first <= plusDays(t, 7))
  const later = live.filter((r) => !soon.includes(r))

  const days = live.flatMap((r) => r.p.days)
  const noGuide = days.filter((d) => !d.guide.trim()).length
  const noCar = days.filter((d) => !d.car.trim()).length
  const noBook = days.filter((d) => d.book.trim() && !d.bookOk).length
  const ft = live.filter((r) => r.p.ft !== "не нужен" && r.p.ft !== "подтверждено").length
  const noReceipt = live.filter((r) => !r.p.receipt).length
  const left = live.reduce((s, r) => s + Math.max(0, r.p.total - r.p.paid), 0)
  const ready = live.filter((r) => r.list.every((x) => x.ok)).length
  const bad = (n: number) => (n ? "font-semibold text-red-400" : "text-muted-foreground")

  return (
    <div className="mt-5 space-y-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-md border border-border bg-card px-4 py-3 text-sm">
        <span className="text-muted-foreground">
          Броней: <b className="text-foreground">{live.length}</b> · готовы полностью <b className="text-emerald-400">{ready}</b>
        </span>
        <span className={bad(noGuide)}>Нет гида: {noGuide}</span>
        <span className={bad(noCar)}>Нет машины: {noCar}</span>
        <span className={bad(noBook)}>Брони не подтверждены: {noBook}</span>
        <span className={bad(ft)}>Фаст-трек не готов: {ft}</span>
        <span className={bad(noReceipt)}>Без чека: {noReceipt}</span>
        <span className={left ? "font-semibold text-amber-300" : "text-muted-foreground"}>Дополучить: ${Math.round(left)}</span>
      </div>

      {[
        { key: "soon", title: "🔥 Ближайшие 7 дней и без даты", rows: soon, open: true },
        { key: "later", title: "📅 Позже", rows: later, open: true },
        { key: "past", title: "🗂 Прошли", rows: past, open: false },
      ].map((g) => (
        <details key={g.key} open={g.open && g.rows.length > 0} className="rounded-md border border-border">
          <summary className="cursor-pointer px-4 py-3 text-base font-semibold">
            {g.title} ({g.rows.length})
          </summary>
          {g.rows.length === 0 ? (
            <p className="px-4 pb-4 text-sm text-muted-foreground">Пока никого</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 px-3 pb-3 xl:grid-cols-2">
              {g.rows.map((r) => (
                <PrepCard key={r.c.id} row={r} tourTitles={tourTitles} />
              ))}
            </div>
          )}
        </details>
      ))}
      <p className="text-xs text-muted-foreground">
        Сюда попадают клиенты со стадией «Забронировал» и оплаченные яхты. Поля сохраняются, когда выходишь из поля.
      </p>
    </div>
  )
}

const input = "h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-2 text-sm"

function PrepCard({ row, tourTitles }: { row: Row; tourTitles: string[] }) {
  const { c } = row
  const router = useRouter()
  const [pending, start] = useTransition()
  const [p, setP] = useState<Prep>(row.p)
  const list = checks(c, p)
  const done = list.filter((x) => x.ok).length
  const pct = Math.round((done / list.length) * 100)
  const m = isMarmoris(c) ? parseMarmoris(c) : null

  const save = (next: Prep = p) =>
    start(async () => {
      await createClient()
        .from("crm_clients")
        .update({ note: writePrep(c.note, next), updated_at: new Date().toISOString() })
        .eq("id", c.id)
      router.refresh()
    })
  const set = (patch: Partial<Prep>, commit = false) => {
    const next = { ...p, ...patch }
    setP(next)
    if (commit) save(next)
  }
  const setDay = (i: number, patch: Partial<Day>, commit = false) =>
    set({ days: p.days.map((d, j) => (j === i ? { ...d, ...patch } : d)) }, commit)
  const blur = () => save()

  const dates = row.first ? `${fmt(row.first)}${row.last && row.last !== row.first ? ` - ${fmt(row.last)}` : ""}` : "даты ?"

  return (
    <div className={cn("rounded-md border border-border bg-card p-4 text-sm", pending && "opacity-70")}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[17px] leading-tight font-semibold">{c.name}</div>
          <div className="text-muted-foreground">
            📅 {dates}
            {c.people ? ` · 👥 ${c.people}` : ""}
            {c.tour ? ` · ${c.tour}` : ""}
          </div>
        </div>
        <span className={cn("rounded-md px-2 py-1 text-xs font-bold", pct === 100 ? "bg-emerald-600 text-white" : pct >= 60 ? "bg-amber-400 text-amber-950" : "bg-red-500 text-white")}>
          готово {pct}%
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded bg-muted">
        <div className={cn("h-full", pct === 100 ? "bg-emerald-500" : "bg-amber-400")} style={{ width: `${pct}%` }} />
      </div>
      {list.some((x) => !x.ok) && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {list
            .filter((x) => !x.ok)
            .map((x) => (
              <span key={x.label} className="rounded bg-red-500/15 px-1.5 py-0.5 text-xs text-red-300">
                ✗ {x.label}
              </span>
            ))}
        </div>
      )}

      {/* Программа по дням */}
      <div className="mt-3 space-y-2">
        {p.days.map((d, i) => (
          <div key={i} className="rounded-md border border-border p-2">
            <div className="grid grid-cols-[1fr_5.5rem_auto] gap-2">
              <input type="date" value={d.d} onChange={(e) => setDay(i, { d: e.target.value }, true)} className={input} aria-label="Дата" />
              <input value={d.time} onChange={(e) => setDay(i, { time: e.target.value })} onBlur={blur} placeholder="выезд" className={input} />
              <button
                type="button"
                onClick={() => window.confirm("Удалить день?") && set({ days: p.days.filter((_, j) => j !== i) }, true)}
                className="px-2 text-muted-foreground hover:text-destructive"
                aria-label="Удалить день"
              >
                ✕
              </button>
            </div>
            <input value={d.what} onChange={(e) => setDay(i, { what: e.target.value })} onBlur={blur} placeholder="Что в этот день (тур, маршрут)" className={cn(input, "mt-2")} />
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                value={d.guide}
                onChange={(e) => setDay(i, { guide: e.target.value })}
                onBlur={blur}
                placeholder="Гид: имя, телефон"
                className={cn(input, !d.guide.trim() && "border-red-500/60")}
              />
              <input
                value={d.car}
                onChange={(e) => setDay(i, { car: e.target.value })}
                onBlur={blur}
                placeholder="Машина: водитель, телефон"
                className={cn(input, !d.car.trim() && "border-red-500/60")}
              />
            </div>
            <div className="mt-2 flex items-center gap-2">
              <input value={d.book} onChange={(e) => setDay(i, { book: e.target.value })} onBlur={blur} placeholder="Бронь: ресторан, катер, билеты (если нужно)" className={input} />
              {d.book.trim() && (
                <label className={cn("flex shrink-0 cursor-pointer items-center gap-1 text-xs font-semibold", d.bookOk ? "text-emerald-400" : "text-red-300")}>
                  <input type="checkbox" checked={d.bookOk} onChange={(e) => setDay(i, { bookOk: e.target.checked }, true)} className="size-4" />
                  подтверждено
                </label>
              )}
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => set({ days: [...p.days, emptyDay(p.days.length ? "" : (c.date_from ?? ""))] }, true)}
          className="text-sm font-semibold text-primary"
        >
          + день программы
        </button>
      </div>

      {m && (
        <div className="mt-3 rounded-md bg-muted/40 px-3 py-2 text-xs">
          🛥 Marmoris: {m.date ? fmt(m.date) : "дата ?"} {m.boat} · {m.partner}
          {m.pickup ? ` · выезд ${m.pickup}` : ""} (правится во вкладке «Яхты Marmoris»)
        </div>
      )}

      {/* Деньги */}
      <div className="mt-3 grid grid-cols-3 items-end gap-2">
        <label className="text-xs text-muted-foreground">
          Сумма, $
          <input inputMode="decimal" value={p.total || ""} onChange={(e) => set({ total: Number(e.target.value.replace(",", ".")) || 0 })} onBlur={blur} className={input} />
        </label>
        <label className="text-xs text-muted-foreground">
          Получено, $
          <input inputMode="decimal" value={p.paid || ""} onChange={(e) => set({ paid: Number(e.target.value.replace(",", ".")) || 0 })} onBlur={blur} className={input} />
        </label>
        <div className={cn("pb-2 text-sm font-semibold", p.total - p.paid > 0 ? "text-amber-300" : "text-emerald-400")}>
          {p.total - p.paid > 0 ? `дополучить $${Math.round((p.total - p.paid) * 100) / 100}` : p.total ? "оплачено ✓" : ""}
        </div>
      </div>

      {/* Фаст-трек */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[auto_1fr]">
        <select value={p.ft} onChange={(e) => set({ ft: e.target.value as Ft }, true)} className={cn(input, "w-auto cursor-pointer")} aria-label="Фаст-трек">
          {FT.map((x) => (
            <option key={x} value={x} className="bg-card">
              ✈️ Фаст-трек: {x}
            </option>
          ))}
        </select>
        {p.ft !== "не нужен" && (
          <input value={p.ftWho} onChange={(e) => set({ ftWho: e.target.value })} onBlur={blur} placeholder="Кто встречает, агент, каких документов не хватает" className={input} />
        )}
      </div>

      <label className={cn("mt-3 flex w-fit cursor-pointer items-center gap-2 font-semibold", p.receipt ? "text-emerald-400" : "text-red-300")}>
        <input type="checkbox" checked={p.receipt} onChange={(e) => set({ receipt: e.target.checked }, true)} className="size-4" />
        🧾 Чек отправлен клиенту
      </label>

      <textarea
        value={p.contacts}
        onChange={(e) => set({ contacts: e.target.value })}
        onBlur={blur}
        rows={2}
        placeholder="Контакты: клиент, ресторан, капитан, кто с кем на связи"
        className="mt-3 w-full rounded-md border border-input bg-transparent px-2 py-1.5 text-sm"
      />
      <textarea
        value={p.nuances}
        onChange={(e) => set({ nuances: e.target.value })}
        onBlur={blur}
        rows={2}
        placeholder="Нюансы: дети, аллергии, день рождения, пожелания"
        className="mt-2 w-full rounded-md border border-input bg-transparent px-2 py-1.5 text-sm"
      />

      <details className="mt-2">
        <summary className="cursor-pointer text-xs text-muted-foreground">Карточка клиента</summary>
        <div className="mt-2">
          <ClientCard c={c} tourTitles={tourTitles} />
        </div>
      </details>
    </div>
  )
}
