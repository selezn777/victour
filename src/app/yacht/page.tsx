import type { Metadata, Viewport } from "next"
import Image from "@/components/img"
import Link from "next/link"
import { SiteMenu } from "@/components/site-menu"
import { Y_SEAT_USD, Y_WHOLE_MAX, Y_WHOLE_USD } from "@/lib/yacht"
import anchor from "../../../public/yacht/marmoris-anchor-v1.jpg"
import sunset from "../../../public/yacht/marmoris-sunset-v1.jpg"
import fireworks from "../../../public/yacht/marmoris-fireworks-v1.jpg"
import slide from "../../../public/yacht/marmoris-slide-v1.jpg"
import { lora, manrope } from "../park/fonts"
import { PARK_WHATSAPP } from "../park/park-config"
import { SERIF } from "../park/ui"
import { WhatsAppIcon } from "../park/whatsapp-icon"
import { YachtWizard } from "./yacht-wizard"

// Яхта Marmoris на юге Фукуока (партнёр с 30.11). Виктор 02.12: на их сайте без помощи не разобраться,
// у нас - коротко что это, и сразу пошаговая бронь: выход → палуба → гости → трансфер → контакты.

export const metadata: Metadata = {
  metadataBase: new URL("https://victour.online"),
  title: "Яхта Marmoris на Фукуоке: закат, ужин и салют с моря | ВикТур",
  description: `Вечер на яхте Marmoris: купание у островов, закат в море, ужин-буфет и салют у Моста поцелуев с воды. От $${Y_SEAT_USD.sunset.ocean} со взрослого, дети до 4 лет бесплатно. Бронь по шагам за минуту.`,
}

export const viewport: Viewport = { themeColor: "#0e4a5c" }

const THEME = {
  "--c-primary": "#0e4a5c",
  "--c-primary-2": "#16697f",
  "--c-bg": "#e7f0f1",
  "--c-bg-2": "#cfe0e2",
  "--c-ink": "#102a31",
  "--c-accent": "#e8892b",
  "--c-on-primary": "#ffd9a3",
  "--c-muted": "#52676d",
  "--c-tint": "#fdf2e4",
  "--c-tint-ink": "#8a4d14",
  "--c-border": "#c2d5d8",
} as React.CSSProperties

const INCLUDED = [
  { emoji: "🥂", text: "Шампанское и тропические фрукты на выходе" },
  { emoji: "🤿", text: "Купание у островов, снорклинг, сап, рыбалка и горка с яхты" },
  { emoji: "🍽", text: "Буфет на борту: пиво, лимонады, вода, чай и кофе без ограничений" },
  { emoji: "📸", text: "Свой фотограф на всё время прогулки" },
  { emoji: "🎆", text: "Вечером закат в море и салют у Моста поцелуев прямо с палубы" },
]

const H2 = "text-[13px] font-bold tracking-[0.1em] text-(--c-primary-2) uppercase"

function Intro() {
  return (
    <div className="pb-6">
      <div className="relative h-[220px] overflow-hidden sm:h-[260px] sm:rounded-b-lg">
        <Image src={sunset} alt="Яхта Marmoris на закате" fill priority placeholder="blur" sizes="(max-width: 600px) 100vw, 600px" className="object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(5_30_38/0.05)_25%,rgb(5_30_38/0.82)_100%)]" />
        <div className="absolute inset-x-4 bottom-4 text-white">
          <span className="text-[12px] font-bold tracking-[0.16em] text-(--c-on-primary)">ФУКУОК · ЮГ · ПОРТ АН ТХОЙ</span>
          <h1 className={`${SERIF} mt-1 text-[30px] leading-[1.05] font-bold sm:text-[36px]`}>Яхта Marmoris</h1>
        </div>
      </div>

      <div className="space-y-3.5 px-4 pt-4">
        <section className="flex items-center justify-between gap-4 rounded-[8px] bg-(--c-primary) px-4 py-3.5 text-white">
          <p className="text-[15px] leading-snug opacity-95">
            Закат, ужин и салют <b className="text-(--c-on-primary)">с воды, а не из толпы</b> на набережной
          </p>
          <div className="shrink-0 text-right">
            <span className="block text-[12px] opacity-85">от</span>
            <b className={`${SERIF} block text-[34px] leading-none`}>${Y_SEAT_USD.sunset.ocean}</b>
            <span className="block text-[12px] opacity-85">дети до 4 лет бесплатно</span>
          </div>
        </section>

        <div className="grid grid-cols-3 gap-2">
          {[
            { src: anchor, alt: "Яхта у острова" },
            { src: slide, alt: "Горка с яхты в море" },
            { src: fireworks, alt: "Салют у Моста поцелуев" },
          ].map((p) => (
            <div key={p.alt} className="relative aspect-square overflow-hidden rounded-[6px]">
              <Image src={p.src} alt={p.alt} fill placeholder="blur" sizes="33vw" className="object-cover" />
            </div>
          ))}
        </div>

        <section className="rounded-[8px] border border-(--c-border) bg-white px-4 py-3">
          <h2 className={H2}>Что входит</h2>
          <ul className="mt-2 space-y-2">
            {INCLUDED.map((x) => (
              <li key={x.text} className="flex gap-2.5 text-[15px] leading-snug">
                <span className="w-6 shrink-0 text-center">{x.emoji}</span>
                {x.text}
              </li>
            ))}
          </ul>
          <p className="mt-2.5 text-[13px] leading-snug text-(--c-muted)">
            За доплату на месте: гидроцикл, банан, электросёрф, дайвинг, крепкие напитки и коктейли в баре.
          </p>
        </section>

        <section className="rounded-[8px] border border-(--c-border) bg-white px-4 py-3">
          <h2 className={H2}>Цены со взрослого</h2>
          <table className="mt-2 w-full text-[15px]">
            <thead>
              <tr className="text-left text-[13px] text-(--c-muted)">
                <th className="pb-1 font-semibold" />
                <th className="pb-1 text-right font-semibold">Верх Sky</th>
                <th className="pb-1 text-right font-semibold">Низ Ocean</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              <tr className="border-t border-(--c-border)">
                <td className="py-1.5">
                  <b>Вечер с салютом</b>
                  <span className="block text-[13px] text-(--c-muted)">15:00 - 20:30</span>
                </td>
                <td className="text-right font-bold">${Y_SEAT_USD.sunset.sky}</td>
                <td className="text-right font-bold">${Y_SEAT_USD.sunset.ocean}</td>
              </tr>
              <tr className="border-t border-(--c-border)">
                <td className="py-1.5">
                  <b>Утро у островов</b>
                  <span className="block text-[13px] text-(--c-muted)">08:30 - 13:30</span>
                </td>
                <td className="text-right font-bold">${Y_SEAT_USD.tropical.sky}</td>
                <td className="text-right font-bold">${Y_SEAT_USD.tropical.ocean}</td>
              </tr>
            </tbody>
          </table>
          <p className="mt-2 text-[14px] leading-snug">
            Дети до 4 лет бесплатно, с 4 до 11 лет за полцены. <b>Вся яхта</b> для вашей компании до {Y_WHOLE_MAX} человек: утро $
            {Y_WHOLE_USD.tropical}, вечер ${Y_WHOLE_USD.sunset}.
          </p>
        </section>

        <section className="rounded-[8px] border border-[#f0c99a] bg-(--c-tint) px-4 py-3 text-(--c-tint-ink)">
          <b className="block text-[16px]">🎂 День рождения на яхте</b>
          <p className="mt-1 text-[14.5px] leading-snug">Отметьте в заявке, и на борту будут торт и фотоуголок с шарами. Бесплатно.</p>
        </section>

        <p className="px-1 text-[14px] leading-snug text-(--c-muted)">
          Бронь займёт минуту: выход, палуба, гости и откуда забрать. Виктор проверит места и напишет вам в WhatsApp.
        </p>

        <a
          href={PARK_WHATSAPP.href}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 py-1 text-[14px] font-semibold text-(--c-primary)"
        >
          <WhatsAppIcon className="size-4 fill-[#25d366]" /> Вопросы? WhatsApp {PARK_WHATSAPP.display}
        </a>
        <p className="px-1 text-[11px] leading-snug text-(--c-muted)">Фото: Marmoris Yachting.</p>
      </div>
    </div>
  )
}

export default function YachtPage() {
  return (
    <div style={THEME} className={`${lora.variable} ${manrope.variable} flex flex-1 flex-col bg-(--c-bg) font-(family-name:--font-park-sans) text-(--c-ink)`}>
      <header className="fixed inset-x-0 top-0 z-30 bg-(--c-primary) pt-[env(safe-area-inset-top)] shadow-[0_4px_16px_rgb(0_0_0/0.15)]">
        <div className="mx-auto grid h-13 max-w-[600px] grid-cols-[1fr_auto_1fr] items-center px-3">
          <span />
          <Link href="/" className="font-heading text-[22px] font-medium text-white">
            ВикТур
          </Link>
          <div className="justify-self-end">
            <SiteMenu triggerClassName="text-white hover:bg-white/15 hover:text-white" accent="#0e4a5c" />
          </div>
        </div>
      </header>

      <main className="mx-auto flex min-h-dvh w-full max-w-[600px] flex-col pt-[calc(3.25rem+env(safe-area-inset-top))]">
        <YachtWizard intro={<Intro />} />
      </main>
    </div>
  )
}
