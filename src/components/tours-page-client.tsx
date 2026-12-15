"use client"

import { SiteHeader } from "@/components/site-header"
import { TourList } from "@/components/tour-list"
import type { CatalogTour, PrimaryGuide, SiteSettings } from "@/lib/site-data"

export function ToursPageClient({
  tours,
  settings,
  guide,
}: {
  tours: CatalogTour[]
  settings: SiteSettings
  guide: PrimaryGuide | null
}) {
  return (
    <>
      <SiteHeader settings={settings} guide={guide} />
      <main className="flex-1">
        <TourList tours={tours} />
      </main>
    </>
  )
}
