"use client"

import { useRef, useState } from "react"
import type { Swiper as SwiperType } from "swiper/types"
import { TourCard } from "@/components/tour-card"
import { SlideDeck } from "@/components/slide-deck"
import { TourFilmstrip, TourGridButton } from "@/components/tour-catalog-nav"
import type { CatalogTour } from "@/lib/site-data"
import { ResortPicker } from "@/components/resort-switcher"
import { useResort } from "@/hooks/use-resort"
import { resortById, resortSurchargePerPersonUsd, tourArea } from "@/lib/resorts"

const STORAGE_KEY = "tour-catalog:index"

export function TourCatalog({ tours: allTours }: { tours: CatalogTour[] }) {
  const swiperRef = useRef<SwiperType | null>(null)
  const [active, setActive] = useState(0)
  const [resort] = useResort()
  const area = resortById(resort)?.area ?? null

  // Курорт ещё не выбран — сначала спрашиваем, потом показываем туры.
  if (area == null) {
    return <ResortPicker className="h-[calc(100dvh-var(--site-header-h))]" />
  }

  const tours = allTours
    .filter((t) => tourArea(t.slug) === area)
    .map((t) => ({
      ...t,
      priceFromUsd: t.priceFromUsd + resortSurchargePerPersonUsd(resort, t.slug, t.priceFromGuests),
      priceSmallUsd: t.priceSmallUsd + resortSurchargePerPersonUsd(resort, t.slug, t.priceSmallGuests),
    }))
  const storageKey = `${STORAGE_KEY}:${area}`

  if (tours.length === 0) return null

  return (
    // Ни заголовка, ни поиска/избранного, ни боковых отступов, ни
    // ограничения ширины — Виктор явно сказал "это не во весь экран":
    // карточка должна быть впритык под хедером и во всю ширину экрана,
    // без полей по бокам. Высота — var(--site-header-h) (реальная высота
    // SiteHeader, измеренная ResizeObserver'ом там же — см. комментарий в
    // slide-deck.tsx, тот же приём вместо hardcoded rem) — dvh, не svh, см.
    // комментарий в slide-deck.tsx про прижатый к верху контент на
    // реальных телефонах. Переключение между турами — вбок (не вниз, как
    // на главной): переплёт снизу горизонтальным рядом точек, а не сверху
    // слева книжным столбиком.
    //
    // Виктор: "тот тур, который смотрел последним в выборе туров — там
    // всегда нужно возвращаться на тот тур, который изучали последним" —
    // в отличие от страницы самого тура (см. tour-page-client.tsx), тут
    // восстановление ВСЕГДА, а не только при возврате назад: это каталог
    // карточек-превью, а не многослайдовая страница с собственной
    // вложенной навигацией, потерять место в нём при любом возврате сюда
    // (с главной, из тура, откуда угодно) одинаково нежелательно.
    <section id="catalog" className="relative">
      <SlideDeck
        key={area}
        className="h-[calc(100dvh-var(--site-header-h))] w-full"
        direction="horizontal"
        // 02.12: точки заменены полосой мини-фото и сеткой «Все туры» (tour-catalog-nav.tsx)
        paginationPosition="none"
        onSwiper={(swiper) => {
          swiperRef.current = swiper
          const saved = sessionStorage.getItem(storageKey)
          if (saved != null) {
            swiper.slideTo(Number(saved), 0)
          }
          setActive(swiper.activeIndex)
        }}
        onSlideChange={(index) => {
          sessionStorage.setItem(storageKey, String(index))
          setActive(index)
        }}
        slides={tours.map((tour, i) => (
          <TourCard key={tour.slug} tour={tour} fill position={{ index: i + 1, total: tours.length }} />
        ))}
      />
      <TourGridButton initialOpen tours={tours} onPick={(i) => swiperRef.current?.slideTo(i, 0)} />
      <TourFilmstrip tours={tours} active={active} onPick={(i) => swiperRef.current?.slideTo(i)} />
    </section>
  )
}
