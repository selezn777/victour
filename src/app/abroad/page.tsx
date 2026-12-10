import type { Metadata, Viewport } from "next";
import Image from "@/components/img";
import Link from "next/link";
import { SiteMenu } from "@/components/site-menu";
import angkor from "../../../public/abroad/angkor-v1.jpg";
import bayon from "../../../public/abroad/bayon-v1.jpg";
import arun from "../../../public/abroad/wat-arun-v1.jpg";
import hanoi from "../../../public/abroad/hanoi-v1.jpg";
import bokor from "../../../public/abroad/bokor-v1.jpg";
import { lora, manrope } from "../park/fonts";
import { PARK_WHATSAPP } from "../park/park-config";
import { SERIF } from "../park/ui";
import { WhatsAppIcon } from "../park/whatsapp-icon";

// Международные программы с Фукуока (партнёр Veles Amazing, Виктор 10.12: «не вижу наших международных туров»).
// Цены наши за человека (нетто не показываем): своей компанией от 2 чел / в мини-группе от 6.

export const metadata: Metadata = {
  metadataBase: new URL("https://victour.online"),
  title: "За границу с Фукуока: Ангкор, Бангкок, Ханой, Бокор | ВикТур",
  description:
    "Короткие поездки с Фукуока на 2-3 дня: Ангкор Ват, Бангкок и Аюттхая, Ханой + Ангкор, Бокор и Кампот. Перелёты, виза Камбоджи, отель, гиды и трансфер от вашего отеля включены.",
};

export const viewport: Viewport = { themeColor: "#5b3a1e" };

const THEME = {
  "--c-primary": "#5b3a1e",
  "--c-primary-2": "#8a5a2b",
  "--c-bg": "#f4ede4",
  "--c-ink": "#2a1d12",
  "--c-on-primary": "#ffd9a3",
  "--c-muted": "#6d5c4c",
  "--c-border": "#e0d2c0",
} as React.CSSProperties;

type Trip = {
  id: string;
  title: string;
  sub: string;
  days: string;
  photo: typeof angkor;
  alt: string;
  own: number;
  group: number;
  child?: number;
  idea: string;
  program: { day: string; text: string }[];
  included: string;
  note?: string;
};

const TRIPS: Trip[] = [
  {
    id: "angkor",
    title: "Ангкор Ват и Тонлесап",
    sub: "Камбоджа · прямые рейсы туда и обратно",
    days: "3 дня / 2 ночи",
    photo: angkor,
    alt: "Ангкор Ват на рассвете",
    own: 870,
    group: 770,
    child: 740,
    idea: "Самый большой храмовый комплекс в мире, лица Байона и храм, сквозь который проросли деревья, и снова к морю на Фукуок. Без пересадок в Хошимине.",
    program: [
      {
        day: "День 1",
        text: "Прямой рейс в Сием Рип, виза по прилёту, встреча с гидом. Отель 4* в центре, ужин с традиционным шоу апсар.",
      },
      {
        day: "День 2",
        text: "Весь день в Ангкоре: Ангкор Ват, древняя столица Ангкор Тхом с храмом Байон, террасы Слонов и Прокажённого короля, Та Кео и Та Пром в корнях деревьев. Обед с кхмерской кухней.",
      },
      {
        day: "День 3",
        text: "Тонлесап, самое большое озеро Юго-Восточной Азии, и плавучая деревня Чонг Кнеас. Обед, прямой рейс на Фукуок, машина до отеля. Вместо озера можно Пном Кулен с водопадами (считается отдельно).",
      },
    ],
    included:
      "Прямые авиабилеты, виза Камбоджи, отель 4* с завтраками, ужин с шоу и два обеда, входные билеты, русскоязычный и кхмерский гид, трансфер от вашего отеля.",
    note: "Вылеты по средам, пятницам и воскресеньям.",
  },
  {
    id: "hanoi-angkor",
    title: "Ханой + Ангкор",
    sub: "Вьетнам и Камбоджа за два дня",
    days: "2 дня / 1 ночь",
    photo: hanoi,
    alt: "Мост Тхе Хук на озере Хоан Кием в Ханое",
    own: 990,
    group: 790,
    idea: "Утром старая столица Вьетнама и кофе с яйцом, вечером перелёт к храмам Ангкора. Две страны и два главных символа региона за одну поездку.",
    program: [
      {
        day: "День 1",
        text: "Перелёт в Ханой. Храм Литературы, озеро Хоан Кием с храмом на воде, Старый квартал, обед и знаменитый кофе с яйцом. Вечерний рейс в Сием Рип, отель 4*.",
      },
      {
        day: "День 2",
        text: "Ангкор Ват, храм Байон с каменными лицами и Та Пром в корнях гигантских деревьев. Обед, перелёт на Фукуок, машина до отеля.",
      },
    ],
    included:
      "Авиабилеты по маршруту, виза Камбоджи, отель 4* с завтраком, два обеда, экскурсии и входные билеты, русскоязычный гид, трансфер от вашего отеля.",
  },
  {
    id: "bangkok",
    title: "Бангкок и Аюттхая",
    sub: "Таиланд на выходные",
    days: "2 дня / 1 ночь",
    photo: arun,
    alt: "Храм Ват Арун в Бангкоке",
    own: 790,
    group: 550,
    idea: "Древняя столица Таиланда с головой Будды в корнях дерева, слоны, храмы Бангкока с реки и панорама города с высоты. Только ручная кладь.",
    program: [
      {
        day: "День 1",
        text: "Перелёт в Бангкок, переезд в Аюттхаю. Обед с тайской кухней, Ват Яй Чаймонгкон, Ват Махатхат, кормление слонов (без катания). Вечером ICONSIAM на реке, ночь в Бангкоке.",
      },
      {
        day: "День 2",
        text: "Лодка по реке Чао Прайя и каналам Тонбури, Ват Арун (храм Рассвета), Ват Пхо с 46-метровым лежащим Буддой. Обед на смотровой Baiyoke Sky, перелёт на Фукуок.",
      },
    ],
    included:
      "Авиабилеты, отель в Бангкоке, два обеда, входные билеты в храмы, лодка, русскоязычный гид, трансфер от вашего отеля.",
  },
  {
    id: "bokor",
    title: "Бокор и Кампот",
    sub: "Камбоджа по земле, через паром",
    days: "2 дня / 1 ночь",
    photo: bokor,
    alt: "Старая церковь на горе Бокор",
    own: 590,
    group: 320,
    idea: "Гора над облаками с заброшенным французским курортом, водопад, пещерный храм и плантация знаменитого кампотского перца. Без перелётов.",
    program: [
      {
        day: "День 1",
        text: "Паром в Хатьен, граница Прек Чак, виза по прилёту. Национальный парк Бокор: смотровая, водопад Попоквил и обед у него, пагода, старая церковь, колониальный отель и королевская резиденция. Ночь в Кампоте.",
      },
      {
        day: "День 2",
        text: "Пещерный храм Пном Чхнок, плантация кампотского перца, граница и паром обратно на Фукуок.",
      },
    ],
    included:
      "Паром туда и обратно, виза Камбоджи, отель в Кампоте с завтраком, обед, трансферы, русскоязычный и кхмерский гид.",
  },
];

const H2 =
  "text-[13px] font-bold tracking-[0.1em] text-(--c-primary-2) uppercase";

function waHref(t: Trip) {
  const text = `Здравствуйте! Интересует поездка «${t.title}» с Фукуока. Нас ... человек, даты ...`;
  return `${PARK_WHATSAPP.href}?text=${encodeURIComponent(text)}`;
}

function TripCard({ t }: { t: Trip }) {
  return (
    <section
      id={t.id}
      className="overflow-hidden rounded-[10px] border border-(--c-border) bg-white"
    >
      <div className="relative h-[200px]">
        <Image
          src={t.photo}
          alt={t.alt}
          fill
          placeholder="blur"
          sizes="(max-width: 600px) 100vw, 600px"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_35%,rgb(20_10_0/0.8)_100%)]" />
        <div className="absolute inset-x-4 bottom-3 text-white">
          <span className="text-[12px] font-bold tracking-[0.12em] text-(--c-on-primary) uppercase">
            {t.days}
          </span>
          <h2 className={`${SERIF} text-[26px] leading-[1.05] font-bold`}>
            {t.title}
          </h2>
          <span className="text-[13px] opacity-90">{t.sub}</span>
        </div>
      </div>
      <div className="space-y-3 px-4 py-3.5">
        <p className="text-[15px] leading-snug">{t.idea}</p>
        <div className="flex flex-wrap gap-2 tabular-nums">
          <div className="rounded-[8px] bg-(--c-primary) px-3 py-2 text-white">
            <span className="block text-[12px] opacity-85">
              своей компанией, с человека
            </span>
            <b className={`${SERIF} text-[24px] leading-none`}>${t.own}</b>
          </div>
          <div className="rounded-[8px] border border-(--c-border) px-3 py-2">
            <span className="block text-[12px] text-(--c-muted)">
              в мини-группе
            </span>
            <b className={`${SERIF} text-[24px] leading-none`}>${t.group}</b>
          </div>
          {t.child && (
            <div className="rounded-[8px] border border-(--c-border) px-3 py-2">
              <span className="block text-[12px] text-(--c-muted)">
                ребёнок
              </span>
              <b className={`${SERIF} text-[24px] leading-none`}>${t.child}</b>
            </div>
          )}
        </div>
        <details className="group rounded-[8px] bg-(--c-bg) px-3 py-2">
          <summary className="cursor-pointer list-none text-[15px] font-semibold text-(--c-primary-2)">
            Программа по дням{" "}
            <span className="inline-block transition-transform group-open:rotate-180">
              ▾
            </span>
          </summary>
          <ul className="mt-2 space-y-2">
            {t.program.map((p) => (
              <li key={p.day} className="text-[14.5px] leading-snug">
                <b>{p.day}.</b> {p.text}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[14px] leading-snug">
            <b>Включено:</b> {t.included}
          </p>
          {t.note && (
            <p className="mt-1 text-[14px] text-(--c-muted)">{t.note}</p>
          )}
        </details>
        <a
          href={waHref(t)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 rounded-[8px] bg-[#25d366] px-4 py-3 text-[16px] font-bold text-white"
        >
          <WhatsAppIcon className="size-5 fill-white" /> Узнать даты и места
        </a>
      </div>
    </section>
  );
}

export default function AbroadPage() {
  return (
    <div
      style={THEME}
      className={`${lora.variable} ${manrope.variable} flex flex-1 flex-col bg-(--c-bg) font-(family-name:--font-park-sans) text-(--c-ink)`}
    >
      <header className="fixed inset-x-0 top-0 z-30 bg-(--c-primary) pt-[env(safe-area-inset-top)] shadow-[0_4px_16px_rgb(0_0_0/0.15)]">
        <div className="mx-auto grid h-13 max-w-[600px] grid-cols-[1fr_auto_1fr] items-center px-3">
          <span />
          <Link
            href="/"
            className="font-heading text-[22px] font-medium text-white"
          >
            ВикТур
          </Link>
          <div className="justify-self-end">
            <SiteMenu
              triggerClassName="text-white hover:bg-white/15 hover:text-white"
              accent="#5b3a1e"
            />
          </div>
        </div>
      </header>

      <main className="mx-auto flex min-h-dvh w-full max-w-[600px] flex-col pt-[calc(3.25rem+env(safe-area-inset-top))]">
        <div className="relative h-[230px] overflow-hidden sm:rounded-b-lg">
          <Image
            src={bayon}
            alt="Каменные лица храма Байон"
            fill
            priority
            placeholder="blur"
            sizes="(max-width: 600px) 100vw, 600px"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(20_10_0/0.05)_25%,rgb(20_10_0/0.82)_100%)]" />
          <div className="absolute inset-x-4 bottom-4 text-white">
            <span className="text-[12px] font-bold tracking-[0.16em] text-(--c-on-primary)">
              С ФУКУОКА НА 2-3 ДНЯ
            </span>
            <h1
              className={`${SERIF} mt-1 text-[32px] leading-[1.05] font-bold`}
            >
              За границу с Фукуока
            </h1>
          </div>
        </div>

        <div className="space-y-4 px-4 pt-4 pb-8">
          <section className="rounded-[10px] border border-(--c-border) bg-white px-4 py-3">
            <h2 className={H2}>Как это устроено</h2>
            <p className="mt-1.5 text-[15px] leading-snug">
              Устали от пляжа или хотите увидеть ещё одну страну, пока вы здесь?
              Забираем из вашего отеля на Фукуоке, везём, показываем и привозим
              обратно к морю. Перелёты, виза Камбоджи, отель, гиды и еда по
              программе уже включены.
            </p>
            <p className="mt-2 text-[14px] leading-snug text-(--c-muted)">
              Нужен загранпаспорт, действующий ещё 6 месяцев после поездки. Если
              виза во Вьетнам однократная, понадобится повторный въезд,
              подскажем как.
            </p>
          </section>

          {TRIPS.map((t) => (
            <TripCard key={t.id} t={t} />
          ))}

          <a
            href={PARK_WHATSAPP.href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 py-1 text-[14px] font-semibold text-(--c-primary)"
          >
            <WhatsAppIcon className="size-4 fill-[#25d366]" /> Вопросы? WhatsApp{" "}
            {PARK_WHATSAPP.display}
          </a>
          <p className="px-1 text-[11px] leading-snug text-(--c-muted)">
            Фото: Wikimedia Commons - Photo Dharma (CC BY 2.0), Reinhard Onasch
            (CC BY-SA 3.0), Jakub Hałun (CC BY 4.0), Diego Delso (CC BY-SA 3.0),
            Adam Jones (CC BY-SA 2.0).
          </p>
        </div>
      </main>
    </div>
  );
}
