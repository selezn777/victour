"use client"

import Image from "@/components/img"
import Link from "next/link"
import { CheckIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { formatTourTotal, formatUsd } from "@/lib/format"
import { usePackage } from "@/hooks/use-package"
import type { CatalogTour } from "@/lib/site-data"
import { RatingBadge } from "@/components/rating-badge"

/** Бестселлеры: звезда и плашка на карточке в каталоге (Виктор 14.11: Юг 2.0 продаём в первую очередь) */
const BESTSELLERS = new Set(["phuquoc-yug2"])

export function TourCard({
  tour,
  fill,
  position,
}: {
  tour: CatalogTour
  /** Номер карточки в каталоге: «3 из 9» в правом верхнем углу */
  position?: { index: number; total: number }
  /** Заполнить родителя целиком вместо фиксированного aspect-3/4 — для
   * использования внутри слайда с уже заданной высотой (см. TourCatalog). */
  fill?: boolean
}) {
  // Раньше тут было быстрое добавление в заявку прямо из каталога (тур
  // без даты, донастройка потом) — Виктор убрал: добавить в заявку теперь
  // можно только со страницы тура, с обязательной датой. Галочка тут —
  // ЧИСТЫЙ статус "уже в заявке", не кнопка: Виктор — "если на неё
  // нажать, она пропадает, а не должна, она не связана с добавлением
  // тура" — убрать из заявки теперь можно только на /request.
  const { items } = usePackage()
  const inPackage = items.some((i) => i.tourSlug === tour.slug)

  return (
    <article
      className={cn(
        "group relative overflow-hidden bg-muted",
        fill ? "h-full w-full" : "aspect-3/4 rounded-2xl",
      )}
    >
      {/* Виктор: раньше вся карточка была одной большой ссылкой — тур
          "неприемлемо" открывался тапом в любом месте карточки. Теперь тур
          открывается ТОЛЬКО по кнопке "Программа тура" ниже — тут обычный
          div, а не Link. */}
      <div className="absolute inset-0">
        {/* Один статичный кадр — Виктор попросил убрать внутреннюю карусель
            фото на карточке совсем ("переключение убираем"), сам выберет,
            какое единственное фото ставить на каждый тур. */}
        {tour.heroImageUrl && (
          <Image
            src={tour.heroImageUrl}
            alt={tour.title}
            fill
            priority
            sizes="(min-width: 1024px) 380px, (min-width: 640px) 45vw, 100vw"
            className="object-cover transition-transform duration-500 group-hover:scale-110"
          />
        )}
        {/* На весь экран (fill) — затемнение мягче: Виктор попросил убрать
            почти совсем, но оставить чуть-чуть для контраста текста. */}
        <div
          className={cn(
            "pointer-events-none absolute inset-0 z-10 bg-gradient-to-t to-transparent",
            fill ? "from-black/40 via-transparent" : "from-black/95 via-black/20",
          )}
        />

        {/* На весь экран (fill) — отступ снизу увеличен: под карточкой теперь
            горизонтальный ряд точек-переключателя между турами, текст не
            должен на него наезжать. */}
        {/* Виктор 2026-11-09: на весь экран текст "плохо видно" и
            "перекрывает полфотки" - теперь компактная матовая плашка внизу
            (размытие + затемнение под самим текстом, а не градиент на
            полкадра): заголовок, описание в 2 строки, цена и кнопка. Фото
            выше плашки остаётся чистым. */}
        <div
          className={cn(
            "absolute inset-x-0 bottom-0 z-10 flex flex-col text-white",
            fill
              ? "mx-3 mb-[76px] gap-1.5 rounded-xl border border-white/10 bg-black/55 px-4 pt-3.5 pb-3.5 shadow-2xl backdrop-blur-md"
              : "gap-2 px-5 pt-5 pb-6",
          )}
        >
          <div className="flex flex-wrap items-center gap-2">
            {BESTSELLERS.has(tour.slug) && (
              <span className="rounded-[3px] bg-amber-400 px-2.5 py-0.5 text-xs font-bold tracking-wide text-zinc-900 uppercase shadow">
                ★ Бестселлер
              </span>
            )}
            <span className="text-xs tracking-wide text-white/70 uppercase">{tour.durationLabel}</span>
            <RatingBadge rating={tour.rating} count={tour.reviewCount} className="text-xs text-white" />
          </div>
          <h3
            className={cn(
              "font-heading leading-tight font-semibold",
              fill ? "text-2xl" : "text-2xl",
            )}
          >
            {tour.title}
          </h3>
          {/* На весь экран (fill) — без обрезки, Виктор хотел видеть описание
              полностью, не line-clamp-2 как в компактной сетке. */}
          <p className={cn("text-white/85", fill ? "line-clamp-2 text-sm leading-snug" : "line-clamp-2 text-sm")}>
            {tour.shortDescription}
          </p>

          <div className={cn("flex flex-wrap items-center justify-between gap-2 border-t border-white/15", fill ? "mt-1 pt-2.5" : "mt-2 pt-3")}>
            <span className="flex flex-col text-sm">
              <b className="text-primary">{formatUsd(tour.priceSmallUsd)} за человека</b>
              {tour.priceSmallGuests > 1 && (
                <span className="text-xs text-white/85">{formatTourTotal(tour.priceSmallUsd, tour.priceSmallGuests)}</span>
              )}
            </span>
            {/* Виктор: была мелкая обводка-пилюля, просил крупнее и
                "серебристо" — заметная кнопка с нажимаемым эффектом
                (active:scale), единственный тап-таргет, ведущий на тур.
                Потом ещё раз попросил "ещё больше" — увеличил паддинги и
                шрифт дальше (px-4→px-6, py-2→py-3, text-sm→text-base).
                Затем: "больше похоже на кнопку" — объёмный нижний край,
                при нажатии кнопка опускается на него (как физическая). */}
            <Link
              href={`/tours/${tour.slug}`}
              className="flex items-center gap-1.5 rounded-[3px] bg-gradient-to-b from-white to-zinc-300 px-3 py-2.5 text-sm font-semibold text-zinc-900 shadow-[0_4px_0_#71717a,0_8px_16px_rgb(0_0_0/0.35)] ring-1 ring-white/70 transition-[transform,box-shadow] duration-100 active:translate-y-[4px] active:shadow-[0_0_0_#71717a,0_2px_4px_rgb(0_0_0/0.3)]"
            >
              Подробнее
              <span aria-hidden>→</span>
            </Link>
          </div>
        </div>
      </div>

      {(inPackage || position) && (
        <div className="absolute top-3 right-3 z-10 flex items-center gap-2">
          {inPackage && (
            <div
              role="status"
              aria-label="Тур уже в заявке"
              className="flex size-9 items-center justify-center rounded-md bg-primary text-primary-foreground backdrop-blur-sm"
            >
              <CheckIcon className="size-4" />
            </div>
          )}
          {/* Виктор 14.11: «1 из 9» в углу, чтобы при листании было понятно, сколько туров и где ты */}
          {position && (
            <span
              aria-label={`Тур ${position.index} из ${position.total}`}
              className="flex h-9 items-center rounded-[3px] border border-white/15 bg-black/45 px-3.5 text-sm font-semibold text-white tabular-nums shadow-lg backdrop-blur-md"
            >
              {position.index}
              <span className="px-1 text-white/55">из</span>
              {position.total}
            </span>
          )}
        </div>
      )}
    </article>
  )
}
