"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import type { ItineraryItem } from "@/lib/site-data"
import { splitHighlights } from "@/lib/itinerary-highlights"
import { LocationDetailSheet } from "@/components/tour/location-detail-sheet"
import styles from "./route-items.module.css"
import { useVanOnRoad, VanShape } from "@/components/van-on-road"

// Триггерные слова (капибары, дракон, золотая башня и т.д.) — ярким акцентным
// цветом прямо в тексте (Виктор: "тригерные туристические слова где ярким
// выделить"), список см. lib/itinerary-highlights.
function HighlightedText({ text }: { text: string }) {
  return (
    <>
      {splitHighlights(text).map((part, i) =>
        part.highlighted ? (
          <span key={i} className="font-semibold text-primary">
            {part.text}
          </span>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  )
}

// Слайд "Маршрут" в колоде тура — один день на слайд. Раньше двухдневные
// туры (Далат) делили ОДИН слайд пополам по вертикали (день 1 слева, день
// 2 справа, grid-cols-2) — на телефоне половина ширины экрана оказалась
// слишком узкой: длинные пункты ("Старый железнодорожный вокзал Далата")
// обрезались (Виктор со скриншотом: "не влез маршрут"). Решение Виктора —
// не ужимать колонки, а сделать день 1 и день 2 отдельными слайдами
// колоды, каждый на всю ширину (см. tour-page-client.tsx, который теперь
// рендерит по одному TourItinerarySlide на день).
export function TourItinerarySlide({
  itinerary,
  day,
  dayLabel,
}: {
  itinerary: ItineraryItem[]
  day: number
  /** Заголовок вида "День 1" — показывается только у многодневных туров,
   * где маршрут разбит на несколько слайдов. */
  dayLabel?: string
}) {
  return (
    <div className="flex h-full w-full flex-col overflow-hidden px-4 pt-5 pb-[calc(1rem+var(--tour-bottom-bar-h))] sm:px-11 [@media(max-height:540px)]:pt-2 [@media(max-height:540px)]:pb-[calc(0.5rem+var(--tour-bottom-bar-h))]">
      <h2 className="text-center font-heading text-2xl leading-[1.15] font-semibold sm:text-4xl">
        Маршрут{dayLabel && <span className="text-primary"> — {dayLabel}</span>}
      </h2>

      <div className="mt-4 min-h-0 w-full flex-1 sm:mx-auto sm:max-w-2xl sm:px-4 [@media(max-height:540px)]:mt-2">
        <DayList itinerary={itinerary} day={day} />
      </div>
    </div>
  )
}

// Ширина колонки с дорогой и размах изгибов серпантина (px).
const ROAD_COL_W = 48
const ROAD_SWING = 17

function DayList({ itinerary, day }: { itinerary: ItineraryItem[]; day: number }) {
  // Виктор: у каждой локации маршрута — кликабельная кнопка "фото", по
  // которой открывается доп. страница с фото этой локации и описанием
  // (LocationDetailSheet), с кнопкой назад. Кнопка показывается только у
  // локаций, для которых реально есть фото — недоделанная кнопка "в
  // никуда" хуже, чем её отсутствие; остальные локации получат кнопку,
  // когда для них добавят фото (см. лог задачи).
  // openIndex - индекс в stops: все места тура с фото (все дни подряд),
  // чтобы в попапе листать маршрут целиком, не закрывая его.
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const dayItems = itinerary.filter((i) => i.day === day)
  const stops = itinerary.filter((i) => i.photos.length > 0)

  // На низком экране делим длинный маршрут на части внутри дня.
  // Измеряем постоянный контейнер вместе с навигацией, чтобы при её
  // появлении высота не пересчитывалась циклически.
  const areaRef = useRef<HTMLDivElement>(null)
  const [areaHeight, setAreaHeight] = useState(0)
  const [firstStop, setFirstStop] = useState(0)
  useLayoutEffect(() => {
    const area = areaRef.current
    if (!area) return
    const resize = () => setAreaHeight(area.clientHeight)
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(area)
    return () => observer.disconnect()
  }, [])

  const count = dayItems.length
  const rowHeight = 44
  const gap = 6
  const navHeight = 44
  const needsPages = areaHeight > 0 && count * (rowHeight + gap) - gap > areaHeight
  const capacity = Math.max(1, Math.floor((areaHeight - navHeight + gap) / (rowHeight + gap)))
  const pages = needsPages ? Math.ceil(count / capacity) : 1
  const pageSize = Math.max(1, Math.ceil(count / pages))
  const page = Math.min(pages - 1, Math.floor(firstStop / pageSize))
  const start = page * pageSize
  const visible = dayItems.slice(start, start + pageSize)

  // Дорога: от верха через центр каждой точки к низу, между соседними
  // точками - S-изгиб то влево, то вправо (серпантин), как дорога на
  // главной. Центры меряются у уже разложенных flexbox'ом <li>.
  const wrapRef = useRef<HTMLDivElement>(null)
  const roadRef = useRef<SVGPathElement>(null)
  const vanRef = useRef<SVGGElement>(null)
  const [road, setRoad] = useState<{ d: string; h: number }>({ d: "", h: 0 })
  useLayoutEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const build = () => {
      const h = wrap.clientHeight
      const top = wrap.getBoundingClientRect().top
      const ys = [...wrap.querySelectorAll<HTMLElement>("[data-stop]")].map((li) => {
        const r = li.getBoundingClientRect()
        return r.top - top + r.height / 2
      })
      if (!h || ys.length === 0) return
      const c = (ROAD_COL_W - 8) / 2
      const pts = [0, ...ys, h]
      let d = `M${c},0`
      for (let i = 1; i < pts.length; i++) {
        const y0 = pts[i - 1]
        const y1 = pts[i]
        const k = (y1 - y0) / 3
        const x = c + (i % 2 ? ROAD_SWING : -ROAD_SWING)
        d += ` C${x},${(y0 + k).toFixed(1)} ${x},${(y1 - k).toFixed(1)} ${c},${y1.toFixed(1)}`
      }
      setRoad((prev) => (prev.d === d && prev.h === h ? prev : { d, h }))
    }
    build()
    const ro = new ResizeObserver(build)
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [visible.length])
  useVanOnRoad(roadRef, vanRef, { durationMs: 7000 + visible.length * 1500, scale: 2, pathKey: road.d })

  const isOpen = openIndex != null
  useEffect(() => {
    if (!isOpen) return
    function onPopState() {
      setOpenIndex(null)
    }
    window.history.pushState({ locationSheetOpen: true }, "")
    window.addEventListener("popstate", onPopState)
    return () => window.removeEventListener("popstate", onPopState)
  }, [isOpen])

  return (
    <>
      <div ref={areaRef} className="flex h-full flex-col">
        <div ref={wrapRef} className="relative flex min-h-0 flex-1">
          <svg
            aria-hidden
            width={ROAD_COL_W}
            height={road.h || undefined}
            viewBox={`0 0 ${ROAD_COL_W} ${road.h || 1}`}
            className="pointer-events-none absolute top-0 left-0 z-0 h-full text-primary"
          >
            {road.d && (
              <>
                <path ref={roadRef} d={road.d} fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="10" strokeLinecap="round" />
                <path d={road.d} fill="none" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.2" strokeDasharray="5 4" />
                <g ref={vanRef}>
                  <VanShape />
                </g>
              </>
            )}
          </svg>
          <ol start={start + 1} className="relative z-10 flex min-w-0 flex-1 flex-col" style={{ gap }}>
            {visible.map((item, index) => {
              const clickable = item.photos.length > 0
              return (
                <li key={start + index} data-stop className={styles.stop}>
                  <span className="z-10 flex shrink-0 items-center justify-center" style={{ width: ROAD_COL_W - 8 }}>
                    <span className="flex size-6 items-center justify-center rounded-md bg-primary text-xs font-semibold text-primary-foreground ring-4 ring-background">
                      {start + index + 1}
                    </span>
                  </span>
                  <button
                    type="button"
                    disabled={!clickable}
                    onClick={() => setOpenIndex(stops.indexOf(item))}
                    className={`${styles.card} rounded-md border border-border bg-card transition-colors enabled:hover:border-primary/60 enabled:active:bg-primary/10`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className={`${styles.title} font-semibold`}>
                        <HighlightedText text={item.title} />
                      </span>
                      {item.description && (
                        <span className={`${styles.description} text-muted-foreground`}>
                          <HighlightedText text={item.description} />
                        </span>
                      )}
                    </span>
                    {clickable && (
                      <span className="flex shrink-0 items-center gap-0.5 rounded-md bg-primary px-2 py-1.5 text-xs font-semibold text-primary-foreground">
                        <span className={styles.more}>Подробнее</span>
                        <ChevronRightIcon className="size-3.5" />
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ol>
        </div>
        {pages > 1 && (
          <div className="flex shrink-0 items-end justify-center gap-4" style={{ height: navHeight }}>
            <button type="button" className="flex h-10 w-14 items-center justify-center rounded-md bg-muted disabled:opacity-40"
              aria-label="Предыдущие остановки" disabled={page === 0} onClick={() => setFirstStop(start - pageSize)}>
              <ChevronLeftIcon className="size-5" />
            </button>
            <span className="self-center text-sm tabular-nums" aria-live="polite">
              {start + 1}–{start + visible.length} из {count}
            </span>
            <button type="button" className="flex h-10 w-14 items-center justify-center rounded-md bg-muted disabled:opacity-40"
              aria-label="Следующие остановки" disabled={page === pages - 1} onClick={() => setFirstStop(start + pageSize)}>
              <ChevronRightIcon className="size-5" />
            </button>
          </div>
        )}
      </div>

      {openIndex != null && stops[openIndex] && (
        <LocationDetailSheet
          stops={stops}
          index={openIndex}
          onIndexChange={setOpenIndex}
          open={isOpen}
          onOpenChange={(open) => {
            if (open) return
            // Закрытие крестиком/свайпом/кнопкой тоже идёт через
            // history.back() — съедает ту же лишнюю запись, что и
            // "назад" (см. useEffect выше), иначе на следующий "назад"
            // пользователю пришлось бы жать дважды.
            if (window.history.state?.locationSheetOpen) {
              window.history.back()
            } else {
              setOpenIndex(null)
            }
          }}
        />
      )}
    </>
  )
}
