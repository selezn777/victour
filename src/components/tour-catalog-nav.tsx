"use client"

import { useEffect, useRef, useState } from "react"
import { LayoutGridIcon, XIcon } from "lucide-react"
import Image from "@/components/img"
import { cn } from "@/lib/utils"
import { formatUsd } from "@/lib/format"
import type { CatalogTour } from "@/lib/site-data"

/**
 * 02.12: туров стало много, ряд точек под каруселью перестал работать -
 * непонятно, где ты и что дальше, до нужного тура долго листать.
 * Карусель осталась, но к ней добавлены два способа прыгнуть сразу:
 * - полоса мини-фото внизу (текущий тур подсвечен и всегда по центру);
 * - кнопка «Все туры» сверху слева: сетка всех туров на весь экран.
 */
export function TourFilmstrip({
  tours,
  active,
  onPick,
}: {
  tours: CatalogTour[]
  active: number
  onPick: (index: number) => void
}) {
  const stripRef = useRef<HTMLDivElement>(null)

  // Текущий тур держим по центру полосы.
  useEffect(() => {
    const strip = stripRef.current
    const el = strip?.children[active] as HTMLElement | undefined
    if (!strip || !el) return
    strip.scrollTo({ left: el.offsetLeft - strip.clientWidth / 2 + el.clientWidth / 2, behavior: "smooth" })
  }, [active])

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/60 to-transparent pt-3 pb-2">
      <div
        ref={stripRef}
        // touch-pan-x + stopPropagation: свайп по полосе листает саму полосу, а не карусель
        onTouchStart={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        className="pointer-events-auto mx-auto flex w-fit max-w-full touch-pan-x gap-1.5 overflow-x-auto px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {tours.map((t, i) => (
          <button
            key={t.slug}
            type="button"
            onClick={() => onPick(i)}
            aria-label={t.title}
            aria-current={i === active}
            className={cn(
              "relative h-11 w-16 shrink-0 overflow-hidden rounded-md transition-[opacity,box-shadow] duration-200",
              i === active ? "opacity-100 ring-2 ring-white" : "opacity-60 ring-1 ring-white/20",
            )}
          >
            {t.heroImageUrl && <Image src={t.heroImageUrl} alt="" fill sizes="64px" className="object-cover" />}
          </button>
        ))}
      </div>
    </div>
  )
}

export function TourGridButton({
  tours,
  onPick,
  initialOpen = false,
}: {
  tours: CatalogTour[]
  onPick: (index: number) => void
  /** Виктор 02.12: при входе в «Туры» сначала полотно всех туров, карусель - после выбора */
  initialOpen?: boolean
}) {
  const [open, setOpen] = useState(initialOpen)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false)
    window.addEventListener("keydown", onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      window.removeEventListener("keydown", onKey)
      document.body.style.overflow = prev
    }
  }, [open])

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="absolute top-3 left-3 z-20 flex h-9 items-center gap-1.5 rounded-[3px] border border-white/15 bg-black/45 px-3.5 text-sm font-semibold text-white shadow-lg backdrop-blur-md active:scale-95"
      >
        <LayoutGridIcon className="size-4" />
        Все туры
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Все туры"
          // под шапкой сайта (z-40), чтобы меню и логотип оставались видны
          className="fixed inset-x-0 top-(--site-header-h) bottom-0 z-30 flex flex-col bg-background"
        >
          <div className="flex items-center justify-between border-b px-4 py-3">
            <span className="font-heading text-lg font-semibold">Все туры · {tours.length}</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Закрыть"
              className="flex size-9 items-center justify-center rounded-full bg-muted active:scale-95"
            >
              <XIcon className="size-5" />
            </button>
          </div>
          <div className="grid flex-1 auto-rows-min grid-cols-2 gap-2.5 overflow-y-auto overscroll-contain p-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {tours.map((t, i) => (
              <button
                key={t.slug}
                type="button"
                onClick={() => {
                  onPick(i)
                  setOpen(false)
                }}
                className="group relative aspect-4/5 overflow-hidden rounded-xl bg-muted text-left active:scale-[0.98]"
              >
                {t.heroImageUrl && (
                  <Image
                    src={t.heroImageUrl}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                    className="object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-2.5 text-white">
                  <div className="line-clamp-2 text-sm leading-tight font-semibold">{t.title}</div>
                  <div className="mt-1 text-xs text-white/80">от {formatUsd(t.priceFromUsd)}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
