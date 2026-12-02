"use client"

import { useEffect, useRef, useState } from "react"
import { FT_SBP } from "@/lib/fasttrack"
import {
  Y_MAX_PEOPLE,
  Y_SEATS,
  Y_SEAT_USD,
  Y_STEPS,
  Y_TOURS,
  Y_WHOLE_MAX,
  Y_WHOLE_USD,
  Y_ZONES,
  guessYZone,
  normalizeY,
  toPassportLatin,
  validateYStep,
  yDateRu,
  yQuote,
  yRub,
  yTransferUsd,
  type YDraft,
  type YStepId,
} from "@/lib/yacht"
import { PARK_WHATSAPP } from "../park/park-config"
import { WhatsAppIcon } from "../park/whatsapp-icon"

// Мастер брони яхты Marmoris (Виктор 02.12: «поэтапно, всё можно потыкать»).
// Шаг 0 - описание с сервера (intro), дальше 6 экранов по одному вопросу.
// «Назад» телефона = прошлый шаг (history), черновик живёт в localStorage.

type Draft = YDraft & { cc: string; phone: string; nameEnTouched: boolean; zoneTouched: boolean }
type Status = "idle" | "sending" | "failed" | "rate_limited"

const EMPTY: Draft = {
  tour: "sunset",
  date: "",
  seat: "sky",
  adults: 2,
  kids: 0,
  babies: 0,
  transfer: true,
  zone: null,
  hotel: "",
  room: "",
  name: "",
  nameEn: "",
  whatsapp: "",
  birthday: false,
  ruCard: true,
  comment: "",
  cc: "+7",
  phone: "",
  nameEnTouched: false,
  zoneTouched: false,
}
const CODES = ["+7", "+375", "+998", "+996", "+992", "+374", "+994", "+995", "+380", "+"]
const KEY = "yacht-draft-v1"
const DONE = Y_STEPS.length + 1

const INPUT =
  "h-13 w-full rounded-[6px] border border-[#b6c4d6] bg-white px-3.5 text-[17px] text-(--c-ink) outline-none transition-[border-color,box-shadow] placeholder:text-[#98a4b3] focus:border-(--c-primary) focus:shadow-[0_0_0_3px_rgb(14_74_92/0.14)] aria-invalid:border-[#c0492d]"

export function YachtWizard({ intro }: { intro: React.ReactNode }) {
  const [step, setStep] = useState(0)
  const [d, setD] = useState<Draft>(EMPTY)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [status, setStatus] = useState<Status>("idle")
  const [result, setResult] = useState<{ ref: string; summary: string } | null>(null)
  const [website, setWebsite] = useState("")
  const doneRef = useRef(false)
  const restored = useRef(false)

  useEffect(() => {
    if (restored.current && step >= 1 && step < DONE) localStorage.setItem(KEY, JSON.stringify({ d, step }))
  }, [d, step])

  useEffect(() => {
    window.history.replaceState({ ...window.history.state, yStep: 0 }, "")
    const onPop = (e: PopStateEvent) => {
      if (doneRef.current) {
        window.history.pushState({ ...window.history.state, yStep: DONE }, "")
        return
      }
      const s = (e.state as { yStep?: number } | null)?.yStep
      setStep(typeof s === "number" ? s : 0)
      setErrors({})
      window.scrollTo(0, 0)
    }
    window.addEventListener("popstate", onPop)
    // черновик: открыли страницу снова - продолжаем с того же шага (один раз при открытии)
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as { d: Partial<Draft>; step: number } | null
      if (saved?.d) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setD({ ...EMPTY, ...saved.d })
        const s = Math.min(Math.max(1, saved.step), Y_STEPS.length)
        setTimeout(() => go(s), 0)
      }
    } catch {}
    restored.current = true
    return () => window.removeEventListener("popstate", onPop)
  }, [])

  function go(n: number, replace = false) {
    setErrors({})
    setStep(n)
    const state = { ...window.history.state, yStep: n }
    if (replace) window.history.replaceState(state, "")
    else window.history.pushState(state, "")
    window.scrollTo(0, 0)
  }

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD((p) => ({ ...p, [k]: v }))
    setErrors((e) => (e[k as string] ? { ...e, [k as string]: "" } : e))
  }

  const today = typeof window === "undefined" ? "" : new Date().toLocaleDateString("sv-SE")
  const stepId: YStepId | null = step >= 1 && step <= Y_STEPS.length ? Y_STEPS[step - 1].id : null
  const q = yQuote(d)
  const guests = d.adults + d.kids + d.babies

  function next() {
    if (!stepId) return
    const e = validateYStep(stepId, normalizeY(d), today)
    if (Object.keys(e).length) {
      setErrors(e)
      document.getElementById(`y-${Object.keys(e)[0]}`)?.scrollIntoView({ behavior: "smooth", block: "center" })
      return
    }
    if (stepId === "check") void submit()
    else go(step + 1)
  }

  async function submit() {
    setStatus("sending")
    const res = await fetch("/api/yacht", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...normalizeY(d), website }),
    }).catch(() => null)
    const data = (await res?.json().catch(() => ({}))) as {
      ok?: boolean
      error?: string
      errors?: Record<string, string>
      step?: YStepId
      ref?: string
      summary?: string
    } | undefined
    if (!data?.ok) {
      if (data?.error === "validation" && data.errors) {
        setStatus("idle")
        go(Math.max(1, Y_STEPS.findIndex((s) => s.id === data.step) + 1))
        setErrors(data.errors)
      } else setStatus(data?.error === "rate_limited" ? "rate_limited" : "failed")
      return
    }
    localStorage.removeItem(KEY)
    doneRef.current = true
    setResult({ ref: data.ref ?? "", summary: data.summary ?? "" })
    setStatus("idle")
    go(DONE, true)
  }

  // ---------- экраны ----------

  if (step === 0) {
    return (
      <>
        {intro}
        <Footer>
          <button type="button" onClick={() => go(1)} className={PRIMARY_BTN}>
            Выбрать дату и места
          </button>
        </Footer>
      </>
    )
  }

  if (step === DONE && result) {
    return (
      <div className="px-4 pt-6 pb-10">
        <div className="rounded-[8px] border border-(--c-border) bg-white p-5">
          <span className="flex size-12 items-center justify-center rounded-full bg-[#e3f4e8] text-[24px]">✓</span>
          <h2 className="mt-3 text-[22px] leading-tight font-extrabold text-(--c-primary)">Заявка отправлена</h2>
          <p className="mt-1 text-[13px] text-(--c-muted)">Номер заявки {result.ref}</p>
          <p className="mt-3 text-[16px] leading-snug">Виктор проверит места на яхте и напишет вам в WhatsApp.</p>
          {d.ruCard ? (
            <p className="mt-3 rounded-[6px] border border-(--c-border) px-3.5 py-3 text-[15px] leading-snug">
              Места держим после предоплаты <b className="whitespace-nowrap">{yRub(q.prepayUsd)}</b> (${q.prepayUsd}) по СБП:{" "}
              <b className="tabular-nums">{FT_SBP.phone}</b>, {FT_SBP.bank}, {FT_SBP.name}. Или по QR-коду ниже.
              {q.cashUsd !== null ? ` Остальное $${q.cashUsd} на месте.` : " Остаток посчитаем вместе с трансфером."}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/fasttrack/sbp-qr-v1.png" alt="QR-код для предоплаты" width={200} height={200} className="mx-auto mt-3 block size-[200px]" />
            </p>
          ) : (
            <p className="mt-3 text-[15px] leading-snug text-(--c-muted)">Как удобнее внести предоплату, договоримся в WhatsApp.</p>
          )}
          <a
            href={`${PARK_WHATSAPP.href}?text=${encodeURIComponent(result.summary)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={`${WA_BTN} mt-5`}
          >
            <WhatsAppIcon className="size-5 fill-white" />
            Написать в WhatsApp
          </a>
        </div>
      </div>
    )
  }

  if (!stepId) return null
  const err = (k: string) => errors[k] || undefined
  const busy = status === "sending"
  const seatPrice = (seat: (typeof Y_SEATS)[number]["id"]) =>
    seat === "whole" ? `$${Y_WHOLE_USD[d.tour]}` : `$${Y_SEAT_USD[d.tour][seat]}`

  return (
    <div className="flex flex-1 flex-col">
      <div className="sticky top-[calc(3.25rem+env(safe-area-inset-top))] z-20 border-b border-(--c-border) bg-(--c-bg)/95 px-4 pt-3 pb-3 backdrop-blur">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[19px] font-extrabold text-(--c-primary)">{Y_STEPS[step - 1].title}</h2>
          <span className="shrink-0 text-[13px] font-semibold text-(--c-muted)">
            Шаг {step} из {Y_STEPS.length}
          </span>
        </div>
        <div className="mt-2.5 grid grid-cols-6 gap-1.5" aria-hidden>
          {Y_STEPS.map((s, i) => (
            <span key={s.id} className={`h-1.5 rounded-full ${i < step ? "bg-(--c-accent)" : "bg-(--c-bg-2)"}`} />
          ))}
        </div>
      </div>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          next()
        }}
        className="flex flex-1 flex-col"
      >
        <input type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" aria-hidden />
        <div className="flex-1 space-y-5 px-4 pt-5 pb-8">
          {stepId === "when" && (
            <>
              <div>
                <Label>Какой выход</Label>
                <div className="space-y-2.5">
                  {Y_TOURS.map((t) => (
                    <Choice
                      key={t.id}
                      active={d.tour === t.id}
                      onClick={() => set("tour", t.id)}
                      title={`${t.title} · ${t.time}`}
                      note={t.note}
                      price={`от $${Y_SEAT_USD[t.id].ocean}`}
                    />
                  ))}
                </div>
              </div>
              <div className="rounded-[8px] border border-(--c-border) bg-white px-4 py-3">
                <span className="text-[12px] font-bold tracking-[0.1em] text-(--c-primary-2) uppercase">Программа</span>
                <ul className="mt-1.5 space-y-1 text-[14.5px] leading-snug">
                  {Y_TOURS.find((t) => t.id === d.tour)!.program.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
              <Field id="date" label="Дата" error={err("date")}>
                <input id="y-date-in" type="date" min={today} value={d.date} onChange={(e) => set("date", e.target.value)} aria-invalid={!!err("date")} className={INPUT} />
              </Field>
              <p className="rounded-[6px] bg-white/70 px-3.5 py-3 text-[14px] leading-snug text-(--c-muted)">
                Если в этот день шторм и капитан отменит выход, перенесём на другой день или вернём деньги.
              </p>
            </>
          )}

          {stepId === "seat" && (
            <>
              <div className="space-y-2.5">
                {Y_SEATS.map((s) => (
                  <Choice
                    key={s.id}
                    active={d.seat === s.id}
                    onClick={() => set("seat", s.id)}
                    title={s.title}
                    note={s.note}
                    price={s.id === "whole" ? seatPrice(s.id) : `${seatPrice(s.id)}/чел`}
                  />
                ))}
              </div>
              <p className="rounded-[6px] bg-white/70 px-3.5 py-3 text-[14px] leading-snug text-(--c-muted)">
                {d.seat === "whole"
                  ? `Цена за всю яхту, до ${Y_WHOLE_MAX} гостей вместе с детьми. На борту только ваша компания.`
                  : "Дети до 4 лет бесплатно, с 4 до 11 лет за полцены. Буфет, пиво, лимонады, вода, снаряжение для снорклинга и фотограф уже в цене."}
              </p>
            </>
          )}

          {stepId === "who" && (
            <>
              <Counter
                id="adults"
                title="Взрослые"
                note="с 12 лет"
                value={d.adults}
                min={1}
                max={Y_MAX_PEOPLE}
                onChange={(v) => set("adults", v)}
              />
              <Counter id="kids" title="Дети 4-11 лет" note={d.seat === "whole" ? "входят в цену яхты" : "за полцены"} value={d.kids} min={0} max={Y_MAX_PEOPLE} onChange={(v) => set("kids", v)} />
              <Counter id="babies" title="Малыши до 4 лет" note="бесплатно" value={d.babies} min={0} max={Y_MAX_PEOPLE} onChange={(v) => set("babies", v)} />
              <Err text={err("adults")} />
              <div className="rounded-[8px] border border-(--c-border) bg-white px-4 py-3 text-[16px]">
                <Row label={`Всего гостей: ${guests}`} value={`$${q.seatsUsd}`} />
              </div>
              {d.seat !== "whole" && guests >= 6 && (
                <p className="rounded-[6px] bg-(--c-tint) px-3.5 py-3 text-[14px] leading-snug text-(--c-tint-ink)">
                  Вас {guests}: вся яхта Marmoris 68 на {Y_WHOLE_MAX} гостей стоит ${Y_WHOLE_USD[d.tour]}, и на борту не будет чужих людей.{" "}
                  <button type="button" onClick={() => set("seat", "whole")} className="font-bold underline underline-offset-2">
                    Выбрать всю яхту
                  </button>
                </p>
              )}
            </>
          )}

          {stepId === "pickup" && (
            <>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <Choice active={d.transfer} onClick={() => set("transfer", true)} title="Заберите из отеля" note="трансфер до причала и обратно" />
                <Choice active={!d.transfer} onClick={() => set("transfer", false)} title="Доберёмся сами" note="до порта Ан Тхой на юге" />
              </div>
              {d.transfer && (
                <>
                  <div className="grid grid-cols-[1fr_96px] gap-3">
                    <Field id="hotel" label="Отель" error={err("hotel")}>
                      <input
                        id="y-hotel-in"
                        value={d.hotel}
                        onChange={(e) => {
                          const hotel = e.target.value
                          setD((p) => ({ ...p, hotel, zone: p.zoneTouched ? p.zone : (guessYZone(hotel) ?? p.zone) }))
                          setErrors((x) => ({ ...x, hotel: "", zone: "" }))
                        }}
                        placeholder="Название отеля"
                        aria-invalid={!!err("hotel")}
                        className={INPUT}
                      />
                    </Field>
                    <Field id="room" label="Номер">
                      <input id="y-room-in" value={d.room} onChange={(e) => set("room", e.target.value)} placeholder="1205" inputMode="numeric" className={INPUT} />
                    </Field>
                  </div>
                  <div id="y-zone">
                    <Label>Район отеля</Label>
                    <div className="space-y-2.5">
                      {Y_ZONES.map((z) => {
                        const usd = yTransferUsd(z.id, guests, d.adults + d.kids)
                        return (
                          <Choice
                            key={z.id}
                            active={d.zone === z.id}
                            onClick={() => {
                              setD((p) => ({ ...p, zone: z.id, zoneTouched: true }))
                              setErrors((x) => ({ ...x, zone: "" }))
                            }}
                            title={z.label}
                            note={z.note}
                            price={usd === null ? "посчитаем" : usd === 0 ? "бесплатно" : `$${usd}`}
                          />
                        )
                      })}
                    </div>
                    <Err text={err("zone")} />
                    <p className="mt-2 text-[13px] text-(--c-muted)">Цена трансфера за всю компанию, туда и обратно. От 11 гостей бесплатно из любого района.</p>
                  </div>
                </>
              )}
            </>
          )}

          {stepId === "contact" && (
            <>
              <Field id="name" label="Ваше имя" error={err("name")}>
                <input
                  id="y-name-in"
                  value={d.name}
                  onChange={(e) => {
                    const name = e.target.value
                    setD((p) => ({ ...p, name, nameEn: p.nameEnTouched ? p.nameEn : toPassportLatin(name).toUpperCase() }))
                    setErrors((x) => ({ ...x, name: "", nameEn: "" }))
                  }}
                  placeholder="Иван Иванов"
                  autoComplete="name"
                  aria-invalid={!!err("name")}
                  className={INPUT}
                />
              </Field>
              <Field id="nameEn" label="Латиницей" hint="для списка гостей на яхте" error={err("nameEn")}>
                <input
                  id="y-nameEn-in"
                  value={d.nameEn}
                  onChange={(e) => setD((p) => ({ ...p, nameEn: e.target.value.toUpperCase(), nameEnTouched: e.target.value.trim() !== "" }))}
                  placeholder="IVAN IVANOV"
                  autoCapitalize="characters"
                  autoComplete="off"
                  aria-invalid={!!err("nameEn")}
                  className={`${INPUT} uppercase`}
                />
              </Field>
              <Field id="whatsapp" label="WhatsApp" hint="для связи" error={err("whatsapp")}>
                <div className="flex gap-2">
                  <select
                    aria-label="Код страны"
                    value={d.cc}
                    onChange={(e) => setD((p) => ({ ...p, cc: e.target.value, whatsapp: e.target.value === "+" ? p.phone : `${e.target.value} ${p.phone}` }))}
                    className={`${INPUT.replace("w-full", "")} w-[96px] shrink-0 px-2.5`}
                  >
                    {CODES.map((c) => (
                      <option key={c} value={c}>
                        {c === "+" ? "другой" : c}
                      </option>
                    ))}
                  </select>
                  <input
                    id="y-whatsapp-in"
                    value={d.phone}
                    onChange={(e) => {
                      const phone = e.target.value.replace(/[^\d\s()+-]/g, "").slice(0, 20)
                      setD((p) => ({ ...p, phone, whatsapp: p.cc === "+" ? phone : `${p.cc} ${phone}` }))
                      setErrors((x) => ({ ...x, whatsapp: "" }))
                    }}
                    placeholder={d.cc === "+7" ? "999 123-45-67" : "номер"}
                    inputMode="tel"
                    autoComplete="tel-national"
                    aria-invalid={!!err("whatsapp")}
                    className={`${INPUT} min-w-0`}
                  />
                </div>
              </Field>
              <Choice
                active={d.birthday}
                onClick={() => set("birthday", !d.birthday)}
                title="🎂 Отмечаем день рождения"
                note="торт и фотоуголок с шарами на борту бесплатно"
                square
              />
              <Field id="comment" label="Комментарий" hint="если нужно">
                <textarea
                  id="y-comment-in"
                  value={d.comment}
                  onChange={(e) => set("comment", e.target.value)}
                  rows={2}
                  placeholder="Вегетарианцы, коляска, хотим места рядом"
                  className="w-full rounded-[6px] border border-[#b6c4d6] bg-white px-3.5 py-3 text-[17px] outline-none focus:border-(--c-primary)"
                />
              </Field>
            </>
          )}

          {stepId === "check" && (
            <>
              <div className="divide-y divide-(--c-border) rounded-[8px] border border-(--c-border) bg-white">
                <Summary title="Когда" onEdit={() => go(1)}>
                  {d.date && yDateRu(d.date)} · {Y_TOURS.find((t) => t.id === d.tour)!.title}, {Y_TOURS.find((t) => t.id === d.tour)!.time}
                </Summary>
                <Summary title="Места" onEdit={() => go(2)}>
                  {Y_SEATS.find((s) => s.id === d.seat)!.title}
                </Summary>
                <Summary title="Гости" onEdit={() => go(3)}>
                  {d.adults} взр.{d.kids ? ` + ${d.kids} дет. 4-11` : ""}
                  {d.babies ? ` + ${d.babies} малыш.` : ""}
                </Summary>
                <Summary title="Трансфер" onEdit={() => go(4)}>
                  {d.transfer ? `${d.hotel}${d.room ? `, номер ${d.room}` : ""}` : "доберёмся сами"}
                </Summary>
                <Summary title="Контакты" onEdit={() => go(5)}>
                  {d.name} · {d.whatsapp}
                  {d.birthday ? " · день рождения 🎂" : ""}
                </Summary>
              </div>

              <div className="rounded-[8px] border border-(--c-border) bg-white px-4 py-3.5 text-[15px]" aria-live="polite">
                <Row label={d.seat === "whole" ? "Вся яхта" : "Места"} value={`$${q.seatsUsd}`} />
                {d.transfer && <Row label="Трансфер" value={q.transferUsd === null ? "посчитаем" : q.transferUsd === 0 ? "бесплатно" : `$${q.transferUsd}`} />}
                <div className="mt-2 flex items-baseline justify-between gap-3 border-t border-(--c-border) pt-2.5 text-[19px] font-extrabold">
                  <span>Итого</span>
                  <span className="tabular-nums">{q.totalUsd !== null ? `$${q.totalUsd}` : `$${q.seatsUsd} + трансфер`}</span>
                </div>
              </div>

              <div>
                <Label>Предоплата, чтобы закрепить места</Label>
                <div className="space-y-2.5">
                  <Choice
                    active={d.ruCard}
                    onClick={() => set("ruCard", true)}
                    title={`${yRub(q.prepayUsd)} ($${q.prepayUsd}) на российскую карту`}
                    note={q.cashUsd !== null ? `остальное $${q.cashUsd} на месте` : "остальное на месте"}
                  />
                  <Choice active={!d.ruCard} onClick={() => set("ruCard", false)} title="Нет российской карты" note="подскажем другой способ в WhatsApp" />
                </div>
                <p className="mt-2 text-[13px] leading-snug text-(--c-muted)">Реквизиты покажем сразу после отправки заявки.</p>
              </div>

              {status === "failed" && <Problem text="Не получилось отправить. Попробуйте ещё раз или напишите Виктору в WhatsApp." />}
              {status === "rate_limited" && <Problem text="Слишком много заявок подряд. Попробуйте позже или напишите в WhatsApp." />}
            </>
          )}
        </div>

        <Footer>
          <button type="button" onClick={() => window.history.back()} disabled={busy} className={BACK_BTN} aria-label="Назад">
            ←
          </button>
          <button type="submit" disabled={busy} className={PRIMARY_BTN}>
            {busy ? "Отправляем…" : stepId === "check" ? "Отправить заявку" : stepId === "who" ? `Далее · $${q.seatsUsd}` : "Далее"}
          </button>
        </Footer>
      </form>
    </div>
  )
}

// ---------- мелкие части ----------

const PRIMARY_BTN =
  "h-14 flex-1 rounded-[6px] bg-(--c-accent) px-5 text-[17px] font-extrabold text-white shadow-[0_6px_16px_rgb(232_137_43/0.35)] transition active:scale-[0.99] disabled:opacity-60"
const BACK_BTN =
  "h-14 w-14 shrink-0 rounded-[6px] border border-[#b6c4d6] bg-white text-[22px] font-bold text-(--c-primary) active:bg-(--c-bg-2) disabled:opacity-50"
const WA_BTN = "flex h-13 w-full items-center justify-center gap-2 rounded-[6px] bg-[#25d366] text-[16px] font-extrabold text-white"

function Footer({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-20 mt-auto border-t border-(--c-border) bg-(--c-bg)/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
      <div className="flex gap-2.5">{children}</div>
    </div>
  )
}

function Label({ children }: { children: React.ReactNode }) {
  return <span className="mb-2 block text-[15px] font-bold">{children}</span>
}

function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div id={`y-${id}`}>
      <label htmlFor={`y-${id}-in`} className="mb-1.5 block text-[15px] font-bold">
        {label} {hint && <span className="font-normal text-(--c-muted)">{hint}</span>}
      </label>
      {children}
      <Err text={error} />
    </div>
  )
}

function Choice({ active, onClick, title, note, price, square }: { active: boolean; onClick: () => void; title: string; note?: string; price?: string; square?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex w-full items-start gap-3 rounded-[6px] border px-3.5 py-3 text-left transition-colors ${
        active ? "border-(--c-primary) bg-[#eaf4f5] shadow-[inset_0_0_0_1px_var(--c-primary)]" : "border-[#b6c4d6] bg-white"
      }`}
    >
      <span
        className={`mt-0.5 flex size-5 shrink-0 items-center justify-center border-2 ${square ? "rounded-[4px]" : "rounded-full"} ${active ? "border-(--c-primary)" : "border-[#9fb0c4]"}`}
      >
        {active && (square ? <span className="text-[13px] leading-none font-black text-(--c-primary)">✓</span> : <span className="size-2.5 rounded-full bg-(--c-primary)" />)}
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-[16px] leading-tight">{title}</b>
        {note && <span className="mt-0.5 block text-[13.5px] leading-snug text-(--c-muted)">{note}</span>}
      </span>
      {price && <b className="shrink-0 text-[17px] text-(--c-primary) tabular-nums">{price}</b>}
    </button>
  )
}

function Counter({ id, title, note, value, min, max, onChange }: { id: string; title: string; note: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div id={`y-${id}`} className="flex items-center justify-between gap-3 rounded-[6px] border border-[#b6c4d6] bg-white px-4 py-3">
      <span className="text-[16px] font-bold">
        {title}
        <span className="block text-[13px] font-normal text-(--c-muted)">{note}</span>
      </span>
      <span className="flex shrink-0 items-center gap-2.5">
        <StepBtn label={`${title}: меньше`} disabled={value <= min} onClick={() => onChange(value - 1)}>
          −
        </StepBtn>
        <b className="w-7 text-center text-[21px] tabular-nums">{value}</b>
        <StepBtn label={`${title}: больше`} disabled={value >= max} onClick={() => onChange(value + 1)}>
          +
        </StepBtn>
      </span>
    </div>
  )
}

function StepBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="flex size-11 items-center justify-center rounded-[6px] bg-(--c-primary) text-[22px] leading-none font-bold text-white active:scale-95 disabled:opacity-35"
    >
      {children}
    </button>
  )
}

function Summary({ title, onEdit, children }: { title: string; onEdit: () => void; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <span className="block text-[12px] font-bold tracking-[0.1em] text-(--c-primary-2) uppercase">{title}</span>
        <p className="mt-0.5 text-[15px] leading-snug break-words">{children}</p>
      </div>
      <button type="button" onClick={onEdit} className="shrink-0 text-[14px] font-bold text-(--c-primary) underline underline-offset-2">
        Изменить
      </button>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="mt-1 flex items-baseline justify-between gap-3 first:mt-0">
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  )
}

function Err({ text }: { text?: string }) {
  return text ? <p className="mt-1.5 text-[14px] font-semibold text-[#b3402a]">{text}</p> : null
}

function Problem({ text }: { text: string }) {
  return <p className="rounded-[6px] bg-[#fbe4dc] px-4 py-3 text-[14px] font-semibold text-[#8a2f16]">{text}</p>
}
