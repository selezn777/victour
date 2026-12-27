"use client"
import { formatUsd } from "@/lib/format"
import Image from "@/components/img"
import { MessageCircleIcon } from "lucide-react"
import { TourBody } from "./tour-body"
import { victorChat } from "@/lib/tour-source"
import { southSlug } from "@/lib/south"
import { sendGAEvent } from "@next/third-parties/google"
import { useCookieConsent } from "@/hooks/use-cookie-consent"

import { useEffect, useMemo, useRef, useState } from "react"
import { useResort } from "@/hooks/use-resort"
import { resortSurchargePerPersonUsd } from "@/lib/resorts"
import { usePackage } from "@/hooks/use-package"
import { TourHeader } from "@/components/tour/tour-header"
import { TourPhotoSlide } from "@/components/tour/tour-photo-slide"
import { ratingOf } from "@/components/rating-badge"
import { TourBookingSlide } from "@/components/tour/tour-booking-slide"
import { TourFaqSlide } from "@/components/tour/tour-faq-slide"
import { TourReviewsSlide } from "@/components/tour/tour-reviews-slide"
import type { SiteSettings, TourDetail, TourGuide } from "@/lib/site-data"
import type { Review, TourOption } from "@/lib/reviews-data"
import type { FaqItem } from "@/lib/faq-data"

export function TourPageClient({
  tour: rawTour,
  guides,
  settings,
  reviews,
  faq,
  tours,
}: {
  tour: TourDetail
  guides: TourGuide[]
  settings: SiteSettings
  reviews: Review[]
  faq: FaqItem[]
  tours: TourOption[]
}) {
  const [resort] = useResort()
  const tour = useMemo(() => {
    if (resortSurchargePerPersonUsd(resort, rawTour.slug, 1) === 0) return rawTour
    return {
      ...rawTour,
      pricingTiers: rawTour.pricingTiers.map((t) => {
        const add = resortSurchargePerPersonUsd(resort, rawTour.slug, t.guestCount)
        return {
          ...t,
          priceAdultUsd: t.priceAdultUsd + add,
          priceChildUsd: t.priceChildUsd == null ? null : t.priceChildUsd + add,
        }
      }),
    }
  }, [rawTour, resort])

  const cheapestTier = tour.pricingTiers.reduce<(typeof tour.pricingTiers)[number] | undefined>(
    (best, t) => (!best || t.priceAdultUsd < best.priceAdultUsd ? t : best),
    undefined,
  )
  const smallestTier = tour.pricingTiers.reduce<(typeof tour.pricingTiers)[number] | undefined>(
    (best, t) => (!best || t.guestCount < best.guestCount ? t : best),
    undefined,
  )
  const [guestCount, setGuestCount] = useState(smallestTier?.guestCount ?? cheapestTier?.guestCount ?? 2)
  const primaryGuide = guides[0] ?? null
  const priceAdultUsd = tour.pricingTiers.find((t) => t.guestCount === guestCount)?.priceAdultUsd ?? 0

  const { items } = usePackage()
  const existingItem = items.find((i) => i.tourSlug === tour.slug) ?? null
  const hydratedGuestCountRef = useRef(false)
  useEffect(() => {
    if (hydratedGuestCountRef.current || !existingItem?.adults) return
    hydratedGuestCountRef.current = true
    setGuestCount(existingItem.adults)
  }, [existingItem])

  const host =
    guides.find((g) => g.instagram?.includes("viktor_vietnam")) ?? guides.find((g) => g.name === "Виктор")
  const chat =
    victorChat +
    encodeURIComponent(
      `Виктор, здравствуйте! Интересует «${tour.title}». Нас ${guestCount}. ${priceAdultUsd ? "На сайте расчёт $" + priceAdultUsd * guestCount + " за всех. " : ""}Какие даты доступны?`,
    )
  const rating = ratingOf(reviews)
  const video = slugVideo(tour.slug)
  const [consent] = useCookieConsent()
  return (
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden [&>header]:shrink-0">
      <TourHeader settings={settings} guide={primaryGuide} />
      <main className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto scroll-pb-6" data-tour-scroll>
        <div className="mx-auto max-w-3xl pb-10">
          <TourPhotoSlide tour={tour} rating={rating} />
          <div className="mx-auto max-w-2xl px-4">
            {(tour.slug===southSlug.bavaria||tour.slug===southSlug.hilton)&&(
              <a href={`/south?seat=${tour.slug===southSlug.hilton?"balcony":"standard"}&n=${guestCount}`} className="mb-4 block rounded-2xl border border-amber-200/40 bg-amber-100 p-4 text-emerald-950">
                <b className="block text-lg">Собрать свой день на юге →</b>
                <span className="text-sm">С канаткой или без, стол у воды, балкон и быстрый проход</span>
              </a>
            )}
            {host && (
              <a
                href={chat}
                className="mb-5 flex items-center gap-3 rounded-2xl border border-white/10 bg-card px-3 py-3"
              >
                {host.photoUrl && (
                  <Image
                    loading="eager"
                    src={host.photoUrl}
                    width={52}
                    height={52}
                    alt="Виктор"
                    className="size-13 shrink-0 rounded-full bg-emerald-900 object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <b className="block text-base">Виктор · ВикТур</b>
                  <span className="text-sm text-emerald-50/80">Подберу маршрут и помогу с бронью</span>
                </div>
                <MessageCircleIcon className="size-6 text-emerald-300" />
              </a>
            )}
            <div className="mb-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-emerald-200">
              <a href="#route">Маршрут ↓</a>
              <a href="#included">Что входит</a>
              <a href="#reviews">Отзывы</a>
            </div>
            <TourBody tour={tour} count={guestCount} pick={setGuestCount} resort={resort} chat={chat} />
            {video && (
              <details className="mt-5">
                <summary className="cursor-pointer py-3 text-lg font-semibold">
                  Смотреть видео о поездке
                </summary>
                <video
                  playsInline
                  controls
                  preload="none"
                  poster={tour.heroImageUrl ?? undefined}
                  className="mx-auto max-h-[65dvh] w-full rounded-xl"
                  src={video}
                />
              </details>
            )}
          </div>
          <div id="reviews" className="scroll-mt-2">
            <TourReviewsSlide
              reviews={reviews}
              tours={[]}
              guideId={primaryGuide?.id ?? null}
              guideName={primaryGuide?.name ?? null}
              lockedTourId={tour.id}
              emptyMessage="Пока нет отзывов об этом туре — станьте первым."
            />
          </div>
          <TourFaqSlide
            items={faq}
            tours={tours}
            lockedTourId={tour.id}
            emptyMessage="Вопросов пока нет — задайте свой."
          />
          <section id="booking" className="scroll-mt-2">
            <TourBookingSlide
              tour={tour}
              guides={guides}
              guestCount={guestCount}
              onGuestCountChange={setGuestCount}
              initialItem={existingItem}
            />
          </section>
        </div>
      </main>
      <footer
        data-tour-bar
        className="shrink-0 border-t border-emerald-200/20 bg-[#052c25] px-3 pt-2 pb-[max(env(safe-area-inset-bottom),0.5rem)]"
      >
        <div className="mx-auto flex max-w-2xl items-stretch gap-2">
          <a
            href="#price"
            onClick={() => {
              if (consent === "accepted") sendGAEvent("event", "open_tour_price", { tour: tour.slug })
            }}
            className="flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center rounded-xl bg-emerald-300 px-1 py-1.5 text-center text-sm leading-tight font-bold text-emerald-950"
          >
            <span>Рассчитать цену</span>
            {priceAdultUsd > 0 && (
              <span className="text-xs font-medium">
                {formatUsd(priceAdultUsd * guestCount)} за {guestCount} чел.
              </span>
            )}
          </a>
          <a
            href={chat}
            onClick={() => {
              if (consent === "accepted")
                sendGAEvent("event", "chat_click", { tour: tour.slug, guests: guestCount })
            }}
            className="flex min-w-0 flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-300/60 px-2 text-center text-sm leading-tight font-semibold text-emerald-100"
          >
            <MessageCircleIcon className="size-5 shrink-0" />
            Обсудить с Виктором
          </a>
        </div>
      </footer>
    </div>
  )
}
function slugVideo(slug: string) {
  const asset = slug === "phuquoc-ostrova" ? "Sea-Lift" : slug === "phuquoc-yakhta" ? "Yacht-Sound" : null
  return asset
    ? process.env.NEXT_PUBLIC_SUPABASE_URL +
        "/storage/v1/object/public/media/reels/viktur-191226-" +
        asset +
        ".mp4"
    : null
}
