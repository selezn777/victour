"use client"
import { useState, useEffect } from "react"
import Link from "next/link"
import Image from "@/components/img"
import { LocationDetailSheet } from "./location-detail-sheet"
import { Enquiry } from "./enquiry"
import { TOUR_ABOUT } from "@/lib/tour-about"
import { formatUsd } from "@/lib/format"
import type { TourDetail } from "@/lib/site-data"
import { whatToBringFor } from "@/lib/what-to-bring"
import { sendGAEvent } from "@next/third-parties/google"
import { useCookieConsent } from "@/hooks/use-cookie-consent"
import { remember } from "@/lib/tour-source"
import { tourArea } from "@/lib/resorts"

export function TourBody({
  tour,
  count,
  pick,
  resort,
  chat,
}: {
  tour: TourDetail
  count: number
  pick: (n: number) => void
  resort: string | null
  chat: string
}) {
  const [index, open] = useState<number | null>(null)
  const [consent] = useCookieConsent()
  const { slug, itinerary, pricingTiers: tiers } = tour
  const stops = itinerary.filter((t) => t.photos.length)
  const price = tiers.find((t) => t.guestCount === count)?.priceAdultUsd
  const about = TOUR_ABOUT[slug]
  const times = tour.durationLabel.match(/\d{1,2}:\d\d/g)
  const yacht = slug === "phuquoc-yakhta"
  const island = tourArea(slug) === "phuquoc"
  const title = "font-heading text-xl leading-tight font-semibold sm:text-2xl"
  useEffect(() => {
    if (consent !== "accepted") return
    remember(new URLSearchParams(location.search), slug)
    sendGAEvent("event", "view_item", { items: [{ item_id: slug, item_name: tour.title }] })
  }, [consent, slug, tour.title])
  useEffect(() => {
    function close() {
      open(null)
    }
    window.addEventListener("popstate", close)
    return () => window.removeEventListener("popstate", close)
  }, [])
  function choose(n: number) {
    pick(n)
    const each = tiers.find((t) => t.guestCount === n)?.priceAdultUsd
    if (consent === "accepted" && each) {
      remember(undefined, slug + "/" + n + "/" + each * n)
      sendGAEvent("event", "calculate_tour", { tour: slug, guests: n, value: each * n, currency: "USD" })
    }
  }
  return (
    <>
      <section
        id="price"
        className="scroll-mt-3 rounded-2xl border border-emerald-300/20 bg-gradient-to-br from-emerald-900/70 to-emerald-950/40 p-4 sm:p-6"
      >
        <h2 className={title}>Сколько стоит поездка</h2>
        <p className="mt-2 text-sm leading-relaxed text-emerald-50/80">
          {yacht
            ? "Аренда всей яхты распределяется между гостями."
            : tiers.some((t) => t.priceAdultUsd !== tiers[0]?.priceAdultUsd)
              ? "Машина и гид только для вас. Расходы на них делятся между гостями."
              : "У этого тура единая цена за человека."}
        </p>
        {price != null ? (
          <>
            <div className="mt-4 flex items-center justify-between gap-2">
              <label htmlFor="party" className="font-semibold">
                Сколько вас?
              </label>
              <select
                id="party"
                value={count}
                onChange={(e) => choose(Number(e.target.value))}
                className="min-h-11 rounded-xl border border-emerald-300/40 bg-emerald-950 px-3 text-base font-bold text-white"
              >
                {tiers.map((t) => (
                  <option key={t.guestCount} value={t.guestCount}>
                    {t.guestCount} чел.
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-3 grid grid-cols-[24%_38%_38%] px-3 text-xs text-emerald-100/80">
              <span>Гости</span>
              <span>За человека</span>
              <span className="text-right">За всех</span>
            </div>
            <div aria-live="polite" className="mt-1 space-y-1">
              {tiers
                .filter((t, i) => i < 3 || t.guestCount === count)
                .map((t) => (
                  <button
                    key={t.guestCount}
                    type="button"
                    aria-pressed={t.guestCount === count}
                    onClick={() => choose(t.guestCount)}
                    className="grid min-h-11 w-full grid-cols-[24%_38%_38%] items-center rounded-lg bg-white/5 px-3 text-left text-base tabular-nums aria-pressed:bg-emerald-200 aria-pressed:font-bold aria-pressed:text-emerald-950"
                  >
                    <span>
                      {t.guestCount}
                      {t.guestCount === count ? " ✓" : ""}
                    </span>
                    <span>{formatUsd(t.priceAdultUsd)}</span>
                    <span className="text-right">{formatUsd(t.priceAdultUsd * t.guestCount)}</span>
                  </button>
                ))}
            </div>
            <p className="mt-3 text-sm text-emerald-50/80">
              Расчёт по взрослому тарифу. Если с вами дети, уточним возраст и пересчитаем.
              {resort === "kamran" && !island ? " Выезд из Камрани учтён." : ""}{" "}
              <a href="#included" className="underline underline-offset-2">
                Что входит?
              </a>
            </p>
            <Enquiry slug={slug} guests={count} total={price * count} chat={chat} resort={resort} />
          </>
        ) : (
          <a className="block py-4 underline" href={chat}>
            Уточнить цену у Виктора
          </a>
        )}
        <a
          href="#booking"
          className="mt-3 block text-center text-sm font-medium text-emerald-200 underline underline-offset-4"
        >
          Уже выбрали день? Открыть календарь
        </a>
      </section>
      <section id="route" className="mt-9 scroll-mt-3">
        <h2 className={title}>Маршрут</h2>
        <p className="mt-2 text-sm text-amber-200">{tour.durationLabel} · Время уточним по отелю</p>
        <ol className="mt-5">
          {itinerary.map((stop, i) => (
            <li
              data-stop
              key={i}
              className="relative ml-4 border-l border-emerald-300/30 pb-6 pl-7 last:border-transparent"
            >
              {tour.durationDays > 1 && itinerary[i - 1]?.day !== stop.day && (
                <div className="mb-2 text-sm font-semibold text-amber-200">День {stop.day}</div>
              )}
              <span className="absolute -left-4 flex size-8 items-center justify-center rounded-full bg-emerald-200 text-sm font-bold text-emerald-950">
                {i + 1}
              </span>
              <h3 className="pt-1 text-lg leading-tight font-semibold">{stop.title}</h3>
              <p className="mt-2 leading-relaxed text-emerald-50/80">{stop.description}</p>
              {stop.photos.length > 0 && (
                <button
                  aria-label={"Фото — " + stop.title}
                  onClick={() => {
                    history.pushState({ ...history.state, vtStop: true }, "")
                    open(stops.indexOf(stop))
                  }}
                  className="relative mt-3 block h-36 w-full overflow-hidden rounded-xl bg-card sm:h-52"
                >
                  <Image
                    src={stop.photos[0]}
                    alt={stop.title}
                    fill
                    sizes="(max-width:640px) 92vw, 600px"
                    className="object-cover"
                  />
                  <span className="absolute right-2 bottom-2 rounded-full bg-black/65 px-3 py-1 text-sm font-medium text-white">
                    Фото · {stop.photos.length} ↗
                  </span>
                </button>
              )}
            </li>
          ))}
        </ol>
        {times?.length === 2 && (
          <div className="border-t border-white/10 py-3 text-sm text-amber-200">
            Начало около {times[0]} · Окончание около {times[1]}
          </div>
        )}
        {index !== null && (
          <LocationDetailSheet
            stops={stops}
            index={index}
            onIndexChange={open}
            open
            onOpenChange={(v) => {
              if (!v) {
                open(null)
                if (history.state?.vtStop) history.back()
              }
            }}
          />
        )}
      </section>
      <section id="included" className="mt-5 scroll-mt-3 rounded-2xl border border-white/10 bg-card p-5">
        {[
          { label: "Включено", items: tour.includes },
          { label: "Оплачивается отдельно", items: tour.excludes },
        ].map(
          ({ label, items }, i) =>
            items.length > 0 && (
              <div className={i ? "mt-5 border-t border-white/10 pt-5" : ""} key={label}>
                <h2 className={title}>{label}</h2>
                <ul className="mt-3 space-y-2">
                  {items.map((t, n) => (
                    <li className="flex gap-2 text-[15px] leading-relaxed" key={n}>
                      <span className={i ? "text-amber-200" : "text-emerald-300"}>{i ? "+" : "✓"}</span>
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            ),
        )}
        <details className="mt-5 border-t border-white/10 pt-4">
          <summary className="cursor-pointer font-semibold">Что взять с собой</summary>
          <ul className="mt-3 list-disc space-y-2 pl-4 text-sm">
            {whatToBringFor(slug).map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </details>
        {about && (
          <details className="mt-4 border-t border-white/10 pt-4">
            <summary className="cursor-pointer font-semibold">Кому подойдёт тур</summary>
            <p className="mt-3">{about.lead}</p>
            {about.blocks.map((b) => (
              <p key={b.h} className="mt-3 text-sm">
                <b>{b.h}</b> {b.p}
              </p>
            ))}
          </details>
        )}
      </section>
      {island && (
        <Link
          href="/vip"
          className="mt-5 flex justify-between gap-3 rounded-2xl border border-amber-200/35 bg-amber-100/5 p-4 font-medium text-amber-200"
        >
          VIP на Фукуоке · Программа под вас <span>↗</span>
        </Link>
      )}
    </>
  )
}
