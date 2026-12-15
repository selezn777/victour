"use client"

import { Swiper, SwiperSlide } from "swiper/react"
import { Mousewheel, Pagination, Keyboard } from "swiper/modules"
import type { Swiper as SwiperType } from "swiper/types"
import { useEffect, useRef, type ReactNode } from "react"

import "swiper/css"
import "swiper/css/pagination"

/**
 * Полноэкранные слайды с жёсткой блокировкой "ровно один за раз" — колесо,
 * тач-свайп и клавиатура листают строго по одному слайду, без проскакивания.
 * На первом/последнем слайде дальнейший скролл в ту же сторону отпускает
 * управление обычному скроллу страницы (releaseOnEdges). Вертикальная колонка
 * стежков-делений слева сверху, поверх зоны фото у каждого слайда (никогда не
 * заходит в текстовую зону), показывает прогресс — стилизована под переплёт книги.
 */
const PAGINATION_WRAPPER_CLASS = {
  "top-left": "pointer-events-none absolute top-4 left-3 z-20 sm:top-5 sm:left-5",
  "bottom-center": "pointer-events-none absolute inset-x-0 bottom-4 z-20 flex justify-center sm:bottom-5",
}

const PAGINATION_DOTS_CLASS = {
  "top-left": "flex flex-col items-center gap-2",
  // Swiper сам добавляет класс swiper-pagination-horizontal, у которого в
  // его собственном CSS зашита ширина 100% — без !w-fit ряд точек
  // растягивался на всю ширину экрана вместо компактной кучки по центру.
  // pagination-flat-h — та же плоская чёрточка-эстетика, что и у "переплёта"
  // слева, но без вертикальной линии-стежка (она осмысленна только вдоль
  // вертикального ряда) и с ростом ШИРИНЫ у активной точки, а не высоты.
  "bottom-center": "flex! w-fit! flex-row items-center gap-2 pagination-flat-h",
}

// Модуль Mousewheel на краях не перематывает (rewind работает только для
// свайпа/клавиатуры): колесо/трекпад вниз на последнем слайде -> на первый.
// Пауза после смены слайда, чтобы инерция трекпада, докрутившая до конца,
// тут же не отбросила в начало.
function attachWheelRewind(swiper: SwiperType) {
  let lastChange = Date.now()
  swiper.on("slideChange", () => {
    lastChange = Date.now()
  })
  swiper.el.addEventListener("wheel", (e: WheelEvent) => {
    if (swiper.destroyed || swiper.animating || Date.now() - lastChange < 900) return
    const delta = swiper.isHorizontal() && Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
    if (Math.abs(delta) < 10) return
    if (delta > 0 && swiper.isEnd) swiper.slideTo(0)
    else if (delta < 0 && swiper.isBeginning) swiper.slideTo(swiper.slides.length - 1)
  }, { passive: true })
}

export function SlideDeck({
  slides,
  // dvh (не svh) — svh это ГАРАНТИРОВАННЫЙ МИНИМУМ (тулбар браузера
  // максимально развёрнут), на телефоне после того как тулбар сворачивается
  // (обычное поведение при скролле) реальная видимая область становится
  // больше 100svh, а высота деки, посчитанная от svh, остаётся прежней —
  // весь контент (центрированный внутри) оказывается прижат к верху, а
  // снизу пустует уже НЕ часть слайда, а голый фон страницы (Виктор
  // прислал скриншот: "всё прижато к верху"). dvh следит за РЕАЛЬНОЙ
  // видимой высотой в реальном времени.
  // var(--site-header-h) — реальная высота хедера, измеренная ResizeObserver'ом
  // в SiteHeader/TourHeader (см. use-header-height-var.ts) — раньше тут был
  // hardcoded rem (3.5rem/4rem под разные брейкпоинты), разошедшийся с
  // фактической высотой хедера (h-16/sm:h-20 + border) на 9-17px, из-за чего
  // низ последнего слайда (кнопка "Выбрать тур") уезжал за экран. Один var
  // работает на всех брейкпоинтах сразу. БЕЗ запятой-фолбэка внутри
  // квадратных скобок: var(--x,4rem) прямо в Tailwind arbitrary value тихо
  // ломал генерацию правила (класс не попадал в собранный CSS вообще) —
  // .swiper оставался без height, и Swiper насчитывал огромную битую высоту
  // (1.3M px на проде, сайт выглядел пустым). Дефолт --site-header-h — в
  // globals.css :root (первый пейнт до гидратации), запятая тут не нужна.
  className = "h-[calc(100dvh-var(--site-header-h))] w-full",
  direction = "vertical",
  paginationPosition = "top-left",
  onSwiper,
  onSlideChange,
}: {
  slides: ReactNode[]
  /** Переопределяет высоту/ширину — по умолчанию "вся высота вьюпорта минус
   * хедер" (как на главной). Задать явную высоту, если дека встроена НЕ
   * первым блоком под хедером, а ниже другого контента на странице. */
  className?: string
  /** По умолчанию вертикальная (как на главной). */
  direction?: "vertical" | "horizontal"
  /** "bottom-center" — горизонтальный ряд точек снизу по центру, для
   * горизонтальной деки (переключение вбок). "none" — без индикатора вообще
   * (Виктор попросил убрать "переплёт" на главной — он визуально сдвигал
   * контент влево, раз он был только слева, а не с обеих сторон). */
  paginationPosition?: "top-left" | "bottom-center" | "none"
  /** Инстанс Swiper наружу — нужен для программных переходов (slideTo) со
   * стороны страницы, например по клику на внешнюю кнопку вне деки. */
  onSwiper?: (swiper: SwiperType) => void
  /** Текущий индекс слайда наружу — например, чтобы показать доп. элементы
   * управления в плашке вне деки только на конкретном слайде. */
  onSlideChange?: (index: number) => void
}) {
  const swiperRef = useRef<SwiperType | null>(null)

  // Виктор с телефона: "чуть-чуть пролистываю, и он смещается наверх" — на
  // каждом слайде, не только на крайних. Причина не в самом свайпе, а в
  // адресной строке мобильного браузера: ЛЮБОЙ тач-жест на странице (даже
  // короткий, не долистанный до смены слайда) может схлопнуть тулбар, из-за
  // чего 100dvh у самой деки честно вырастает (см. комментарий у className
  // ниже), а вот Swiper меряет и кеширует высоту слайдов В МОМЕНТ
  // инициализации и сам не обязательно узнаёт об этом резком росте — между
  // "выросшим" контейнером и "старым" размером слайдов внутри него
  // появляется голый чёрный зазор фона страницы. Явный update() по
  // изменению visualViewport (не просто window resize — именно он ловит
  // схлопывание тулбара на iOS/Android) forces Swiper пересчитать размеры
  // сразу, а не полагаться на встроенный ResizeObserver, который в этом
  // случае не всегда успевал среагировать без видимого мигания зазора.
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const onResize = () => swiperRef.current?.update()
    vv.addEventListener("resize", onResize)
    return () => vv.removeEventListener("resize", onResize)
  }, [])

  // Виктор: на горизонтальной деке (каталог туров) вертикальный свайп
  // пальцем "не всем сразу очевидно как листать" — жест вбок находят не
  // сразу, а вниз/вверх (привычка со страниц) ничего не делает: touch-pan-x
  // на контейнере (см. className ниже) специально блокирует нативный
  // вертикальный скролл страницы тут, а сам Swiper на горизонтальной оси
  // вертикальный драг игнорирует. onTouchStart/onTouchEnd — родные пропсы
  // Swiper (не самодельные DOM-листенеры на swiper.el, которые пришлось бы
  // вручную переустанавливать, когда swiperRef.current появляется — рефы не
  // тригерят реэффекты). Вертикальный свайп с преобладающей Y-компонентой
  // конвертируем в slideNext/slidePrev — вниз пальцем (жест "промотать
  // дальше") = next, вверх = prev, так же интуитивно, как и вбок.
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)
  const SWIPE_THRESHOLD = 40
  const getPoint = (event: MouseEvent | TouchEvent | PointerEvent, end: boolean) => {
    if ("changedTouches" in event) return end ? event.changedTouches[0] : event.touches[0]
    return event
  }
  const onDeckTouchStart = (_swiper: SwiperType, event: MouseEvent | TouchEvent | PointerEvent) => {
    if (direction !== "horizontal") return
    const p = getPoint(event, false)
    if (p) touchStartRef.current = { x: p.clientX, y: p.clientY }
  }
  const onDeckTouchEnd = (swiper: SwiperType, event: MouseEvent | TouchEvent | PointerEvent) => {
    if (direction !== "horizontal") return
    const start = touchStartRef.current
    touchStartRef.current = null
    const p = getPoint(event, true)
    if (!start || !p) return
    const dx = p.clientX - start.x
    const dy = p.clientY - start.y
    if (Math.abs(dy) < SWIPE_THRESHOLD || Math.abs(dy) <= Math.abs(dx)) return
    if (dy < 0) swiper.slideNext()
    else swiper.slidePrev()
  }

  return (
    <Swiper
      modules={[Mousewheel, Pagination, Keyboard]}
      direction={direction}
      speed={420}
      // Виктор 15.12: «чуть-чуть лиснул - и сразу переключается». Короткий
      // медленный свайп тоже листает (по умолчанию нужно протянуть полэкрана).
      threshold={4}
      longSwipesRatio={0.08}
      touchRatio={1.3}
      // Виктор: листание везде циклическое - после последнего слайда снова первый
      // ("пусть листают, пока не наиграются"). rewind, а не loop: loop клонирует
      // слайды и ломает индексы (activeIndex, восстановление позиции).
      rewind
      // forceToAxis — на горизонтальной деке трекпад/колесо мыши крутят
      // ТОЛЬКО вертикальную дельту (deltaY): без этого флага Swiper на
      // горизонтальной оси её игнорирует и прокрутка колесом просто ничего
      // не делает (тот же "не всем очевидно как листать", что и с тач-свайпом
      // — см. touchstart/touchend обработчик выше).
      mousewheel={{ releaseOnEdges: true, sensitivity: 1, forceToAxis: direction === "horizontal" }}
      keyboard={{ enabled: true }}
      onTouchStart={onDeckTouchStart}
      onTouchEnd={onDeckTouchEnd}
      onSwiper={(swiper) => {
        swiperRef.current = swiper
        attachWheelRewind(swiper)
        onSwiper?.(swiper)
      }}
      onSlideChange={(swiper) => onSlideChange?.(swiper.activeIndex)}
      pagination={paginationPosition === "none" ? false : { clickable: true, el: ".slide-deck-pagination" }}
      // У горизонтальной деки Swiper по умолчанию ставит touch-action: pan-y
      // (пропускает вертикальный тач-жест браузеру) — вертикальный свайп по
      // /tours не листал слайды, а скроллил страницу и схлопывал адресную
      // строку браузера ("весь сайт съезжает наверх"). touch-pan-x запрещает
      // вертикальный пан у самого элемента — жест целиком достаётся Swiper.
      className={direction === "horizontal" ? `${className} touch-pan-x!` : className}
    >
      {slides.map((slide, i) => (
        <SwiperSlide key={i} className="h-full w-full">
          {slide}
        </SwiperSlide>
      ))}
      {paginationPosition !== "none" && (
        <div className={PAGINATION_WRAPPER_CLASS[paginationPosition]}>
          <div className={`slide-deck-pagination pointer-events-auto ${PAGINATION_DOTS_CLASS[paginationPosition]}`} />
        </div>
      )}
    </Swiper>
  )
}
