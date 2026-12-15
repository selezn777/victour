"use client"

import { type Ref } from "react"
import { Button, buttonVariants } from "@/components/ui/button"
import { formatUsd } from "@/lib/format"

// Сквозная нижняя плашка на странице тура — видна на ЛЮБОМ слайде колоды
// (не только у брони, как раньше была TourStickyCta): цена за человека +
// кнопка, ведёт к слайду брони. Гости/дата настраиваются на самом слайде
// брони (см. TourBookingSlide) — Виктор попросил вернуть их туда, отдельный
// степпер здесь оказался неудобным.
// Директ Instagram Виктора: там автоответ и вся переписка с гостями.
const WRITE_URL = "https://ig.me/m/viktor_vietnam"

export function TourBottomBar({
  priceAdultUsd,
  guestCount,
  ctaLabel,
  onCtaClick,
  barRef,
  hidden,
}: {
  priceAdultUsd: number
  /** Цена на этот состав (без «от»): гостей меняют на слайде брони. */
  guestCount?: number
  ctaLabel: string
  onCtaClick: () => void
  /** Для useBottomBarHeightVar — плашка fixed, из потока не вычитается сама. */
  barRef?: Ref<HTMLDivElement>
  /** opacity, не unmount/display:none — иначе useBottomBarHeightVar теряет
   * элемент и высота на сайте не пересчитывается (см. вызов в
   * tour-page-client.tsx). Плюс invisible (visibility:hidden): на
   * некоторых мобильных браузерах backdrop-blur не всегда гаснет вместе
   * с opacity (свой compositing-слой) — оставался виден чёрный
   * блюр-фон при невидимой кнопке внутри него. */
  hidden?: boolean
}) {
  return (
    <div
      ref={barRef}
      aria-hidden={hidden}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur transition-opacity supports-backdrop-filter:bg-card/80 ${
        hidden ? "invisible pointer-events-none opacity-0" : ""
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <div className="font-heading text-lg leading-tight font-semibold whitespace-nowrap text-primary">
            {guestCount ? "" : "от "}
            {formatUsd(priceAdultUsd)}
            <span className="ml-1 font-sans text-xs font-normal text-muted-foreground">с чел.</span>
          </div>
          <div className="text-xs whitespace-nowrap text-muted-foreground">
            {guestCount ? `если вас ${guestCount}` : "цена за человека"}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <a
            href={WRITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "outline", size: "lg", className: "px-3 sm:px-4" })}
          >
            Написать
          </a>
          <Button type="button" size="lg" className="px-3 sm:px-4" onClick={onCtaClick}>
            {ctaLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
