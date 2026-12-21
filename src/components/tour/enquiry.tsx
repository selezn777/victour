"use client"
import { useState, useRef } from "react"
import Link from "next/link"
import { isPossiblePhoneNumber } from "react-phone-number-input"
import { sendGAEvent } from "@next/third-parties/google"
import { journey } from "@/lib/tour-source"
import { useCookieConsent } from "@/hooks/use-cookie-consent"

export function Enquiry({
  slug,
  guests,
  total,
  resort,
  chat,
}: {
  slug: string
  guests: number
  total: number
  resort: string | null
  chat: string
}) {
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState("")
  const [consent] = useCookieConsent()
  const pending = useRef(false)
  const key = [slug, guests, total].join("/")
  if (sent === key)
    return (
      <div role="status" className="mt-4 rounded-xl bg-emerald-900 p-4">
        <b>Заявка получена</b>
        <p className="mt-1 text-sm">Напишем в WhatsApp и уточним дату. Бронь подтвердим отдельно.</p>
      </div>
    )
  return (
    <form
      className="mt-5 border-t border-white/15 pt-4"
      onSubmit={async (e) => {
        e.preventDefault()
        if (pending.current) return
        const form = new FormData(e.currentTarget)
        const phone = "+" + String(form.get("phone")).replace(/\D/g, "")
        if (!isPossiblePhoneNumber(phone)) {
          setError("Проверьте номер и код страны, например +7 или +84.")
          return
        }
        setError("")
        setBusy(true)
        pending.current = true
        try {
          const response = await fetch("/api/tour-enquiry", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              slug,
              guests,
              total,
              resort,
              phone,
              consent: form.has("permission"),
              website: form.get("website"),
              journey: journey(),
            }),
          })
          if (response.status === 409) {
            setError("Стоимость изменилась. Обновите страницу для нового расчёта.")
            return
          }
          if (!response.ok || !(await response.json()).ok) throw Error()
          setSent(key)
          if (consent === "accepted")
            sendGAEvent("event", "generate_lead", { tour: slug, value: total, currency: "USD", guests })
        } catch {
          setError("Не удалось подтвердить отправку. Попробуйте ещё раз или напишите Виктору.")
        } finally {
          pending.current = false
          setBusy(false)
        }
      }}
    >
      <label className="text-base font-semibold">
        Куда прислать расчёт?
        <input
          name="phone"
          type="tel"
          autoComplete="tel"
          maxLength={26}
          placeholder="WhatsApp с кодом страны"
          required
          className="mt-2 w-full rounded-xl border border-white/30 bg-black/15 px-3 py-3 text-base font-normal outline-emerald-400"
        />
      </label>
      <input hidden name="website" autoComplete="off" tabIndex={-1} />
      <label className="mt-3 flex items-start gap-2 text-sm leading-snug text-emerald-50/85">
        <input
          className="mt-0.5 size-4 shrink-0 accent-emerald-400"
          required
          type="checkbox"
          name="permission"
        />
        <span>
          Согласен на связь в WhatsApp и{" "}
          <Link href="/privacy" target="_blank" className="underline">
            обработку данных
          </Link>
        </span>
      </label>
      <button
        disabled={busy}
        className="mt-4 min-h-12 w-full rounded-xl bg-emerald-300 px-3 py-3 font-bold text-emerald-950 disabled:opacity-50"
      >
        {busy ? "Отправляем…" : "Получить расчёт в WhatsApp"}
      </button>
      {error && (
        <p role="alert" className="mt-3 text-sm text-amber-200">
          {error}{" "}
          <a className="underline" href={chat}>
            Открыть WhatsApp
          </a>
        </p>
      )}
      <p className="mt-2 text-center text-sm text-emerald-100/75">Без оплаты. Дату и отель уточним позже.</p>
    </form>
  )
}
