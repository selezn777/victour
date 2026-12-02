// Яхта Marmoris (партнёр с 30.11, Олег). Бронирование по шагам на /yacht (Виктор 02.12:
// «их сайт без помощи не разберёшь, у нас - чётенько, поэтапно, всё можно потыкать»).
// Цены розничные, утверждены Виктором 30.11-01.12; партнёрские (что отдаём Олегу) здесь не храним.
// Шаги и проверка полей общие для браузера и сервера.

import { FT_RUB_RATE, toPassportLatin } from "@/lib/fasttrack"

export { toPassportLatin }

export type YTour = "sunset" | "tropical"
export type YSeat = "sky" | "ocean" | "whole"

export const Y_TOURS: { id: YTour; title: string; time: string; note: string; program: string[] }[] = [
  {
    id: "sunset",
    title: "Вечер с салютом",
    time: "15:00 - 20:30",
    note: "закат в море, ужин и салют у Моста поцелуев",
    program: [
      "15:00 выход, шампанское и фрукты",
      "16:00 купание, снорклинг, сап, рыбалка, горка",
      "17:45 закат в море",
      "18:00 ужин-буфет на борту",
      "19:00 идём к Мосту поцелуев, диджей",
      "19:45 салют с воды",
      "20:30 возвращение",
    ],
  },
  {
    id: "tropical",
    title: "Утро у островов",
    time: "08:30 - 13:30",
    note: "купание, снорклинг и обед-буфет",
    program: [
      "08:30 выход, шампанское и фрукты",
      "10:00 купание, снорклинг, сап, рыбалка, горка",
      "12:00 обед-буфет на борту",
      "13:30 возвращение",
    ],
  },
]

/** Цена места со взрослого, $ (дети 4-11 - половина, до 4 лет бесплатно) */
export const Y_SEAT_USD: Record<YTour, { sky: number; ocean: number }> = {
  sunset: { sky: 125, ocean: 110 },
  tropical: { sky: 115, ocean: 105 },
}
/** Вся яхта Marmoris 68 только для вашей компании, до 12 гостей */
export const Y_WHOLE_USD: Record<YTour, number> = { sunset: 1550, tropical: 1450 }
export const Y_WHOLE_MAX = 12
export const Y_MAX_PEOPLE = 35

export const Y_SEATS: { id: YSeat; title: string; note: string }[] = [
  { id: "sky", title: "Верхняя палуба Sky Lounge", note: "лучший вид на закат и салют, 15 мест" },
  { id: "ocean", title: "Нижняя палуба Ocean", note: "у буфета и выхода к воде, 20 мест" },
  { id: "whole", title: "Вся яхта для вашей компании", note: `Marmoris 68, до ${Y_WHOLE_MAX} гостей, без чужих людей` },
]

export const Y_VND_RATE = 25_800

/** Трансфер Marmoris туда-обратно, ₫ за гостя по размеру компании: 1-2 / 3-4 / 5-7 / 8-10; от 11 гостей бесплатно */
export type YZone = { id: string; label: string; note: string; vnd: [number, number, number, number] | null }
export const Y_ZONES: YZone[] = [
  { id: "center", label: "Центр", note: "Зыонг Донг, Чан Фу, Кыа Лап, Суой Май", vnd: [0, 0, 0, 0] },
  { id: "ongLang", label: "Онг Ланг и запад", note: "Онг Ланг, Гань Зё, Зинь Ба, Бунг Гой", vnd: [100_000, 70_000, 50_000, 20_000] },
  { id: "cuaCan", label: "Кыа Кан", note: "Mövenpick, Chez Carole, Green Bay", vnd: [150_000, 100_000, 50_000, 30_000] },
  { id: "north", label: "Север", note: "Vinpearl, Grand World, Sheraton, Melia, Crown, Fusion", vnd: [200_000, 150_000, 100_000, 50_000] },
  { id: "other", label: "Другое место", note: "посчитаем и напишем", vnd: null },
]
export const findYZone = (id: string | null | undefined) => Y_ZONES.find((z) => z.id === id)

const NORTH = /vin\s?pearl|vin\s?oasis|grand\s?world|sheraton|melia|crown|fusion|pepper\s?corn|nam\s?nghi|ganh\s?dau|винп[её]рл|гранд\s?ворлд|шератон|мелия|краун|фьюжн/i
const CUA_CAN = /m[oö]venpick|chez\s?carole|green\s?bay|cua\s?can|мёвенпик|мовенпик|кыа\s?кан/i
const ONG_LANG = /ong\s?lang|ze\s?shell|онг\s?ланг/i
export function guessYZone(hotel: string): string | null {
  if (hotel.trim().length < 3) return null
  if (NORTH.test(hotel)) return "north"
  if (CUA_CAN.test(hotel)) return "cuaCan"
  if (ONG_LANG.test(hotel)) return "ongLang"
  return null
}

export type YDraft = {
  tour: YTour
  date: string
  seat: YSeat
  adults: number
  kids: number
  babies: number
  transfer: boolean
  zone: string | null
  hotel: string
  room: string
  name: string
  nameEn: string
  whatsapp: string
  birthday: boolean
  ruCard: boolean
  comment: string
}

export type YQuote = {
  seatsUsd: number
  /** null - трансфер посчитаем вручную */
  transferUsd: number | null
  totalUsd: number | null
  prepayUsd: number
  cashUsd: number | null
}

const guestsOf = (d: Pick<YDraft, "adults" | "kids" | "babies">) => d.adults + d.kids + d.babies

export function yTransferUsd(zoneId: string | null, guests: number, paying: number): number | null {
  const z = findYZone(zoneId)
  if (!z || !z.vnd) return null
  if (guests >= 11) return 0
  const per = z.vnd[guests <= 2 ? 0 : guests <= 4 ? 1 : guests <= 7 ? 2 : 3]
  return Math.ceil((per * paying) / Y_VND_RATE)
}

/** Предоплата: не меньше 10%, и чтобы на месте осталась сумма, кратная $50 */
export function yPrepay(total: number): number {
  const min = Math.ceil(total * 0.1)
  const cash = Math.floor((total - min) / 50) * 50
  return total - cash
}

export function yQuote(d: Pick<YDraft, "tour" | "seat" | "adults" | "kids" | "babies" | "transfer" | "zone">): YQuote {
  const seatsUsd =
    d.seat === "whole" ? Y_WHOLE_USD[d.tour] : d.adults * Y_SEAT_USD[d.tour][d.seat] + Math.ceil(d.kids * Y_SEAT_USD[d.tour][d.seat] * 0.5)
  const transferUsd = d.transfer ? yTransferUsd(d.zone, guestsOf(d), d.adults + d.kids) : 0
  const totalUsd = transferUsd === null ? null : seatsUsd + transferUsd
  const prepayUsd = yPrepay(totalUsd ?? seatsUsd)
  return { seatsUsd, transferUsd, totalUsd, prepayUsd, cashUsd: totalUsd === null ? null : totalUsd - prepayUsd }
}

export const yRub = (usd: number) => `${Math.round(usd * FT_RUB_RATE).toLocaleString("ru-RU")} ₽`

export const Y_STEPS = [
  { id: "when", title: "Когда" },
  { id: "seat", title: "Где сидеть" },
  { id: "who", title: "Кто едет" },
  { id: "pickup", title: "Откуда забрать" },
  { id: "contact", title: "Контакты" },
  { id: "check", title: "Проверьте" },
] as const
export type YStepId = (typeof Y_STEPS)[number]["id"]

const MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"]
export function yDateRu(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number)
  if (!y || !m || !d) return iso
  const wd = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"][new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
  return `${d} ${MONTHS[m - 1]}, ${wd}`
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "")
const int = (v: unknown, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.floor(Number(v) || 0)))

export function normalizeY(b: Record<string, unknown>): YDraft {
  return {
    tour: b.tour === "tropical" ? "tropical" : "sunset",
    date: str(b.date, 10),
    seat: b.seat === "ocean" || b.seat === "whole" ? b.seat : "sky",
    adults: int(b.adults, 1, Y_MAX_PEOPLE),
    kids: int(b.kids, 0, Y_MAX_PEOPLE),
    babies: int(b.babies, 0, Y_MAX_PEOPLE),
    transfer: b.transfer !== false,
    zone: typeof b.zone === "string" && findYZone(b.zone) ? b.zone : null,
    hotel: str(b.hotel, 120),
    room: str(b.room, 20),
    name: str(b.name, 80),
    nameEn: str(b.nameEn, 80).toUpperCase(),
    whatsapp: str(b.whatsapp, 30),
    birthday: b.birthday === true,
    ruCard: b.ruCard !== false,
    comment: str(b.comment, 500),
  }
}

export function validateYStep(step: YStepId, d: YDraft, today: string): Record<string, string> {
  const e: Record<string, string> = {}
  if (step === "when" || step === "check") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) e.date = "Выберите дату"
    else if (today && d.date < today) e.date = "Дата уже прошла"
  }
  if (step === "who" || step === "check") {
    if (guestsOf(d) > Y_MAX_PEOPLE) e.adults = `Больше ${Y_MAX_PEOPLE} гостей - напишите нам, соберём отдельно`
    if (d.seat === "whole" && guestsOf(d) > Y_WHOLE_MAX) e.adults = `На всю яхту - до ${Y_WHOLE_MAX} гостей вместе с детьми`
  }
  if (step === "pickup" || step === "check") {
    if (d.transfer && d.hotel.length < 2) e.hotel = "Напишите отель, откуда забрать"
    if (d.transfer && !d.zone) e.zone = "Выберите район"
  }
  if (step === "contact" || step === "check") {
    if (d.name.length < 2) e.name = "Как к вам обращаться"
    if (!/^[A-Z][A-Z\s'-]+$/.test(d.nameEn)) e.nameEn = "Имя латиницей, как в паспорте"
    if (d.whatsapp.replace(/\D/g, "").length < 8) e.whatsapp = "Номер WhatsApp для связи"
  }
  return e
}

export function validateYBooking(b: Record<string, unknown>, today: string): { ok: true; data: YDraft } | { ok: false; errors: Record<string, string>; step: YStepId } {
  const d = normalizeY(b)
  for (const s of Y_STEPS) {
    const e = validateYStep(s.id, d, today)
    if (Object.keys(e).length) return { ok: false, errors: e, step: s.id }
  }
  return { ok: true, data: d }
}
