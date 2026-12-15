"use client"

import Link from "next/link"
import { GoogleAnalytics } from "@next/third-parties/google"
import { useCookieConsent } from "@/hooks/use-cookie-consent"

/** Подключает GA только после согласия. Сам запрос согласия — CookieStrip
 *  в шапке (Виктор 15.12: плашка не должна закрывать текст, под неё своё место). */
export function CookieConsent({ gaId }: { gaId: string | undefined }) {
  const [consent] = useCookieConsent()
  return gaId && consent === "accepted" ? <GoogleAnalytics gaId={gaId} /> : null
}

/** Тонкая полоса ВНУТРИ <header>: высоту шапки меряет useHeaderHeightVar,
 *  поэтому страницы сами отдают под неё место и ничего не перекрывается.
 *  После выбора полоса исчезает, шапка возвращается к обычной высоте. */
export function CookieStrip() {
  const [consent, choose, mounted] = useCookieConsent()
  if (!mounted || consent !== null) return null
  return (
    <div className="border-b border-border/60 bg-card/90">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-1.5 sm:px-6">
        <p className="min-w-0 text-xs leading-tight text-muted-foreground">
          🍪 Cookie только для статистики.{" "}
          <Link href="/privacy" className="text-primary hover:underline">
            Подробнее
          </Link>
        </p>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => choose("declined")}
            className="rounded-lg px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-muted"
          >
            Нет
          </button>
          <button
            type="button"
            onClick={() => choose("accepted")}
            className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
          >
            Принять
          </button>
        </div>
      </div>
    </div>
  )
}
