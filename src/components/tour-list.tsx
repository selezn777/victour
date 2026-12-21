"use client"

import Image from "@/components/img"
import Link from "next/link"
import { formatTourTotal, formatUsd } from "@/lib/format"
import type { CatalogTour } from "@/lib/site-data"
import { RatingBadge } from "@/components/rating-badge"
import { useResort } from "@/hooks/use-resort"
import { resortById, resortSurchargePerPersonUsd, tourArea } from "@/lib/resorts"

// Виктор 15.12: каталог без промежуточного экрана - карточки по одной в ряд,
// почти квадратные, тап по карточке сразу открывает тур. Больше листания,
// меньше кнопок. На широком экране 2-3 колонки, чтобы не растягивать фото.

const BESTSELLERS = new Set(["phuquoc-yug2"])

export function TourList({ tours: allTours }: { tours: CatalogTour[] }) {
  const [resort] = useResort()
  const area = resortById(resort)?.area ?? null
  const tours = allTours.filter((t) => area == null || tourArea(t.slug) === area)

  return (
    <section className="mx-auto w-full max-w-6xl px-4 pt-5 pb-14 sm:px-6">
      <h1 className="font-heading text-2xl font-semibold sm:text-3xl">{area==="nyachang"?"Туры из Нячанга":area==="phuquoc"?"Туры по Фукуоку":"Индивидуальные туры"}</h1>
      <p className="mt-1 text-sm text-muted-foreground">Выберите тур и число гостей. Сразу покажем цену за всех, включённые билеты и возможные доплаты.</p>
      {area!=="nyachang"&&<Link href="/vip" className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-amber-200/30 bg-amber-100/5 px-4 py-3 text-sm font-semibold text-amber-200">VIP на Фукуоке · Яхта, сафари, Hilton <span>↗</span></Link>}

      <ul className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {tours.map((t, i) => {
          const perPerson = t.priceSmallUsd + resortSurchargePerPersonUsd(resort, t.slug, t.priceSmallGuests)
          return (
            <li key={t.slug}>
              <Link
                href={`/tours/${t.slug}`}
                className="group block overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm transition-transform active:scale-[0.99]"
              >
                <div className="relative aspect-[5/4] overflow-hidden bg-muted">
                  {t.heroImageUrl && (
                    <Image
                      src={t.heroImageUrl}
                      alt={t.title}
                      fill
                      priority={i < 2}
                      sizes="(min-width: 1024px) 380px, (min-width: 640px) 45vw, 100vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute top-3 left-3 flex flex-wrap gap-2">
                    {BESTSELLERS.has(t.slug) && (
                      <span className="rounded-[3px] bg-amber-400 px-2.5 py-0.5 text-xs font-bold tracking-wide text-zinc-900 uppercase shadow">
                        ★ Бестселлер
                      </span>
                    )}
                    <span className="rounded-[3px] bg-black/55 px-2.5 py-0.5 text-xs text-white backdrop-blur-sm">{t.durationLabel}</span>
                  </div>
                </div>
                <div className="flex flex-col gap-1.5 px-4 pt-3.5 pb-4">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-heading text-xl leading-tight font-semibold">{t.title}</h2>
                    <RatingBadge rating={t.rating} count={t.reviewCount} className="mt-1 shrink-0 text-xs" />
                  </div>
                  <p className="line-clamp-2 text-sm leading-snug text-muted-foreground">{t.shortDescription}</p>
                  <div className="mt-2 flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
                    <span className="flex flex-col gap-0.5 leading-tight">
                      <span className="whitespace-nowrap">
                        <b className="font-heading text-xl text-primary">{formatUsd(perPerson)}</b>
                        <span className="ml-1.5 text-sm">за человека</span>
                      </span>
                      {t.priceSmallGuests > 1 && (
                        <span className="text-sm text-muted-foreground">{formatTourTotal(perPerson, t.priceSmallGuests)}</span>
                      )}
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-primary">Подробнее →</span>
                  </div>
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
