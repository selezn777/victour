import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { TourHeader } from "@/components/tour/tour-header"
import { getTourPageData } from "@/lib/site-data"
import { catalog, initial, localToday, normalize, readChoice, southSlug, type Choice } from "@/lib/south"
import { DESTINATIONS } from "../park/park-config"
import { Builder } from "./builder"
import "./south.css"

export const metadata: Metadata = {
  title: "Юг Фукуока с канаткой и без неё · ВикТур",
  description:
    "Соберите свой маршрут из отеля в Сансет Таун. Хон Тхом, Бай Сао, ужин в Sun Bavaria или балкон Hilton. Программа и расчёт на вашу компанию.",
  alternates: { canonical: "https://victour.online/south" },
  openGraph: { images: ["https://victour.online/south/bay.jpg"] },
}
export const dynamic = "force-dynamic"

export default async function South({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [a, b, params] = await Promise.all([
    getTourPageData(southSlug.bavaria),
    getTourPageData(southSlug.hilton),
    searchParams,
  ])
  if (!a || !b) notFound()
  const prices = catalog(
    a.tour.pricingTiers,
    b.tour.pricingTiers,
    a.settings.usdVndRate,
    DESTINATIONS.pq_honthom.extras,
  )
  const arg = (key: string, fallback: string) => (typeof params[key] === "string" ? params[key] : fallback)
  const today = localToday()
  const start =
    readChoice(
      normalize({
        ...initial,
        day: arg("day", "cable"),
        seat: arg("seat", "standard"),
        pass: arg("pass", "none"),
        adults: Number(arg("n", "2")),
        kids: arg("kids", "").split(",").filter(Boolean),
        guide: params.guide === "1",
        lunch: params.lunch === "1",
        extraShow: params.show === "1",
      } as Choice),
      today,
    ) ?? initial
  return (
    <div className="so-page">
      <TourHeader settings={a.settings} guide={a.guides[0] ?? null} />
      <Builder key={JSON.stringify(start)} start={start} prices={prices} today={today} />
    </div>
  )
}
