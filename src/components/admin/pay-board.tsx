"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"
import { buildNote, parseNote } from "@/lib/crm-note"
import type { CrmClient } from "@/components/admin/clients-board"

// Оплаты (Виктор 14.12): «полностью список ... зафиксируй на постоянке в CRM, у нас он должен
// всегда быть под рукой, где какие оплаты. Если мы кого-то забываем, они просто не оплачивают».
// Данные - строка заметки «Оплата: {json}» (без миграции), как «Подготовка».

export type PayStatus = "ждём" | "реквизиты отправлены" | "на месте" | "оплачено"
const STATUSES: PayStatus[] = ["ждём", "реквизиты отправлены", "на месте", "оплачено"]
export type PayItem = { what: string; amount: string; due: string; status: PayStatus; how: string; next: string }
const empty = (): PayItem => ({ what: "", amount: "", due: "", status: "ждём", how: "", next: "" })

function readPay(c: CrmClient): PayItem[] {
  const raw = parseNote(c.note).pay
  if (!raw) return []
  try {
    const j = JSON.parse(raw)
    return Array.isArray(j) ? j.map((x) => ({ ...empty(), ...x })) : []
  } catch {
    return []
  }
}

function writePay(note: string | null, items: PayItem[]): string | null {
  const n = parseNote(note)
  const clean = items.map((x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, String(v).replace(/\n+/g, " ").trim()])))
  return buildNote({ ...n, pay: items.length ? JSON.stringify(clean) : undefined })
}

const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" })
const fmt = (d: string) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString("ru-RU", { day: "numeric", month: "short" }) : "без срока")

const tone: Record<PayStatus, string> = {
  ждём: "bg-amber-100 text-amber-900 border-amber-300",
  "реквизиты отправлены": "bg-sky-100 text-sky-900 border-sky-300",
  "на месте": "bg-violet-100 text-violet-900 border-violet-300",
  оплачено: "bg-emerald-100 text-emerald-900 border-emerald-300",
}

export function PayBoard({ clients }: { clients: CrmClient[] }) {
  const router = useRouter()
  const [, start] = useTransition()
  const [showPaid, setShowPaid] = useState(false)
  const [edit, setEdit] = useState<{ id: string; i: number; item: PayItem } | null>(null)
  const [addFor, setAddFor] = useState("")

  const rows = useMemo(() => {
    const out: { c: CrmClient; i: number; it: PayItem }[] = []
    for (const c of clients) readPay(c).forEach((it, i) => out.push({ c, i, it }))
    return out.sort((a, b) => (a.it.due || "9999").localeCompare(b.it.due || "9999"))
  }, [clients])

  const open = rows.filter((r) => r.it.status !== "оплачено")
  const shown = showPaid ? rows : open
  const t = today()

  async function save(c: CrmClient, items: PayItem[]) {
    await createClient().from("crm_clients").update({ note: writePay(c.note, items), updated_at: new Date().toISOString() }).eq("id", c.id)
    start(() => router.refresh())
  }
  const setItem = (c: CrmClient, i: number, it: PayItem | null) => {
    const items = readPay(c)
    if (it) items[i] = it
    else items.splice(i, 1)
    return save(c, items)
  }

  return (
    <div className="mt-6 space-y-4 text-neutral-900">
      <div className="flex flex-wrap items-center gap-3 rounded-none border border-neutral-300 bg-white p-3 text-sm">
        <b>Ждём оплат: {open.length}</b>
        <span className="text-neutral-600">просрочено: {open.filter((r) => r.it.due && r.it.due < t).length}</span>
        <label className="ml-auto flex items-center gap-2">
          <input type="checkbox" checked={showPaid} onChange={(e) => setShowPaid(e.target.checked)} /> показать оплаченные
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2 border border-neutral-300 bg-white p-3 text-sm">
        <span>Добавить оплату клиенту:</span>
        <select className="border border-neutral-300 px-2 py-1" value={addFor} onChange={(e) => setAddFor(e.target.value)}>
          <option value="">- выбрать -</option>
          {clients
            .filter((c) => c.status !== "lost")
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </select>
        <button
          className="border border-neutral-800 bg-neutral-900 px-3 py-1 text-white disabled:opacity-40"
          disabled={!addFor}
          onClick={() => {
            const c = clients.find((x) => x.id === addFor)
            if (c) setEdit({ id: c.id, i: readPay(c).length, item: empty() })
          }}
        >
          +
        </button>
      </div>

      {shown.length === 0 && <p className="border border-neutral-300 bg-white p-4 text-sm">Все оплаты получены.</p>}

      <div className="divide-y divide-neutral-200 border border-neutral-300 bg-white">
        {shown.map(({ c, i, it }) => {
          const late = it.status !== "оплачено" && it.due && it.due < t
          return (
            <div key={`${c.id}-${i}`} className="grid gap-2 p-3 text-sm sm:grid-cols-[1.3fr_1fr_0.8fr_1.4fr] sm:items-start">
              <div>
                <div className="font-semibold">{c.name}</div>
                <div className="text-neutral-600">{it.what || c.tour}</div>
                <div className="text-xs text-neutral-500">{c.contact}</div>
              </div>
              <div>
                <div className="text-lg font-semibold">{it.amount || "?"}</div>
                <div className={cn("text-xs", late ? "font-semibold text-red-700" : "text-neutral-600")}>
                  {late ? "просрочено: " : "срок: "}
                  {fmt(it.due)}
                </div>
              </div>
              <div>
                <select
                  className={cn("w-full border px-2 py-1 text-xs", tone[it.status])}
                  value={it.status}
                  onChange={(e) => setItem(c, i, { ...it, status: e.target.value as PayStatus })}
                >
                  {STATUSES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <div className="mt-1 text-xs text-neutral-500">{it.how}</div>
              </div>
              <div className="flex items-start justify-between gap-2">
                <span className="text-neutral-700">{it.next}</span>
                <button className="shrink-0 border border-neutral-300 px-2 py-0.5 text-xs" onClick={() => setEdit({ id: c.id, i, item: it })}>
                  изменить
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {edit && (() => {
        const c = clients.find((x) => x.id === edit.id)!
        const f = (k: keyof PayItem, label: string, type = "text") => (
          <label className="block text-xs text-neutral-600">
            {label}
            <input
              type={type}
              className="mt-1 w-full border border-neutral-300 px-2 py-1 text-sm text-neutral-900"
              value={edit.item[k]}
              onChange={(e) => setEdit({ ...edit, item: { ...edit.item, [k]: e.target.value } })}
            />
          </label>
        )
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setEdit(null)}>
            <div className="w-full max-w-md space-y-3 bg-white p-4 text-neutral-900" onClick={(e) => e.stopPropagation()}>
              <b>{c.name}</b>
              {f("what", "За что")}
              {f("amount", "Сумма (например 22 872 ₽ / 250$)")}
              {f("due", "Срок", "date")}
              {f("how", "Как платит (реквизиты Зунга, гиду на месте…)")}
              {f("next", "Следующий шаг / когда обещал")}
              <div className="flex justify-between gap-2">
                <button className="border border-red-300 px-3 py-1 text-sm text-red-700" onClick={() => setItem(c, edit.i, null).then(() => setEdit(null))}>
                  удалить
                </button>
                <button className="border border-neutral-900 bg-neutral-900 px-4 py-1 text-sm text-white" onClick={() => setItem(c, edit.i, edit.item).then(() => setEdit(null))}>
                  сохранить
                </button>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
