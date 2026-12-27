"use client"
import { useState, useRef, type FormEvent, type ReactNode } from "react"
import {
  ArrowDown,
  ArrowRight,
  Check,
  ChevronRight,
  Clock3,
  UsersRound,
  Plus,
  Minus,
  Link2,
  Copy,
  MapPin,
  Printer,
  Tickets,
  Sunset,
  TramFront,
  Waves,
} from "lucide-react"
import {
  dateLabel,
  days,
  fmt,
  heights,
  initial,
  localToday,
  normalize,
  passes,
  quote,
  route,
  seats,
  usd,
  vnd,
  type Choice,
  type Prices,
  type Quote,
} from "../../lib/south"
import { journey } from "../../lib/tour-source"

function Option({
  title,
  text,
  selected,
  onSelect,
  tag,
  icon,
}: {
  title: string
  text: string
  selected: boolean
  onSelect: () => void
  tag?: string
  icon?: ReactNode
}) {
  return (
    <button type="button" aria-pressed={selected} className="so-option" onClick={onSelect}>
      {icon}
      <span>
        <strong>{title}</strong>
        <span>{text}</span>
        {tag && <b>{tag}</b>}
      </span>
      <i>{selected && <Check size={15} />}</i>
    </button>
  )
}
function Counter({
  title,
  value,
  onSet,
  min,
  max,
}: {
  title: string
  value: number
  onSet: (n: number) => void
  min: number
  max: number
}) {
  return (
    <div className="so-count">
      <b>{title}</b>
      <div>
        <button aria-label={"Уменьшить · " + title} disabled={value <= min} onClick={() => onSet(value - 1)}>
          <Minus size={17} />
        </button>
        <strong>{value}</strong>
        <button aria-label={"Добавить · " + title} disabled={value >= max} onClick={() => onSet(value + 1)}>
          <Plus size={17} />
        </button>
      </div>
    </div>
  )
}
function Why({ q }: { q: Quote }) {
  return (
    <section className="so-why">
      <h2>Чем отличается от групповой экскурсии?</h2>
      <p>
        Если нужен только билет и устраивает общее расписание, у туроператора может выйти дешевле. У нас машина и
        русскоязычный гид только для вашей компании.
      </p>
      <ul>
        <li>
          <b>Из отеля без сбора группы.</b>{" "}
          {q.cable
            ? "Заранее подберём рейс канатки и оставим время на обратную дорогу перед шоу."
            : "Подстроим выезд под ваш отель. Не придётся с утра ехать на остров ради вечернего шоу."}
        </li>
        <li>
          <b>В вашем темпе.</b>{" "}
          {q.cable
            ? !q.s.guide
              ? "Подскажем маршрут по острову, а в городе вас встретит гид."
              : "Если детям понравятся горки, можно подольше остаться в парке и сократить прогулку по городу."
            : "Можно сократить прогулку, дольше посидеть у моря или сразу поехать к ресторану."}
        </li>
        <li>
          <b>Сразу понятно, откуда смотреть.</b>{" "}
          {q.hilton
            ? "За ужином с балкона видно оба шоу. При желании рассмотреть водный экран вблизи лучше выбрать трибуну."
            : "До оплаты уточним, какой сектор доступен и сколько стоит стол ближе к воде."}
        </li>
        {q.cable && (
          <li>
            <b>Отдельная очередь на посадку.</b> WOW Pass выбираем под дату. Если людей мало или проход уже входит
            в ваши билеты, второй раз за него не платим.
          </li>
        )}
        <li>
          <b>После салюта.</b> Заранее покажем, где встретиться с водителем. Искать машину в толпе не придётся.
        </li>
      </ul>
    </section>
  )
}
function brief(q: Quote) {
  const { s, cable, hilton } = q
  return [
    "ВикТур · Юг Фукуока",
    q.details,
    "",
    "Заберём вас из отеля на своей машине. С вами будет русскоязычный гид.",
    ...route(q).map(([hr, name, detail]) => hr + " · " + name + "\n" + detail),
    "",
    "Время примерное, расписание проверим на дату поездки.",
    s.pass !== "none"
      ? passes[s.pass] + " даёт приоритет на посадке в общую кабину. Уточним направления и правила на вашу дату."
      : "",
    cable && !hilton ? "Полотенца и шкафчики в аквапарке при необходимости оплачиваются отдельно." : "",
    s.day === "beach" ? "Заказы на пляже и лежаки оплачиваются отдельно." : "",
    "",
    q.calculation,
    q.deposit != null
      ? "Для брони после проверки даты понадобится 10% предоплаты."
      : "Сумму к оплате согласуем после проверки мест и билетов.",
    "",
    "Если вам подходит такой день, " +
      (s.date
        ? s.hotel
          ? "проверю места на " + dateLabel(s.date) + " 🤗"
          : "подскажите, из какого отеля вас забрать?"
        : "на какую дату посмотреть места?"),
  ]
    .filter((v) => v !== null)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
}
function ChoiceDate({ s, change, today }: { s: Choice; change: (c: Partial<Choice>) => void; today: string }) {
  return (
    <div className="so-fields">
      <label>
        Когда хотите поехать?
        <input type="date" value={s.date} min={today} onChange={(e) => change({ date: e.target.value })} />
      </label>
      <label>
        Где остановитесь?
        <input
          placeholder="Отель или район"
          maxLength={80}
          value={s.hotel}
          onChange={(e) => change({ hotel: e.target.value })}
        />
      </label>
    </div>
  )
}
export function Builder({
  prices,
  start = initial,
  offline = false,
  today = localToday(),
}: {
  prices: Prices
  start?: Choice
  offline?: boolean
  today?: string
}) {
  const [choice, set] = useState<Choice>(start)
  const [copy, setCopy] = useState("")
  const [fallback, setFallback] = useState("")
  const [status, report] = useState("")
  const locked = useRef(false)
  const [phone, setPhone] = useState("")
  const [consent, agree] = useState(false)
  const [sent, done] = useState(false)
  const q = quote(choice, prices)
  const { s, cable, hilton, both, guests } = q
  function change(fields: Partial<Choice>) {
    if (locked.current || sent) return
    set(normalize({ ...s, ...fields }))
    setCopy("")
    setFallback("")
    report("")
  }
  const steps = route(q)
  const passAmount = (key: string) =>
    prices.extras[key] ? vnd(prices.extras[key]) + " за гостя" : "Тариф уточним"
  const tablePrice = prices.extras["bavaria_vip" + q.seatCount]
  const first = steps[0][0],
    end = steps[steps.length - 1][0].slice(1)
  const invalid = !!s.date && s.date < today
  const hint =
    s.day === "town"
      ? "Для тех, кто хочет оставить день свободным и выбраться к закату."
      : s.day === "beach"
        ? "Для тех, кто любит море и не хочет ехать по канатной дороге."
        : hilton
          ? "Днём гуляете по острову, вечером оба шоу смотрите с одного балкона."
          : "Для тех, кто впервые на Фукуоке и хочет успеть на остров и шоу за один день."
  const dayPhoto = cable ? "cable" : s.day === "town" ? "show" : "bay"
  async function capture(link = false) {
    let text = brief(q)
    if (link) {
      const url = new URL("/south", location.origin)
      url.search = new URLSearchParams({
        day: s.day,
        seat: s.seat,
        pass: s.pass,
        n: String(s.adults),
        kids: s.kids.join(","),
        show: s.extraShow ? "1" : "0",
        guide: s.guide ? "1" : "0",
        lunch: s.lunch ? "1" : "0",
      }).toString()
      text = url.href
    }
    setFallback("")
    try {
      await navigator.clipboard.writeText(text)
      setCopy(link ? "Ссылка скопирована без телефона, отеля и даты" : "Программа и расчёт скопированы")
    } catch {
      setCopy("Выделите и скопируйте текст")
      setFallback(text)
    }
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (locked.current || sent || !consent || offline || invalid) return
    const num = phone.replace(/[()\s-]/g, "")
    if (!/^\+\d{8,15}$/.test(num)) {
      report("Укажите номер с кодом страны, начиная с +")
      return
    }
    locked.current = true
    report("Отправляем…")
    try {
      const r = await fetch("/api/tour-enquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: num,
          consent,
          slug: q.slug,
          guests,
          south: s,
          pricing: q.fingerprint,
          journey: journey(),
        }),
      })
      if (r.ok && (await r.json()).ok) {
        done(true)
        report(
          "Заявка принята. Проверим места, гида и стоимость, затем напишем в WhatsApp. Бронь и оплата ещё не оформлены.",
        )
      } else
        report(
          r.status === 409
            ? "Стоимость обновилась. Обновите страницу и проверьте расчёт."
            : r.status === 400
              ? "Проверьте номер с кодом страны и дату поездки."
              : "Не удалось подтвердить заявку. Сохраните программу и попробуйте позже.",
        )
    } catch {
      report("Не удалось проверить отправку. Можно повторить с тем же номером и выбором.")
    } finally {
      locked.current = false
    }
  }
  return (
    <div className={offline ? "so so-local" : "so"}>
      <div className="so-wrap">
        {offline && (
          <div className="so-brand">
            <strong>ВикТур</strong>
            <span>Фукуок　 /　 Индивидуальные туры</span>
          </div>
        )}
        <div className="so-hero">
          <div>
            <p className="so-kicker">ВЬЕТНАМ　 /　 ФУКУОК</p>
            <h1>
              Ваш день
              <br />
              на юге
            </h1>
            <p>
              Канатка над морем, пляж или сразу ужин у воды. Решите, с чего начнём, и посмотрите, как пройдёт
              вечер.
            </p>
            <a href="#start">
              Выбрать маршрут <ArrowDown size={17} />
            </a>
          </div>
        </div>
        <div className="so-grid">
          <div className="so-steps">
            <fieldset disabled={sent || status === "Отправляем…"}>
              <section id="start">
                <h2>
                  <span>01</span>Когда начнём?
                </h2>
                <Option
                  icon={<TramFront />}
                  selected={cable}
                  title="С утра на канатке"
                  text="Хон Тхом, аттракционы и закат в городе"
                  tag={hilton ? "С 10:00" : "С 08:30"}
                  onSelect={() => change({ day: "cable" })}
                />
                <Option
                  icon={<Waves />}
                  selected={s.day === "beach"}
                  title="После обеда на Бай Сао"
                  text="Пляж, прогулка и ужин-шоу без канатки"
                  tag={!hilton && guests === 2 ? "С 13:30 · около $410 из центра" : "С 13:30"}
                  onSelect={() => change({ day: "beach" })}
                />
                <Option
                  icon={<Sunset />}
                  selected={s.day === "town"}
                  title="Только Сансет Таун"
                  text="Без канатки и пляжа. Едем к закату и шоу"
                  tag={!hilton && guests === 2 ? "Вечером · около $300 из центра" : "Вечером"}
                  onSelect={() => change({ day: "town" })}
                />
                <p className="so-tip">{hint}</p>
              </section>
              <section>
                <h2>
                  <span>02</span>Сколько вас?
                </h2>
                <div className="so-counters">
                  <Counter
                    title="Взрослые"
                    value={s.adults}
                    min={1}
                    max={13 - s.kids.length}
                    onSet={(adults) => change({ adults })}
                  />
                  <Counter
                    title="Дети"
                    value={s.kids.length}
                    min={0}
                    max={13 - s.adults}
                    onSet={(n) =>
                      change({ kids: n > s.kids.length ? [...s.kids, "unknown"] : s.kids.slice(0, n) })
                    }
                  />
                </div>
                {s.kids.length > 0 && (
                  <>
                    <p>Детские билеты зависят от роста. Если пока не знаете, уточним перед покупкой.</p>
                    <div className="so-fields">
                      {s.kids.map((h, i) => (
                        <label key={i}>
                          Рост ребёнка {i + 1}
                          <select
                            value={h}
                            onChange={(e) =>
                              change({ kids: s.kids.map((v, j) => (j === i ? (e.target.value as typeof h) : v)) })
                            }
                          >
                            {Object.entries(heights).map(([key, label]) => (
                              <option key={key} value={key}>
                                {label}
                              </option>
                            ))}
                          </select>
                        </label>
                      ))}
                    </div>
                  </>
                )}
                <ChoiceDate s={s} change={change} today={today} />
                <small>
                  {invalid
                    ? "Эта дата уже прошла. Выберите другую."
                    : "Можно оставить пустыми. Дату, отель и время выезда согласуем в переписке."}
                </small>
              </section>
              <section>
                <h2>
                  <span>03</span>Откуда смотрим шоу?
                </h2>
                <div className="so-photo" data-scene="sunset">
                  <span>Закат в Сансет Тауне</span>
                </div>
                <Option
                  title="Ужин в Sun Bavaria"
                  text="Symphony of the Sea за ужином. Место у воды заранее не закреплено"
                  selected={s.seat === "standard"}
                  onSelect={() => change({ seat: "standard" })}
                />
                <Option
                  title="Стол у воды в Sun Bavaria"
                  text={"Подберём сектор по схеме. На вашу компанию нужен стол до " + q.seatCount + " человек"}
                  tag={tablePrice ? "+ " + vnd(tablePrice) + " за весь стол" : "Уточним наличие и тариф"}
                  selected={s.seat === "view"}
                  onSelect={() => change({ seat: "view" })}
                />
                <Option
                  title="Балкон Hilton"
                  text="Ужин по меню. Оба шоу и салют за своим столом, без перехода к трибунам"
                  tag={cable ? "Включено 3 500 000 ₫ на ужин" : "Стол и депозит по запросу"}
                  selected={hilton}
                  onSelect={() => change({ seat: "balcony" })}
                />
                {hilton ? (
                  <p className="so-tip">
                    С балкона открывается вся бухта. Если важнее детали шоу Kiss of the Sea, с трибуны их видно
                    ближе.{" "}
                    {cable
                      ? "Депозит идёт в счёт ужина один раз. Сверх него вы оплачиваете только то, что закажете."
                      : ""}
                  </p>
                ) : (
                  <label className="so-check">
                    <input
                      type="checkbox"
                      checked={s.extraShow}
                      onChange={(e) => change({ extraShow: e.target.checked })}
                    />
                    <span>
                      <b>Остаться на Kiss of the Sea</b>
                      <small>
                        После ужина перейдём на трибуну. {passAmount("kiss_show")}
                        {cable
                          ? " и $20 за дополнительный час на всю компанию."
                          : ". Стоимость продления уточним."}
                      </small>
                    </span>
                  </label>
                )}
              </section>
              {cable && (
                <section>
                  <h2>
                    <span>04</span>Как попасть на остров?
                  </h2>
                  <p>
                    Билет на канатку уже включён. В дни, когда много людей, можно выбрать отдельную очередь на
                    посадку. Кабина общая во всех трёх вариантах.
                  </p>
                  <Option
                    title="Обычная посадка"
                    text="Если спешить некуда, можно сэкономить"
                    tag="Включено"
                    selected={s.pass === "none"}
                    onSelect={() => change({ pass: "none" })}
                  />
                  <Option
                    title="WOW Silver"
                    text="Приоритет на канатке. Проверим, на какие направления он действует в день поездки"
                    tag={"Ориентир · " + passAmount("wow_silver")}
                    selected={s.pass === "silver"}
                    onSelect={() => change({ pass: "silver" })}
                  />
                  <Option
                    title="WOW Gold"
                    text="Приоритет на канатке и отдельных аттракционах. Удобно, если дети хотят успеть на горки"
                    tag={"Ориентир · " + passAmount("wow_gold")}
                    selected={s.pass === "gold"}
                    onSelect={() => change({ pass: "gold" })}
                  />
                  {s.pass !== "none" && (
                    <p className="so-tip">
                      Проверим, есть ли у вас льгота по авиабилету. Фасттрек сокращает ожидание, но не меняет часы
                      работы канатки.
                    </p>
                  )}
                  <>
                    <label className="so-check">
                      <input
                        type="checkbox"
                        checked={s.guide}
                        onChange={(e) => change({ guide: e.target.checked })}
                      />
                      <span>
                        Гид едет с нами на остров{hilton ? " · +$35" : " · по запросу"}
                        <small>Обычно гид встречает вас в городе после канатки.</small>
                      </span>
                    </label>
                    {hilton && (
                      <label className="so-check">
                        <input
                          type="checkbox"
                          checked={s.lunch}
                          onChange={(e) => change({ lunch: e.target.checked })}
                        />
                        <span>
                          Добавить обед в Mango
                          <small>Проверим доплату за комбо с обедом. Саму канатку второй раз не считаем.</small>
                        </span>
                      </label>
                    )}
                  </>
                </section>
              )}
            </fieldset>
            <section id="plan">
              <h2>Как пройдёт {s.day === "town" ? "вечер" : "день"}</h2>
              <div className="so-photo" data-scene={dayPhoto}>
                <span>{days[s.day]}</span>
              </div>
              <ol>
                {steps.map(([time, name, description]) => (
                  <li key={name}>
                    <time>{time}</time>
                    <div>
                      <b>{name}</b>
                      <p>{description}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <small>
                Время ориентировочное. До оплаты проверим расписание на вашу дату, стол, билеты и гида. При плохой
                погоде программа шоу может измениться.
              </small>
            </section>
            <Why q={q} />
          </div>
          <aside id="sum">
            <div className="so-summary">
              <p className="so-kicker">ВАША ПОЕЗДКА</p>
              <h2>{days[s.day]}</h2>
              <p>
                {seats[s.seat]}
                {both ? " · Два шоу" : " · Одно шоу"}
              </p>
              <div className="so-icons">
                <span>
                  <Clock3 size={16} />
                  {first} – {end}
                </span>
                <span>
                  <UsersRound size={16} />
                  {guests} чел.
                </span>
                {s.date && (
                  <span>
                    <MapPin size={16} />
                    {dateLabel(s.date)}
                  </span>
                )}
              </div>
              <div className="so-bill" aria-live="polite">
                {q.base === null && (
                  <div>
                    <span>Программа</span>
                    <b>По запросу</b>
                  </div>
                )}
                {q.items.map((i) => (
                  <div key={i.name}>
                    <span>{i.name}</span>
                    <b>{i.currency === "USD" ? usd(i.amount) : vnd(i.amount)}</b>
                  </div>
                ))}
                <div className="so-total">
                  <span>
                    {q.base === null ? "Расчёт" : q.checks.length ? "Ориентир за всех" : "За всю компанию"}
                  </span>
                  <strong>{q.amount}</strong>
                </div>
                {q.dong > 0 && q.base !== null && (
                  <small>
                    Сумма в долларах округлена вверх по курсу $1 = {fmt(prices.rate)} ₫. Доплаты уже учтены.
                  </small>
                )}
              </div>
              {q.child && (
                <p className="so-tip">
                  Для детей ростом до 140 см уточним тарифы. В расчёте программы пока полный тариф, в доплатах за
                  билеты только взрослые и дети выше 140 см.
                </p>
              )}
              {q.checks.length > 0 && <p className="so-review">До оплаты уточним {q.checks.join(", ")}.</p>}
              <p>
                {q.deposit !== null
                  ? "После подтверждения даты предоплата 10% (" +
                    usd(q.deposit) +
                    "), останется " +
                    usd(q.dollars - q.deposit) +
                    "."
                  : "Итог, предоплату и остаток пришлём после проверки. Сейчас платить не нужно."}
              </p>
              <details>
                <summary>Что входит и что оплачивается отдельно</summary>
                <p>
                  Индивидуальная машина от отеля и обратно, русскоязычный гид{cable && !s.guide ? " в городе" : ""}
                  .{" "}
                  {cable
                    ? hilton
                      ? "Канатка туда и обратно, мост, кофе, балкон и 3 500 000 ₫ на ужин. Обед и заказ сверх депозита отдельно."
                      : "Канатка в обе стороны, аквапарк и обед, электрокар, мост, ужин с мини-буфетом в Sun Bavaria и шоу Symphony. Шкафчик и полотенце оплачиваются отдельно, если не входят в ваш билет."
                    : hilton
                      ? "Согласуем стол, билеты и транспорт на выбранную дату."
                      : (s.day === "beach"
                          ? "Пляж Бай Сао, электрокар и Мост Поцелуев. "
                          : "Прогулка по набережной. ") +
                        "Ужин и Symphony в Sun Bavaria. Ориентир для выезда из центра."}{" "}
                  {s.day === "beach" ? "Лежаки и заказы на пляже отдельно." : ""}
                </p>
              </details>
              {!offline && !sent && (
                <form onSubmit={submit}>
                  <label>
                    Ваш WhatsApp
                    <input
                      required
                      type="tel"
                      autoComplete="tel"
                      placeholder="+7 000 000 00 00"
                      value={phone}
                      maxLength={25}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </label>
                  <label className="so-check">
                    <input type="checkbox" required checked={consent} onChange={(e) => agree(e.target.checked)} />
                    <span>
                      Согласен на{" "}
                      <a href="/privacy" target="_blank" rel="noreferrer">
                        обработку данных
                      </a>{" "}
                      и ответ в WhatsApp по этой заявке
                    </span>
                  </label>
                  <button type="submit" className="so-action" disabled={invalid || status === "Отправляем…"}>
                    Проверить места и цену <ArrowRight size={19} />
                  </button>
                </form>
              )}
              {status && (
                <p className="so-tip" role="status">
                  {status}
                </p>
              )}
              <div className="so-tools">
                <button type="button" onClick={() => capture(false)}>
                  <Copy size={16} />
                  Скопировать программу
                </button>
                {offline ? (
                  <button onClick={() => window.print()}>
                    <Printer size={16} />
                    Печать
                  </button>
                ) : (
                  <button onClick={() => capture(true)}>
                    <Link2 size={16} />
                    Ссылка
                  </button>
                )}
              </div>
              {copy && <small role="status">{copy}</small>}
              {fallback && <textarea readOnly rows={5} onFocus={(e) => e.target.select()} value={fallback} />}
              {offline && <small>Версия для согласования. Текст можно скопировать, заявка никуда не уйдёт.</small>}
              <a className="so-return" href="#start">
                Изменить маршрут <ChevronRight size={16} />
              </a>
            </div>
          </aside>
        </div>
        <div className="so-foot">
          <b>Удобнее с группой?</b> Выезд по общему расписанию с другими гостями.{" "}
          <a href="https://victour.online/groups#sokrovishcha-yuga">Обзорный юг от $40</a>,{" "}
          <a href="https://victour.online/groups#ostrova-kanatka">острова с канаткой от $90</a> или{" "}
          <a href="https://victour.online/groups#shou-sunset-town">вечер с шоу от $105</a> за взрослого. Состав
          программ и доступные даты различаются.
        </div>
      </div>
      <div className="so-bottom">
        <a href="#plan">
          <Tickets size={18} />
          Программа
        </a>
        <a href="#sum">
          {q.total === null ? "К расчёту" : q.amount + " за всех"}
          <ArrowRight size={16} />
        </a>
      </div>
    </div>
  )
}
