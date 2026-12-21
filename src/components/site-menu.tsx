"use client";

import Link from "next/link";
import { MenuIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { AccountMenuRow } from "@/components/account-menu";
import { formatVndFromUsd } from "@/lib/format";
import type { PrimaryGuide, SiteSettings } from "@/lib/site-data";
import { useResort } from "@/hooks/use-resort";

const TICKETS_NT = [
  { href: "/park", label: "🚡 Билеты VinWonders Нячанг" },
  { href: "/park?t=hontam", label: "🏝 Билеты Хон Там" },
];
const TICKETS_PQ = [
  { href: "/phuquoc", label: "🦒 Билеты VinWonders и Сафари Фукуок" },
  { href: "/phuquoc?t=pq_honthom", label: "🚡 Канатка на Хон Тхом" },
];

// Соцсети: пустая строка = кнопка не показывается (ждём ссылки от Виктора)
const SOCIAL_YOUTUBE = "";
const SOCIAL_WHATSAPP = "";

function Tile({ href, bg, fg = "#fff", title, sub, small, external }: { href: string; bg: string; fg?: string; title: string; sub?: string; small?: boolean; external?: boolean }) {
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      style={{ background: bg, color: fg }}
      className={`flex items-center justify-between rounded-[3px] px-4 font-heading font-bold transition-[transform,filter] duration-100 active:translate-y-px active:brightness-90 ${small ? "py-3 text-base" : "py-4 text-xl"}`}
    >
      <span>
        {title}
        {sub && <span className="block text-sm font-medium opacity-85">{sub}</span>}
      </span>
      {!small && <span aria-hidden>→</span>}
    </a>
  );
}

// Бургер-меню сайта — общее для SiteHeader и хедера промо-лендинга /park.
// settings/guide необязательны: /park статический и курсы/гида не грузит.
export function SiteMenu({
  settings,
  guide,
  triggerClassName,
  accent,
}: {
  settings?: SiteSettings;
  guide?: PrimaryGuide | null;
  triggerClassName?: string;
  /** Фон панели в цвет раздела (/park): меню рендерится в портал вне
   *  страницы, поэтому цвет передаём явно и перекрашиваем токены темы. */
  accent?: string;
}) {
  const [resort] = useResort();
  // Билеты по выбранному курорту; пока не выбран — показываем оба набора
  const tickets =
    resort === "phuquoc"
      ? TICKETS_PQ
      : resort
        ? TICKETS_NT
        : [...TICKETS_NT, ...TICKETS_PQ];
  return (
    <Sheet>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Меню"
            className={triggerClassName}
          />
        }
      >
        <MenuIcon />
      </SheetTrigger>
      <SheetContent
        side="right"
        // Меню длиннее экрана телефона: своя прокрутка, иначе нижние пункты недоступны (Виктор 10.12)
        className="w-full! max-w-none! sm:max-w-none! overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)] [-webkit-overflow-scrolling:touch]"
        style={
          accent
            ? ({
                "--popover": accent,
                "--popover-foreground": "#fff",
                "--muted": "rgb(255 255 255 / 0.14)",
                "--muted-foreground": "rgb(255 255 255 / 0.75)",
                "--border": "rgb(255 255 255 / 0.22)",
                "--primary": "#ffe1a8",
              } as React.CSSProperties)
            : undefined
        }
      >
        <SheetHeader>
          <SheetTitle className="font-heading text-lg tracking-[0.02em]">
            ВикТур
          </SheetTitle>
        </SheetHeader>
        {/* Виктор 16.12: меню на весь экран, крупные плитки друг за другом, каждая своим цветом,
            скругление максимум 3px - сразу понятно, куда нажимать */}
        <nav className="flex flex-col gap-2 px-4 pb-4">
            <Tile href="/vip" bg="#264738" fg="#ffde93" title="VIP на Фукуоке" sub="яхта, сафари, Hilton и сопровождение" />
          <Tile href="/tours" bg="#d9a73e" fg="#2a1d05" title="Наши туры" sub="своя машина и гид, только ваша компания" />
          {(resort === "phuquoc" || !resort) && (
            <Tile href="/yacht" bg="#0e4a5c" title="🛥 Своя яхта" sub="закат, ужин и салют с моря" />
          )}
          {(resort === "phuquoc" || !resort) && (
            <Tile href="/fasttrack" bg="#1f5f9e" title="✈️ Фаст-трек" sub="аэропорт Фукуока без очереди" />
          )}
          <Tile href="/abroad" bg="#5b3a1e" title="🌏 За границу с Фукуока" sub="Ангкор, Бангкок, Ханой, Бокор" />
          {(resort === "phuquoc" || !resort) && (
            <Tile href="/groups" bg="#3f6b3a" title="👥 Групповые выезды" sub="расписание и свободные места" />
          )}
          {tickets.map((t, i) => (
            <Tile key={t.href} href={t.href} bg={i % 2 ? "#6b4f8a" : "#7a3e5c"} title={t.label} />
          ))}
          <div className="grid grid-cols-2 gap-2">
            <Tile href="/reviews" bg="#8a5a2b" title="⭐ Отзывы" small />
            <Tile href="/blog" bg="#2f5d62" title="📖 Полезное" small />
            <Tile href="/guides" bg="#4a4a6a" title="🧭 Гиды" small />
            <Tile href="/trips" bg="#555" title="🧳 Мои поездки" small />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Tile href="https://www.instagram.com/viktor_vietnam/" bg="#c13584" title="Instagram" small external />
            {SOCIAL_YOUTUBE && <Tile href={SOCIAL_YOUTUBE} bg="#c4302b" title="YouTube" small external />}
            {SOCIAL_WHATSAPP && <Tile href={SOCIAL_WHATSAPP} bg="#25a35a" title="WhatsApp" small external />}
          </div>
          <AccountMenuRow />
          <div className="mt-2 flex flex-col gap-1 border-t border-border pt-3 text-xs text-muted-foreground">
            {settings && (
              <span>$1 = {formatVndFromUsd(1, settings.usdVndRate)}</span>
            )}
            {guide && (
              <Link href={`/guides/${guide.id}`} className="hover:underline">
                Гид {guide.name} →
              </Link>
            )}
            <Link href="/privacy" className="mt-1 hover:underline">
              Политика конфиденциальности
            </Link>
          </div>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
