import Link from "next/link"
import Image from "@/components/img"
import { victorChat } from "@/lib/tour-source"
export const metadata = {
  title: "VIP на Фукуоке · ВикТур",
  description: "Частные маршруты, яхты, парки и премиальные трансферы на Фукуоке.",
}
const services = [
  [
    "Яхта целиком",
    "Только ваша компания и экипаж. Сравним утро, закат и полный день с остановкой на острове.",
    "/yacht/marmoris-anchor-v1.jpg",
    "/tours/phuquoc-yakhta",
  ],
  [
    "Super VIP Safari",
    "Согласуем время сафари, вариант багги и машину. После парка можно добавить Гранд Ворлд и пляж морских звёзд.",
    "/phuquoc/safari-giraffe-buggy.webp",
  ],
  [
    "VinWonders под ключ",
    "Спланируем аттракционы и шоу по возрасту детей. Отдельно проверим электрокар и обед в океанариуме.",
    "/phuquoc/vinwonders.jpg",
  ],
  [
    "Сансет Таун · балкон Hilton",
    "Прогуляемся по набережной к закату. Уточним наличие столика с видом на вечернее шоу и условия депозита.",
    "/phuquoc/honthom-town.jpg",
  ],
  [
    "Частный катер",
    "Южные острова в вашем темпе. Обсудим остановки для купания, обед и обратную дорогу по канатке.",
    "/phuquoc/honthom-aerial.jpg",
    "/tours/phuquoc-ostrova",
  ],
  [
    "Сопровождение на весь отпуск",
    "Соберём дни у моря, выезды и вечерние программы в один план. Согласуем личное сопровождение и все переезды.",
    "/yacht/marmoris-sunset-v1.jpg",
  ],
  [
    "VIP-трансфер и Fast Track",
    "Подберём автомобиль под гостей и багаж. Уточним встречу у рейса и возможность ускоренного паспортного контроля.",
    "/fasttrack/arrival-hall.jpg",
    "/fasttrack",
  ],
]
function ask(title: string) {
  return (
    victorChat +
    encodeURIComponent(
      "Виктор, здравствуйте! Интересует " + title + ". Подскажите, какие есть варианты и сколько это стоит?",
    )
  )
}
export default function Vip() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 pt-5 pb-16">
      <nav className="flex justify-between">
        <Link href="/" className="font-heading font-bold">
          ВикТур
        </Link>
        <Link href="/tours">Все туры →</Link>
      </nav>
      <p className="mt-10 text-xs font-bold tracking-[.25em] text-amber-200">ФУКУОК / VIP</p>
      <h1 className="mt-3 max-w-2xl font-heading text-3xl font-semibold sm:text-5xl">Остров в вашем темпе</h1>
      <p className="mt-4 max-w-xl leading-relaxed text-emerald-50/80">
        Расскажите, когда вы на острове и сколько вас. Виктор проверит доступность, согласует детали и пришлёт
        стоимость за всю компанию до бронирования.
      </p>
      <div className="mt-7 grid gap-5 sm:grid-cols-2">
        {services.map(([title, detail, pic, url], i) => (
          <article
            id={"vip-" + (i + 1)}
            key={title}
            className="flex flex-col overflow-hidden rounded-2xl border border-amber-200/20 bg-card"
          >
            <Image
              src={pic}
              alt={title}
              width={750}
              height={410}
              priority={!i}
              sizes="(max-width: 640px) 94vw, 494px"
              className="aspect-[2/1] w-full object-cover"
            />
            <div className="flex flex-1 flex-col p-5">
              <h2 className="font-heading text-xl font-semibold">{title}</h2>
              <p className="mt-2 mb-5 flex-1 leading-relaxed text-emerald-50/80">{detail}</p>
              <a
                href={ask(title)}
                className="rounded-xl bg-amber-200 px-3 py-3 text-center font-semibold text-emerald-950"
              >
                Узнать цену в WhatsApp ↗
              </a>
              {url && (
                <Link href={url} className="mt-4 text-center text-sm text-emerald-200">
                  {i === 6 ? "Оформить Fast Track" : "Посмотреть базовую программу"} →
                </Link>
              )}
            </div>
          </article>
        ))}
      </div>
    </main>
  )
}
