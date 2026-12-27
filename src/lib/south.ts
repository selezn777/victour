// The same calculation is used for the preview and the server-side enquiry.
// No seat, guide or restaurant is reserved by choosing a configuration.
export const southSlug = { bavaria: "phuquoc-yug2", hilton: "phuquoc-sunset-town" } as const
export const days = { cable: "Хон Тхом на канатке", beach: "Бай Сао без канатки", town: "Только вечер" } as const
export const seats = { standard: "Sun Bavaria", view: "Sun Bavaria у воды", balcony: "Балкон Hilton" } as const
export const passes = { none: "Обычная посадка", silver: "WOW Silver", gold: "WOW Gold" } as const
export const heights = {
  unknown: "Пока не знаю",
  small: "До 100 см",
  medium: "100–140 см",
  tall: "Выше 140 см",
} as const
export type Choice = {
  day: keyof typeof days
  seat: keyof typeof seats
  pass: keyof typeof passes
  extraShow: boolean
  guide: boolean
  lunch: boolean
  adults: number
  kids: (keyof typeof heights)[]
  date: string
  hotel: string
}
export type Prices = {
  group: Record<number, number>
  balcony: Record<number, number>
  rate: number
  extras: Record<string, number>
}
export const initial: Choice = {
  day: "cable",
  seat: "standard",
  pass: "none",
  extraShow: false,
  guide: false,
  lunch: false,
  adults: 2,
  kids: [],
  date: "",
  hotel: "",
}
export const localToday = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date())
export const dateLabel = (value: string) => (value ? value.split("-").reverse().join(".") : "Дата открыта")
export const fmt = (v: number) => v.toLocaleString("ru-RU", { maximumFractionDigits: 2 })
export const usd = (n: number) => "$" + fmt(n)
export const vnd = (n: number) => fmt(n) + " ₫"
export function catalog(
  group: { guestCount: number; priceAdultUsd: number }[],
  balcony: typeof group,
  rate: number,
  extras: { key: string; price?: string }[],
): Prices {
  const tiers = (values: typeof group) =>
    Object.fromEntries(values.map((t) => [t.guestCount, t.guestCount * t.priceAdultUsd]))
  // Only accept a single explicit price. If the catalog changes to a range, request a quote.
  const parts: Record<string, number> = {}
  for (const { key, price } of extras) {
    const match = /^(\d+(?:[\s\u00A0]\d{3})*)K\s*₫$/.exec(price ?? "")
    if (match) parts[key] = Number(match[1].replace(/\s/g, "")) * 1000
  }
  return { group: tiers(group), balcony: tiers(balcony), rate, extras: parts }
}
export function normalize(s: Choice): Choice {
  const island = s.day === "cable"
  const balcony = s.seat === "balcony"
  return {
    ...s,
    pass: island ? s.pass : "none",
    extraShow: !balcony && s.extraShow,
    guide: island && s.guide,
    lunch: island && balcony && s.lunch,
  }
}
const has = (obj: object, v: unknown) => typeof v === "string" && Object.prototype.hasOwnProperty.call(obj, v)
export function readChoice(input: unknown, today: string): Choice | null {
  if (!input || typeof input !== "object") return null
  const q = input as Choice
  if (
    !has(days, q.day) ||
    !has(seats, q.seat) ||
    !has(passes, q.pass) ||
    ![q.guide, q.extraShow, q.lunch].every((v) => typeof v === "boolean") ||
    !Number.isInteger(q.adults) ||
    q.adults < 1 ||
    !Array.isArray(q.kids) ||
    q.adults + q.kids.length > 13 ||
    !q.kids.every((v) => has(heights, v)) ||
    typeof q.hotel !== "string" ||
    q.hotel.length > 80 ||
    /[\p{Cc}\p{Cf}]/u.test(q.hotel) ||
    typeof q.date !== "string"
  )
    return null
  if (q.date) {
    const d = new Date(q.date + "T00:00:00Z")
    if (
      !/^20\d{2}-\d{2}-\d{2}$/.test(q.date) ||
      q.date < today ||
      !Number.isFinite(d.valueOf()) ||
      d.toISOString().slice(0, 10) !== q.date
    )
      return null
  }
  const clean = normalize({
    day: q.day,
    seat: q.seat,
    pass: q.pass,
    extraShow: q.extraShow,
    guide: q.guide,
    lunch: q.lunch,
    adults: q.adults,
    kids: q.kids,
    date: q.date,
    hotel: q.hotel.trim(),
  })
  if (
    q.pass !== clean.pass ||
    q.extraShow !== clean.extraShow ||
    q.guide !== clean.guide ||
    q.lunch !== clean.lunch
  )
    return null
  return clean
}
export function quote(choice: Choice, p: Prices) {
  const s = normalize(choice)
  const guests = s.adults + s.kids.length
  const cable = s.day === "cable",
    hilton = s.seat === "balcony"
  const both = hilton || s.extraShow
  const seatCount = guests <= 4 ? 4 : guests <= 8 ? 8 : 16
  const variant = days[s.day] + " · " + seats[s.seat]
  const slug = hilton ? southSlug.hilton : southSlug.bavaria
  const child = s.kids.some((h) => h !== "tall")
  const dateSpecial = /-(12-31|01-01)$/.test(s.date)
  const base = cable
    ? ((hilton ? p.balcony : p.group)[guests] ?? null)
    : !hilton && guests === 2
      ? s.day === "town"
        ? 300
        : 410
      : null
  const items: { name: string; amount: number; currency: "USD" | "VND" }[] = []
  const checks: string[] = []
  if (base != null)
    items.push({
      name: child ? "База по полному тарифу" : "Программа на " + guests + " чел.",
      amount: base,
      currency: "USD",
    })
  if (base == null) checks.push(cable ? "тариф на ваш состав" : "стоимость программы без канатки")
  if (!cable && base !== null) checks.push("выезд из вашего отеля по тарифу из центра")
  if (child) checks.push("детские билеты по росту")
  if (dateSpecial) checks.push("праздничный тариф и расписание")
  if (hilton && guests > 4) checks.push("рассадку и депозит для всей компании")
  if (s.guide) {
    if (hilton) items.push({ name: "Гид на острове", amount: 35, currency: "USD" })
    else checks.push("стоимость сопровождения на острове")
  }
  const extra = (key: string, qty: number, label: string) => {
    const price = p.extras[key]
    if (!price || qty === 0) {
      checks.push(label)
      return
    }
    items.push({ name: label + (qty > 1 ? " × " + qty : ""), amount: price * qty, currency: "VND" })
  }
  if (s.seat === "view") extra("bavaria_vip" + seatCount, 1, "Стол до " + seatCount + " гостей")
  const counted = s.adults + s.kids.filter((h) => h === "tall").length
  if (s.pass !== "none") {
    extra("wow_" + s.pass, counted, passes[s.pass] + " для гостей")
    checks.push(s.pass === "silver" ? "направления и тариф Silver" : "условия Gold на дату")
    if (s.guide) checks.push("проход сопровождающего")
  }
  if (s.extraShow) {
    extra("kiss_show", counted, "Трибуна Kiss of the Sea")
    if (cable) items.push({ name: "Дополнительный час", amount: 20, currency: "USD" })
    else checks.push("время обратной машины")
  }
  if (s.lunch) checks.push("комбо с обедом вместо обычного билета")
  const dollars = items.filter((i) => i.currency === "USD").reduce((n, i) => n + i.amount, 0)
  const dong = items.filter((i) => i.currency === "VND").reduce((n, i) => n + i.amount, 0)
  const estimate = base === null ? null : dollars + (dong && p.rate > 0 ? dong / p.rate : 0)
  const total = estimate == null ? null : Math.ceil(estimate)
  const amount = total === null ? "По запросу" : (dong || checks.length ? "≈ " : "") + usd(total)
  const deposit = !hilton && cable && !checks.length && !dong && !s.extraShow && base !== null ? base / 10 : null
  const details = [
    variant,
    s.extraShow ? "Трибуна Kiss of the Sea" : "",
    cable ? passes[s.pass] : "",
    s.guide ? "Гид на острове" : "",
    s.lunch ? "Комбо с обедом" : "",
    dateLabel(s.date),
    s.hotel,
    s.adults + " взр.",
    s.kids.length ? "Дети " + s.kids.map((k) => heights[k]).join(", ") : "",
  ]
    .filter(Boolean)
    .join(" · ")
  const calculation = [
    base === null ? "База по запросу" : "",
    ...items.map((i) => i.name + " " + (i.currency === "USD" ? usd(i.amount) : vnd(i.amount))),
    total !== null ? "За всех " + amount : "",
    dong && total !== null ? "Курс " + fmt(p.rate) + " ₫/$" : "",
    deposit !== null
      ? "Аванс " + usd(deposit) + ", остаток " + usd(dollars - deposit)
      : "Предоплата после расчёта",
    checks.length ? "Проверить " + checks.join(", ") : "",
  ]
    .filter(Boolean)
    .join(" · ")
  const fingerprint = [base, dollars, dong, dong ? p.rate : 0, checks, deposit].join("|")
  return {
    s,
    guests,
    cable,
    hilton,
    both,
    variant,
    slug,
    child,
    base,
    items,
    checks,
    dollars,
    dong,
    total,
    amount,
    deposit,
    details,
    calculation,
    fingerprint,
    seatCount,
  }
}
export type Quote = ReturnType<typeof quote>
export function route(q: Quote) {
  const { s, cable, hilton, both } = q
  const stops: string[][] = []
  if (cable) {
    stops.push([
      hilton ? "10:00" : "08:30",
      "Из отеля к канатной дороге",
      "Поедем своей компанией. Из кабинки видно рыбацкие лодки и острова к югу от Фукуока.",
    ])
    stops.push([
      "Днём",
      "Остров Хон Тхом",
      (s.guide ? "Гид едет с вами. " : "На острове гуляете сами, гид встретит у станции в городе. ") +
        (hilton
          ? s.lunch
            ? "Проверим билет с обедом в Mango."
            : "Обед выбираете и оплачиваете на месте."
          : "Можно начать с аттракционов или ленивой реки в Aquatopia. Шведский стол на острове уже в цене."),
    ])
    stops.push([
      "15:10",
      "Обратно над морем",
      "Заложим запас до заката, чтобы успеть переодеться и спокойно вернуться в город.",
    ])
  } else if (s.day === "beach") {
    stops.push([
      "13:30",
      "Из отеля на Бай Сао",
      "Оставим утро свободным. После обеда заедем на пляж, чтобы искупаться и отдохнуть перед прогулкой. Возьмите сухую одежду.",
    ])
  } else {
    stops.push([
      "К закату",
      "Из отеля в Сансет Таун",
      "Подберём выезд по району отеля. Сделаем короткую прогулку у моря и оставим время на ужин.",
    ])
  }
  if (s.day !== "town")
    stops.push([
      "16:30",
      "Сансет Таун",
      !cable && hilton
        ? "Прогуляемся по набережной, отдельно проверим билеты на мост."
        : hilton
          ? "Заглянем в Apollo Cafe, затем пройдём по Мосту Поцелуев. Кофе и билет включены."
          : "На электрокаре проедем по цветным кварталам и зайдём на Мост Поцелуев, пока светло.",
    ])
  stops.push([
    "18:15",
    hilton ? "Ужин на балконе Hilton" : "Ужин в Sun Bavaria",
    hilton
      ? cable
        ? "В счёт ужина уже заложено 3 500 000 ₫ на стол. Сверх этой суммы доплачиваете на месте."
        : "Проверим стол и сумму, которую можно потратить на ужин."
      : s.seat === "view"
        ? "Заранее запросим стол у воды. Сектор и место подтвердим по схеме ресторана."
        : "Обычная рассадка в ресторане. Для вида у самой воды стол запрашиваем отдельно.",
  ])
  stops.push([
    "19:30",
    "Symphony of the Sea",
    hilton
      ? "Вид на бухту сверху. После первого шоу за столом можно спокойно дождаться второго."
      : "Смотрим шоу на воде за ужином. Дальше можно ехать домой или остаться на второе шоу.",
  ])
  if (both)
    stops.push([
      "21:00",
      "Kiss of the Sea",
      hilton
        ? "Остаёмся на балконе. Видно панораму и салют, мелкие детали лучше различимы с трибун."
        : "После ужина переходим на трибуну поближе к водному экрану. На переход оставим запас времени.",
    ])
  stops.push([
    both ? "~22:30" : "~21:00",
    "Обратно в отель",
    "Заранее договоримся, где будет ждать водитель. Время возвращения зависит от района отеля.",
  ])
  return stops
}
