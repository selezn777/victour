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
type Prep = { days: Day[]; total: number; paid: number; ft: Ft; ftWho: string; receipt: boolean; contacts: string; nuances: string; handed: boolean }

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
    handed: !!j.handed,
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


// Виктор 06.12 (после первой версии): «всё круглое и тёмное, неудобно, ничего непонятно,
// не видно заказов, что хотят, что нужно». Поэтому: светлая панель, прямые углы,
// у каждой брони крупно ЗАКАЗ и список «ОСТАЛОСЬ СДЕЛАТЬ» словами, поля - под кнопкой.

type Check = { ok: boolean; todo: string; done: string }
const onlyFastTrack = (c: CrmClient) => /фаст/i.test(c.tour ?? "") && !/тур|сафари|остров|экскурс|катер|яхт|групп|маршрут/i.test(c.tour ?? "")

// Групповые (Виктор 06.12): взяли 10% предоплаты и передали букинг Кристине (она ведёт расписание
// групп) - это уже не наш лид: комиссия наша, подготовкой занимается группа; максимум предложить акции.
const isGroup = (c: CrmClient) => /групп/i.test(c.tour ?? "")

function checks(c: CrmClient, p: Prep): Check[] {
  if (isGroup(c))
    return [
      { ok: p.paid > 0, todo: "получить 10% предоплаты", done: `предоплата $${p.paid} получена` },
      { ok: p.handed, todo: "передать букинг Кристине", done: "букинг передан Кристине" },
    ]
  const out: Check[] = []
  if (!onlyFastTrack(c)) out.push({ ok: p.days.length > 0, todo: "расписать программу по дням", done: "программа расписана" })
  for (const d of p.days) {
    const day = d.d ? fmt(d.d) : "(дата?)"
    out.push({ ok: !!d.guide.trim(), todo: `найти гида на ${day}`, done: `гид на ${day}: ${d.guide}` })
    out.push({ ok: !!d.car.trim(), todo: `найти машину на ${day}`, done: `машина на ${day}: ${d.car}` })
    if (d.book.trim()) out.push({ ok: d.bookOk, todo: `подтвердить бронь ${day}: ${d.book}`, done: `бронь ${day}: ${d.book}` })
  }
  const left = Math.max(0, p.total - p.paid)
  out.push(
    p.total
      ? { ok: left === 0, todo: `получить $${left}${p.paid ? ` (уже $${p.paid} из $${p.total})` : ""}`, done: `оплачено $${p.total}` }
      : { ok: false, todo: "вписать сумму заказа", done: "" },
  )
  if (p.ft !== "не нужен") {
    const step: Record<Ft, string> = {
      "не нужен": "",
      нужен: "фаст-трек: получить паспорта и рейс",
      "документы получены": "фаст-трек: передать документы агенту",
      "передано агенту": "фаст-трек: дождаться подтверждения агента",
      подтверждено: "",
    }
    out.push({ ok: p.ft === "подтверждено", todo: step[p.ft], done: "фаст-трек подтверждён" })
  }
  if (isMarmoris(c)) out.push({ ok: parseMarmoris(c).partner === "подтвердил", todo: "яхта: дождаться подтверждения Олега", done: "яхта подтверждена Олегом" })
  out.push({ ok: p.receipt, todo: "отправить чек клиенту", done: "чек отправлен" })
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
  const handed = rows.filter((r) => isGroup(r.c) && r.p.handed && r.p.paid > 0)
  const past = rows.filter((r) => !handed.includes(r) && r.last && r.last < t)
  const live = rows.filter((r) => !past.includes(r) && !handed.includes(r))
  const soon = live.filter((r) => !r.first || r.first <= plusDays(t, 7))
  const later = live.filter((r) => !soon.includes(r))

  const days = live.flatMap((r) => r.p.days)
  const tiles = [
    { label: "броней впереди", n: live.length, warn: false },
    { label: "готовы полностью", n: live.filter((r) => r.list.every((x) => x.ok)).length, warn: false, good: true },
    { label: "дней без гида", n: days.filter((d) => !d.guide.trim()).length, warn: true },
    { label: "дней без машины", n: days.filter((d) => !d.car.trim()).length, warn: true },
    { label: "фаст-трек не готов", n: live.filter((r) => r.p.ft !== "не нужен" && r.p.ft !== "подтверждено").length, warn: true },
    { label: "без чека", n: live.filter((r) => !r.p.receipt).length, warn: true },
  ]
  const left = live.reduce((s, r) => s + Math.max(0, r.p.total - r.p.paid), 0)

  return (
    <div className="-mx-4 mt-5 bg-zinc-100 px-3 py-4 text-zinc-900 [color-scheme:light] accent-zinc-900 sm:mx-0 sm:px-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {tiles.map((x) => (
          <div key={x.label} className="border border-zinc-300 bg-white px-3 py-2">
            <div className={cn("text-2xl font-bold", x.warn && x.n ? "text-red-600" : x.good && x.n ? "text-emerald-700" : "text-zinc-900")}>{x.n}</div>
            <div className="text-xs text-zinc-600">{x.label}</div>
          </div>
        ))}
        <div className="col-span-2 border border-zinc-300 bg-white px-3 py-2 sm:col-span-1">
          <div className={cn("text-2xl font-bold", left ? "text-amber-700" : "text-zinc-900")}>${Math.round(left)}</div>
          <div className="text-xs text-zinc-600">дополучить</div>
        </div>
      </div>

      {[
        { key: "soon", title: "Ближайшие 7 дней и без даты", rows: soon, open: true },
        { key: "later", title: "Позже", rows: later, open: true },
        { key: "handed", title: "Группы: переданы Кристине (наша комиссия получена)", rows: handed, open: false },
        { key: "past", title: "Прошли", rows: past, open: false },
      ].map((g) => (
        <details key={g.key} open={g.open && g.rows.length > 0} className="mt-4">
          <summary className="cursor-pointer border-b-2 border-zinc-900 pb-1 text-lg font-bold">
            {g.title} · {g.rows.length}
          </summary>
          {g.rows.length === 0 ? (
            <p className="py-3 text-sm text-zinc-600">Пока никого</p>
          ) : (
            <div className="mt-3 grid grid-cols-1 gap-3 xl:grid-cols-2">
              {g.rows.map((r) => (
                <PrepCard key={r.c.id} row={r} tourTitles={tourTitles} />
              ))}
            </div>
          )}
        </details>
      ))}
      <p className="mt-4 text-xs text-zinc-600">Сюда попадают клиенты со стадией «Забронировал» и оплаченные яхты. Поля сохраняются, когда выходишь из поля.</p>
    </div>
  )
}

const field = "h-10 w-full min-w-0 rounded-sm border border-zinc-300 bg-white px-2 text-[15px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
const lbl = "block text-xs font-semibold text-zinc-600"

/** Что клиент хочет: текст заметки без служебных строк */
function wishes(c: CrmClient): string {
  return parseNote(c.note)
    .body.split("\n")
    .filter((l) => !/^Marmoris: /.test(l))
    .join("\n")
    .trim()
}

function PrepCard({ row, tourTitles }: { row: Row; tourTitles: string[] }) {
  const { c } = row
  const router = useRouter()
  const [pending, start] = useTransition()
  const [p, setP] = useState<Prep>(row.p)
  const [open, setOpen] = useState(false)
  const list = checks(c, p)
  const todo = list.filter((x) => !x.ok)
  const done = list.filter((x) => x.ok)
  const m = isMarmoris(c) ? parseMarmoris(c) : null
  const leader = parseNote(c.note).leader
  const wish = wishes(c)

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

  const dates = row.first ? `${fmt(row.first)}${row.last && row.last !== row.first ? ` - ${fmt(row.last)}` : ""}` : "даты не известны"

  return (
    <div className={cn("border border-zinc-300 bg-white", todo.length === 0 ? "border-l-4 border-l-emerald-600" : "border-l-4 border-l-red-600", pending && "opacity-70")}>
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-zinc-600">
              {dates}
              {c.people ? ` · ${c.people} чел.` : ""}
            </div>
            <div className="text-lg leading-tight font-bold">{c.name}</div>
            {(c.contact || leader) && (
              <div className="mt-0.5 text-sm text-zinc-600">
                {c.contact}
                {leader ? `${c.contact ? " · " : ""}старший: ${leader}` : ""}
              </div>
            )}
          </div>
          <div className={cn("shrink-0 px-2 py-1 text-sm font-bold text-white", todo.length ? "bg-red-600" : "bg-emerald-600")}>
            {todo.length ? `осталось ${todo.length}` : "готово"}
          </div>
        </div>

        <div className="mt-3 bg-zinc-100 px-3 py-2">
          <div className="text-xs font-bold tracking-wide text-zinc-500 uppercase">Заказ</div>
          <div className="text-[15px] font-semibold">{c.tour || "не указан"}</div>
          {m && (
            <div className="mt-1 text-sm">
              Яхта: {m.date ? fmt(m.date) : "дата?"} {m.boat}
              {m.pickup ? `, выезд ${m.pickup}` : ""}
            </div>
          )}
          {wish && <div className="mt-1 text-sm whitespace-pre-line text-zinc-700">{wish}</div>}
          {p.nuances && <div className="mt-1 text-sm font-semibold text-amber-800">Нюансы: {p.nuances}</div>}
        </div>

        {p.days.length > 0 && (
          <div className="mt-3">
            <div className="text-xs font-bold tracking-wide text-zinc-500 uppercase">Программа</div>
            {p.days.map((d, i) => (
              <div key={i} className="mt-1 text-sm">
                <b>{d.d ? fmt(d.d) : "дата?"}</b>
                {d.time ? ` ${d.time}` : ""} - {d.what || "что?"}
              </div>
            ))}
          </div>
        )}

        <div className="mt-3">
          <div className="text-xs font-bold tracking-wide text-zinc-500 uppercase">{todo.length ? "Осталось сделать" : "Всё готово"}</div>
          <ul className="mt-1 space-y-1">
            {todo.map((x) => (
              <li key={x.todo} className="flex gap-2 text-[15px] font-semibold text-red-700">
                <span aria-hidden>☐</span>
                {x.todo}
              </li>
            ))}
            {done.map((x) => (
              <li key={x.done} className="flex gap-2 text-sm text-emerald-700">
                <span aria-hidden>✓</span>
                {x.done}
              </li>
            ))}
          </ul>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="mt-4 h-10 w-full bg-zinc-900 text-[15px] font-semibold text-white hover:bg-zinc-700"
        >
          {open ? "Свернуть" : "Заполнить / отметить"}
        </button>
      </div>

      {open && (
        <div className="space-y-4 border-t border-zinc-300 bg-zinc-50 p-4">
          {isGroup(c) && (
            <div className="space-y-2 border border-zinc-300 bg-white p-3">
              <div className="text-sm font-bold">Групповая экскурсия</div>
              <label className={lbl}>
                Получено предоплаты, $
                <input inputMode="decimal" value={p.paid || ""} onChange={(e) => set({ paid: Number(e.target.value.replace(",", ".")) || 0 })} onBlur={blur} className={field} />
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-[15px] font-semibold">
                <input type="checkbox" checked={p.handed} onChange={(e) => set({ handed: e.target.checked }, true)} className="size-5" />
                Букинг передан Кристине
              </label>
              <p className="text-xs text-zinc-600">После предоплаты и передачи это лид группы: дальше только акции, подготовку ведёт Кристина.</p>
            </div>
          )}
          {!isGroup(c) && (
            <>
          <div>
            <div className="text-sm font-bold">Дни программы</div>
            {p.days.map((d, i) => (
              <div key={i} className="mt-2 space-y-2 border border-zinc-300 bg-white p-3">
                <div className="grid grid-cols-[1fr_6rem_auto] items-end gap-2">
                  <label className={lbl}>
                    Дата
                    <input type="date" value={d.d} onChange={(e) => setDay(i, { d: e.target.value }, true)} className={field} />
                  </label>
                  <label className={lbl}>
                    Выезд
                    <input value={d.time} onChange={(e) => setDay(i, { time: e.target.value })} onBlur={blur} placeholder="08:30" className={field} />
                  </label>
                  <button
                    type="button"
                    onClick={() => window.confirm("Удалить день?") && set({ days: p.days.filter((_, j) => j !== i) }, true)}
                    className="h-10 px-2 text-sm text-zinc-500 hover:text-red-600"
                  >
                    удалить
                  </button>
                </div>
                <label className={lbl}>
                  Что в этот день
                  <input value={d.what} onChange={(e) => setDay(i, { what: e.target.value })} onBlur={blur} placeholder="Южные острова на катере" className={field} />
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className={lbl}>
                    Гид (имя, телефон)
                    <input value={d.guide} onChange={(e) => setDay(i, { guide: e.target.value })} onBlur={blur} className={cn(field, !d.guide.trim() && "border-red-400")} />
                  </label>
                  <label className={lbl}>
                    Машина (водитель, телефон)
                    <input value={d.car} onChange={(e) => setDay(i, { car: e.target.value })} onBlur={blur} className={cn(field, !d.car.trim() && "border-red-400")} />
                  </label>
                </div>
                <label className={lbl}>
                  Бронь: ресторан, катер, билеты (если нужно)
                  <input value={d.book} onChange={(e) => setDay(i, { book: e.target.value })} onBlur={blur} className={field} />
                </label>
                {d.book.trim() && (
                  <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
                    <input type="checkbox" checked={d.bookOk} onChange={(e) => setDay(i, { bookOk: e.target.checked }, true)} className="size-5" />
                    Бронь подтверждена
                  </label>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() => set({ days: [...p.days, emptyDay(p.days.length ? "" : (c.date_from ?? ""))] }, true)}
              className="mt-2 h-10 border border-zinc-900 bg-white px-4 text-sm font-semibold"
            >
              + добавить день
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className={lbl}>
              Сумма заказа, $
              <input inputMode="decimal" value={p.total || ""} onChange={(e) => set({ total: Number(e.target.value.replace(",", ".")) || 0 })} onBlur={blur} className={field} />
            </label>
            <label className={lbl}>
              Получено, $
              <input inputMode="decimal" value={p.paid || ""} onChange={(e) => set({ paid: Number(e.target.value.replace(",", ".")) || 0 })} onBlur={blur} className={field} />
            </label>
          </div>

          <div className="space-y-2">
            <label className={lbl}>
              Фаст-трек
              <select value={p.ft} onChange={(e) => set({ ft: e.target.value as Ft }, true)} className={cn(field, "cursor-pointer")}>
                {FT.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
            </label>
            {p.ft !== "не нужен" && (
              <label className={lbl}>
                Кто встречает, агент, каких документов не хватает
                <input value={p.ftWho} onChange={(e) => set({ ftWho: e.target.value })} onBlur={blur} className={field} />
              </label>
            )}
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-[15px] font-semibold">
            <input type="checkbox" checked={p.receipt} onChange={(e) => set({ receipt: e.target.checked }, true)} className="size-5" />
            Чек отправлен клиенту
          </label>

          <label className={lbl}>
            Контакты: ресторан, капитан, кто с кем на связи
            <textarea value={p.contacts} onChange={(e) => set({ contacts: e.target.value })} onBlur={blur} rows={2} className={cn(field, "h-auto py-2")} />
          </label>
          <label className={lbl}>
            Нюансы: дети, аллергии, день рождения, пожелания
            <textarea value={p.nuances} onChange={(e) => set({ nuances: e.target.value })} onBlur={blur} rows={2} className={cn(field, "h-auto py-2")} />
          </label>

            </>
          )}

          <details>
            <summary className="cursor-pointer text-sm text-zinc-600">Карточка клиента (статус, комментарии)</summary>
            <div className="mt-2">
              <ClientCard c={c} tourTitles={tourTitles} />
            </div>
          </details>
        </div>
      )}
    </div>
  )
}
