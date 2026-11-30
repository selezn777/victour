"use client"

import { useEffect, useState } from "react"
import { DownloadIcon, ReceiptIcon, Share2Icon } from "lucide-react"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { RECEIPT_BRING, RECEIPT_NOTES, RECEIPT_POLICY, fmtVnd, renderReceipt } from "@/lib/receipt-canvas"

// Чек брони из карточки CRM (Виктор 30.11: «по кнопке чек выписывать, в WhatsApp им написать»).
// Курс 25 800 (Виктор 30.11). Последние значения формы помним в браузере по id клиента.

const RATE = 25800

type Form = {
  tour: string
  date: string
  time: string
  pickup: string
  guest: string
  hotel: string
  pax: string
  usd: string
  vnd: string
  paid: string
  dueNote: string
  phone: string
}

const WEEKDAYS = ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"]
function dateRu(iso: string) {
  if (!iso) return "уточняется"
  const d = new Date(`${iso}T00:00:00`)
  return `${d.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }).replace(" г.", "")}, ${WEEKDAYS[d.getDay()]}`
}

const nowRu = () =>
  new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(new Date())
    .replace(",", "")

export type ReceiptClient = {
  id: string
  name: string
  tour: string | null
  date_from: string | null
  people: number | null
  price_usd: number | null
  phone: string | null
}

export function ReceiptButton({ c, onIssued }: { c: ReceiptClient; onIssued: (summary: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)} className="rounded-md">
        <ReceiptIcon className="size-3.5" /> Чек
      </Button>
      {open && <ReceiptDialog c={c} onClose={() => setOpen(false)} onIssued={onIssued} />}
    </>
  )
}

function ReceiptDialog({ c, onClose, onIssued }: { c: ReceiptClient; onClose: () => void; onIssued: (s: string) => void }) {
  const key = `receipt:${c.id}`
  const [f, setF] = useState<Form>(() => {
    const base: Form = {
      tour: c.tour ?? "",
      date: c.date_from ?? "",
      time: "",
      pickup: "из отеля, время пришлём накануне",
      guest: c.name,
      hotel: "",
      pax: c.people ? String(c.people) : "",
      usd: c.price_usd ? String(c.price_usd) : "",
      vnd: c.price_usd ? String(Math.round((c.price_usd * RATE) / 10000) * 10000) : "",
      paid: "",
      dueNote: "Доплата наличными гиду в день тура (донги).",
      phone: c.phone ?? "",
    }
    try {
      const saved = localStorage.getItem(key)
      return saved ? { ...base, ...JSON.parse(saved) } : base
    } catch {
      return base
    }
  })
  const [url, setUrl] = useState<string | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof Form, v: string) => {
    setF((x) => {
      const n = { ...x, [k]: v }
      if (k === "usd") n.vnd = v ? String(Math.round((Number(v) * RATE) / 10000) * 10000) : ""
      return n
    })
    setUrl(null)
  }
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url])

  const total = Number(f.vnd) || 0
  const paid = Number(f.paid) || 0
  const due = Math.max(0, total - paid)
  const code = `VT-${c.id.slice(0, 4).toUpperCase()}`

  async function make() {
    setBusy(true)
    try {
      localStorage.setItem(key, JSON.stringify(f))
    } catch {}
    const pay: [string, string][] = [["Итого", `${fmtVnd(total)}${f.usd ? ` ($${f.usd})` : ""}`]]
    if (paid) pay.push(["Оплачено", fmtVnd(paid)], ["К доплате", due ? fmtVnd(due) : "0 đ - оплачено полностью"])
    const b = await renderReceipt({
      title: `Бронь ${code} · подтверждена`,
      created: `${nowRu()} (Фукуок)`,
      tour: [
        ["Тур", f.tour || "-"],
        ["Дата", dateRu(f.date)],
        ...(f.time ? ([["Время", f.time]] as [string, string][]) : []),
        ...(f.pickup ? ([["Забор", f.pickup]] as [string, string][]) : []),
      ],
      client: [
        ["Гость", f.guest],
        ...(f.hotel ? ([["Отель", f.hotel]] as [string, string][]) : []),
        ...(f.pax ? ([["Группа", `${f.pax} чел.`]] as [string, string][]) : []),
        ...(f.phone ? ([["Телефон", f.phone]] as [string, string][]) : []),
      ],
      pay,
      dueNote: paid && due ? f.dueNote : undefined,
      notes: RECEIPT_NOTES,
      bring: RECEIPT_BRING,
      policy: RECEIPT_POLICY,
      contact: "Менеджер ВикТур - Виктор",
    })
    setBlob(b)
    setUrl(URL.createObjectURL(b))
    setBusy(false)
    onIssued(`🧾 Чек ${code}: ${fmtVnd(total)}${paid ? `, оплачено ${fmtVnd(paid)}` : ""}`)
  }

  const file = () => new File([blob!], `chek-${code}.png`, { type: "image/png" })
  const canShare = typeof navigator !== "undefined" && !!navigator.canShare && !!blob && navigator.canShare({ files: [file()] })

  async function share() {
    if (!blob) return
    try {
      await navigator.share({ files: [file()], title: `Чек ${code}` })
    } catch {}
  }

  const L = "text-xs text-muted-foreground"
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogTitle className="font-heading text-lg">Чек · {c.name}</DialogTitle>
        {url ? (
          <div className="space-y-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="Чек" className="mx-auto w-full max-w-sm rounded-md border border-border" />
            <div className="flex flex-wrap gap-2">
              {canShare && (
                <Button onClick={share} className="flex-1 rounded-md">
                  <Share2Icon className="size-4" /> Отправить (WhatsApp, Telegram)
                </Button>
              )}
              <a href={url} download={`chek-${code}.png`} className="flex-1">
                <Button variant="outline" className="w-full rounded-md">
                  <DownloadIcon className="size-4" /> Скачать
                </Button>
              </a>
              <Button variant="ghost" onClick={() => setUrl(null)} className="rounded-md">
                Изменить
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            <label className={`${L} col-span-2`}>
              Тур
              <Input value={f.tour} onChange={(e) => set("tour", e.target.value)} list="crm-tours" className="mt-1 h-10 rounded-md" />
            </label>
            <label className={L}>
              Дата тура
              <input type="date" value={f.date} onChange={(e) => set("date", e.target.value)} className="mt-1 h-10 w-full rounded-md border border-input bg-transparent px-3 text-[15px]" />
            </label>
            <label className={L}>
              Время
              <Input value={f.time} onChange={(e) => set("time", e.target.value)} placeholder="08:00 - 15:00" className="mt-1 h-10 rounded-md" />
            </label>
            <label className={`${L} col-span-2`}>
              Забор
              <Input value={f.pickup} onChange={(e) => set("pickup", e.target.value)} className="mt-1 h-10 rounded-md" />
            </label>
            <label className={L}>
              Гость
              <Input value={f.guest} onChange={(e) => set("guest", e.target.value)} className="mt-1 h-10 rounded-md" />
            </label>
            <label className={L}>
              Отель
              <Input value={f.hotel} onChange={(e) => set("hotel", e.target.value)} className="mt-1 h-10 rounded-md" />
            </label>
            <label className={L}>
              Человек
              <Input type="number" inputMode="numeric" value={f.pax} onChange={(e) => set("pax", e.target.value)} className="mt-1 h-10 rounded-md" />
            </label>
            <label className={L}>
              Телефон
              <Input value={f.phone} onChange={(e) => set("phone", e.target.value)} className="mt-1 h-10 rounded-md" />
            </label>
            <label className={L}>
              Итого $
              <Input type="number" inputMode="decimal" value={f.usd} onChange={(e) => set("usd", e.target.value)} className="mt-1 h-10 rounded-md" />
            </label>
            <label className={L}>
              Итого донги (курс {RATE.toLocaleString("ru-RU")})
              <Input type="number" inputMode="numeric" value={f.vnd} onChange={(e) => set("vnd", e.target.value)} className="mt-1 h-10 rounded-md" />
            </label>
            <label className={L}>
              Оплачено донги
              <Input type="number" inputMode="numeric" value={f.paid} onChange={(e) => set("paid", e.target.value)} placeholder="0" className="mt-1 h-10 rounded-md" />
            </label>
            <div className={`${L} flex flex-col justify-end pb-2`}>
              К доплате: <b className="text-base text-foreground">{fmtVnd(due)}</b>
            </div>
            {paid > 0 && due > 0 && (
              <label className={`${L} col-span-2`}>
                Как доплатить
                <Input value={f.dueNote} onChange={(e) => set("dueNote", e.target.value)} className="mt-1 h-10 rounded-md" />
              </label>
            )}
            <Button onClick={make} disabled={busy || !total} className="col-span-2 mt-1 h-11 rounded-md">
              <ReceiptIcon className="size-4" /> {busy ? "Рисую…" : "Сделать чек"}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
