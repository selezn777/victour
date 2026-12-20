"use client"

import { type Ref } from "react"
import { MessageCircleIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { formatTourTotal, formatUsd } from "@/lib/format"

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
      {/* 15.12 Виктор: «Написать» наплывала на цену - цена слева гибкая,
          «Написать» компактной круглой иконкой, главная кнопка одна. */}
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-2 py-2.5 min-[375px]:px-4">
        <div className="min-w-0 flex-1">
          <div className="font-heading text-lg leading-tight font-semibold text-primary min-[400px]:text-xl">
            {guestCount ? "" : "от "}
            {formatUsd(priceAdultUsd)}
            <span className="ml-1 font-sans text-xs font-normal text-foreground">/ чел.</span>
          </div>
          {guestCount && guestCount > 1 ? (
            <div className="text-xs text-muted-foreground">{formatTourTotal(priceAdultUsd, guestCount)}</div>
          ) : null}
        </div>
        <a
          href={WRITE_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Написать Виктору"
          title="Написать Виктору"
          className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-background/60 text-foreground transition-colors hover:bg-muted"
        >
          <MessageCircleIcon className="size-5" />
        </a>
        <Button type="button" size="lg" className="h-11 shrink-0 rounded-[3px] px-3 min-[400px]:px-5" onClick={onCtaClick}>
          {ctaLabel}
        </Button>
      </div>
    </div>
  )
}
