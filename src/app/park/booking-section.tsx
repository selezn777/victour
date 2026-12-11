"use client";

import { saveTrip } from "@/lib/my-trips";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "@/components/img"
import Link from "next/link";
import { useRouter } from "next/navigation";
import PhoneNumberInput from "react-phone-number-input/input";
import type { Country } from "react-phone-number-input";
import {
  getCountryCallingCode,
  isValidPhoneNumber,
  parsePhoneNumberFromString,
} from "libphonenumber-js/min";
import { HotelPicker, type HotelValue } from "./hotel-picker";
import {
  CONTACT_CHANNELS,
  DESTINATIONS,
  GUEST_MAX,
  PARK_WHATSAPP,
  PHONE_COUNTRIES,
  PROMO_TOURS,
  PROMO_TOURS_PQ,
  REDIRECT_SECONDS,
  todayInNhaTrang,
  validateParkBooking,
  waTextLink,
  type BookingField,
  type ContactChannel,
  type DestinationId,
  type ExtraOption,
  findCurrentSlot,
  slotKey,
} from "./park-config";
import { bookingSummaryRu } from "./park-texts";
import { ADD_EXTRA_EVENT } from "./seawalking-cta";
import { WhatsAppIcon } from "./whatsapp-icon";
import { PqMemo } from "./pq-memo";
import { captureFbclid, readFbc } from "@/lib/meta-click";
import {
  buildReceipt,
  formatVnd,
  receiptTotalRu,
  type Receipt,
} from "@/lib/park-total";

const WIZARD_STEPS = [
  { title: "Билет и дата", fields: ["packageId", "date", "guests"] },
  { title: "Трансфер", fields: ["departureTime", "hotel", "district"] },
  { title: "Контакт и проверка", fields: ["name", "contact"] },
] as const;

type Status = "idle" | "sending" | "success" | "failed" | "rate_limited";

const INPUT =
  "h-12 w-full rounded-md border border-(--c-border) bg-white px-3.5 text-[16px] text-(--c-ink) outline-none placeholder:text-(--c-muted)/60 focus:border-(--c-primary-2) focus:ring-2 focus:ring-(--c-primary-2)/25";
const LABEL = "mb-1.5 block text-[13px] font-bold text-(--c-primary)";

const noopSubscribe = () => () => {};

// Черновик формы: турист отвлёкся, свернул браузер, страница перезагрузилась —
// заполненное не пропадает. Живёт 12 часов, после отправки стирается.
const DRAFT_KEY = "victour:park-draft";
const DRAFT_TTL_MS = 12 * 60 * 60 * 1000;

type Draft = {
  savedAt: number;
  date: string;
  packageByDest: Partial<Record<DestinationId, string>>;
  departureByDest: Partial<Record<DestinationId, string>>;
  guests: Record<string, number>;
  hotel: HotelValue;
  name: string;
  contactChannel: ContactChannel;
  phoneCountry: Country | null;
  phone: string;
  telegramHandle: string;
  extras: Record<string, number>;
  district?: string | null;
};

function readDraft(): Draft | null {
  try {
    const d = JSON.parse(
      localStorage.getItem(DRAFT_KEY) ?? "null",
    ) as Draft | null;
    if (d && Date.now() - d.savedAt < DRAFT_TTL_MS) return d;
    localStorage.removeItem(DRAFT_KEY);
  } catch {}
  return null;
}

const clearDraft = () => {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {}
};

export function BookingSection({
  destination,
}: {
  destination: DestinationId;
}) {
  // Страница статическая: сервер рендерит пустую форму, на клиенте она
  // пересоздаётся уже с черновиком из localStorage
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  return (
    <BookingForm
      key={hydrated ? "client" : "server"}
      destination={destination}
      draft={hydrated ? readDraft() : null}
      persist={hydrated}
    />
  );
}

function BookingForm({
  destination,
  draft,
  persist,
}: {
  destination: DestinationId;
  draft: Draft | null;
  persist: boolean;
}) {
  const dest = DESTINATIONS[destination];

  // "Сегодня" считаем по Нячангу и только на клиенте — страница статическая,
  // дата сборки тут не годится.
  const minDate = useSyncExternalStore(
    noopSubscribe,
    todayInNhaTrang,
    () => "",
  );

  const [date, setDate] = useState(draft?.date ?? "");
  const [packageByDest, setPackageByDest] = useState<
    Partial<Record<DestinationId, string>>
  >(draft?.packageByDest ?? {});
  const [departureByDest, setDepartureByDest] = useState<
    Partial<Record<DestinationId, string>>
  >(
    // В черновике может лежать время из старого расписания — его не подставляем
    Object.fromEntries(
      Object.entries(draft?.departureByDest ?? {}).filter(([d, t]) =>
        findCurrentSlot(d as DestinationId, t ?? null),
      ),
    ),
  );
  const [guests, setGuests] = useState<Record<string, number>>(
    draft?.guests ?? { adults: 2 },
  );
  const [hotel, setHotel] = useState<HotelValue>(
    draft?.hotel ?? { name: "", place: null },
  );
  const [name, setName] = useState(draft?.name ?? "");
  const [contactChannel, setContactChannel] = useState<ContactChannel>(
    draft?.contactChannel ?? "whatsapp",
  );
  const [phoneCountry, setPhoneCountry] = useState<Country | undefined>(
    draft ? (draft.phoneCountry ?? undefined) : "RU",
  );
  const [phone, setPhone] = useState(draft?.phone ?? "");
  const [telegramHandle, setTelegramHandle] = useState(
    draft?.telegramHandle ?? "",
  );
  const [extras, setExtras] = useState<Record<string, number>>(
    draft?.extras ?? {},
  );
  // Район отеля (Фукуок) — от него зависит цена платного трансфера
  const [district, setDistrict] = useState<string | null>(
    draft?.district ?? null,
  );

  // Черновик сохраняем только в клиентском экземпляре формы — серверный
  // (до гидрации) иначе затёр бы его пустыми полями
  useEffect(() => {
    if (!persist) return;
    const next: Draft = {
      savedAt: Date.now(),
      date,
      packageByDest,
      departureByDest,
      guests,
      hotel,
      name,
      contactChannel,
      phoneCountry: phoneCountry ?? null,
      phone,
      telegramHandle,
      extras,
      district,
    };
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(next));
    } catch {}
  }, [
    persist,
    date,
    packageByDest,
    departureByDest,
    guests,
    hotel,
    name,
    contactChannel,
    phoneCountry,
    phone,
    telegramHandle,
    extras,
    district,
  ]);

  useEffect(() => captureFbclid(), []);

  const guestsRef = useRef(guests);
  useEffect(() => {
    guestsRef.current = guests;
  }, [guests]);

  // «Забронировать с Seawalking» из блока акции: отмечаем его на всех гостей с билетом
  useEffect(() => {
    const onAdd = (e: Event) => {
      const key = (e as CustomEvent<string>).detail;
      if (!dest.extras.some((x) => x.key === key)) return;
      const people = dest.payingGuests.reduce(
        (n, k) => n + (guestsRef.current[k] ?? 0),
        0,
      );
      setExtras((x) => ({ ...x, [key]: Math.max(x[key] ?? 0, people, 1) }));
    };
    window.addEventListener(ADD_EXTRA_EVENT, onAdd);
    return () => window.removeEventListener(ADD_EXTRA_EVENT, onAdd);
  }, [dest]);
  const [website, setWebsite] = useState(""); // honeypot
  const [errors, setErrors] = useState<Partial<Record<BookingField, string>>>(
    {},
  );
  const [status, setStatus] = useState<Status>("idle");
  const [success, setSuccess] = useState<{
    waText: string;
    token: string | null;
  } | null>(null);

  const packageId = packageByDest[destination] ?? null;
  const departureTime = departureByDest[destination] ?? null;
  const compactSlots = dest.departureTimes.length === 3;
  const setDepartureTime = (t: string) =>
    setDepartureByDest((s) => ({ ...s, [destination]: t }));
  const contact =
    contactChannel === "telegram" && telegramHandle ? telegramHandle : phone;

  // Фукуок (Виктор 22.11): бронь билетов поэтапно, как фаст-трек - билет, трансфер, контакт и проверка
  const wizard = dest.region === "phuquoc";
  const [step, setStep] = useState(1);
  const vis = (n: number) => !wizard || step === n;

  function goStep(n: number) {
    setStep(n);
    setErrors({});
    requestAnimationFrame(() =>
      document.getElementById("booking")?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }

  function goNext() {
    const check = validateParkBooking(buildPayload());
    const fields = WIZARD_STEPS[step - 1].fields as readonly string[];
    const errs = check.ok
      ? {}
      : Object.fromEntries(Object.entries(check.errors).filter(([k]) => fields.includes(k)));
    if (Object.keys(errs).length) {
      setErrors(errs);
      document
        .getElementById(`park-field-${Object.keys(errs)[0]}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    goStep(step + 1);
  }

  function buildPayload() {
    return {
      destination,
      date,
      packageId,
      departureTime,
      guests: Object.fromEntries(
        dest.guests.map((g) => [g.key, guests[g.key] ?? 0]),
      ),
      hotel: hotel.name,
      hotelPlace: hotel.place,
      district: dest.districts ? district : null,
      name,
      contactChannel,
      contact,
      extras: Object.fromEntries(
        dest.extras.map((x) => [x.key, extras[x.key] ?? 0]),
      ),
      comment: "",
    };
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (status === "sending") return;
    if (wizard && step < WIZARD_STEPS.length) {
      goNext();
      return;
    }

    const payload = buildPayload();
    const check = validateParkBooking(payload);
    if (!check.ok) {
      setErrors(check.errors);
      const first = Object.keys(check.errors)[0];
      if (wizard) {
        const at = WIZARD_STEPS.findIndex((st) => (st.fields as readonly string[]).includes(first));
        if (at >= 0 && at + 1 !== step) setStep(at + 1);
      }
      document
        .getElementById(`park-field-${first}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setErrors({});
    setStatus("sending");

    try {
      const res = await fetch("/api/park-booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, website, fbc: readFbc() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        errors?: Partial<Record<BookingField, string>>;
        confirmToken?: string | null;
        confirmUrl?: string | null;
      };
      if (res.ok && data.ok) {
        const token = data.confirmToken ?? null;
        if (token) saveTrip({ kind: "park", token });
        setSuccess({
          waText: bookingSummaryRu(check.data, data.confirmUrl ?? null),
          token,
        });
        clearDraft();
        setStatus("success");
      } else if (data.error === "validation" && data.errors) {
        setErrors(data.errors);
        setStatus("idle");
      } else if (data.error === "rate_limited") {
        setStatus("rate_limited");
      } else {
        setStatus("failed");
      }
    } catch {
      setStatus("failed");
    }
  }

  const changeGuests = (key: string, delta: number) =>
    setGuests((g) => ({
      ...g,
      [key]: Math.min(GUEST_MAX, Math.max(0, (g[key] ?? 0) + delta)),
    }));
  const changeExtra = (key: string, delta: number) =>
    setExtras((x) => ({
      ...x,
      [key]: Math.min(GUEST_MAX, Math.max(0, (x[key] ?? 0) + delta)),
    }));

  const extraGroups = dest.extras.reduce<Record<string, ExtraOption[]>>(
    (acc, x) => {
      (acc[x.group ?? ""] ??= []).push(x);
      return acc;
    },
    {},
  );
  const extrasChosen = dest.extras.filter((x) => extras[x.key]).length;
  // Если хоть одно название билета в 2 строки — резервируем 2 строки у всех, цены встают в линию
  const longTitles = dest.packages.some((p) => p.title.length > 12);

  const extrasBlock = dest.extras.length > 0 && (
    <details
      className="group rounded-md bg-white"
      open={destination === "hontam" || destination === "pq_honthom" || destination === "pq_vin"}
    >
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2.5 text-[14px] font-bold text-(--c-primary) [&::-webkit-details-marker]:hidden">
        <span>
          ➕ Доп. услуги{" "}
          <span className="font-normal text-(--c-muted)">
            {extrasChosen > 0
              ? `— выбрано ${extrasChosen}`
              : "по желанию"}
          </span>
        </span>
        <span className="transition-transform group-open:rotate-180">
          ⌄
        </span>
      </summary>
      <div className="space-y-3 border-t border-(--c-bg-2) px-3 pt-2 pb-3">
        {Object.entries(extraGroups).map(([group, items]) => (
          <div key={group}>
            {group && (
              <b className="mb-1 block text-[13px] text-(--c-primary)">
                {group}
              </b>
            )}
            {items.map((x) => (
              <div
                key={x.key}
                className="flex items-center justify-between gap-2 py-1.5"
              >
                <span className="text-[13.5px] leading-tight">
                  {x.label}
                  {x.price && (
                    <span className="block text-[12px] text-(--c-muted)">
                      <span className="whitespace-nowrap">{x.price}</span>{" "}
                      / {x.per ?? "чел."}
                    </span>
                  )}
                  {x.hint && (
                    <span className="mt-0.5 block text-[11.5px] leading-snug text-(--c-muted)">
                      {x.hint}
                    </span>
                  )}
                </span>
                <Stepper
                  label={x.label}
                  value={extras[x.key] ?? 0}
                  onChange={(d) => changeExtra(x.key, d)}
                />
              </div>
            ))}
          </div>
        ))}
        <p className="text-[12px] text-(--c-muted)">
          Укажите, на сколько человек (для VIP-стола - сколько столов, для гида - дней).
        </p>
      </div>
    </details>
  );

  return (
    <section
      id="booking"
      className="scroll-mt-16 rounded-lg bg-(--c-primary) p-4 text-white shadow-(--c-shadow-primary) transition-colors duration-500"
    >
      <h2 className="px-1 font-(family-name:--font-park-serif) text-[24px] font-bold text-(--c-on-primary)">
        {dest.bookingTitle}
      </h2>
      <p className="mt-1 mb-3.5 px-1 text-[14px] opacity-90">
        {dest.bookingIntro}
      </p>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="relative space-y-5 rounded-lg bg-(--c-bg) p-4 text-(--c-ink) transition-colors duration-500"
      >
        {/* Honeypot: скрыто от людей, боты заполняют */}
        <div
          aria-hidden
          className="absolute -left-[9999px] h-px w-px overflow-hidden"
        >
          <label>
            Website
            <input
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              name="website"
            />
          </label>
        </div>

        {wizard && (
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <b className="text-[18px] font-extrabold text-(--c-primary)">
                {WIZARD_STEPS[step - 1].title}
              </b>
              <span className="shrink-0 text-[13px] font-semibold text-(--c-muted)">
                Шаг {step} из {WIZARD_STEPS.length}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5" aria-hidden>
              {WIZARD_STEPS.map((st, i) => (
                <span
                  key={st.title}
                  className={`h-1.5 rounded-full ${i < step ? "bg-(--c-accent)" : "bg-(--c-bg-2)"}`}
                />
              ))}
            </div>
          </div>
        )}

        {vis(1) && (
        <div id="park-field-packageId">
          <span className={LABEL}>
            Билет{" "}
            <span className="font-normal text-(--c-muted)">
              — нажмите на нужный
            </span>
          </span>
          <div className="grid grid-cols-2 gap-2">
            {dest.packages.map((p) => {
              const active = packageId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() =>
                    setPackageByDest((s) => ({ ...s, [destination]: p.id }))
                  }
                  aria-pressed={active}
                  className={`flex flex-col justify-start last:odd:col-span-2 rounded-2xl border-2 px-3 py-2.5 text-left transition-colors ${
                    active
                      ? "border-(--c-primary) bg-(--c-primary) text-white"
                      : "border-(--c-border) bg-white text-(--c-ink)"
                  }`}
                >
                  <span
                    className={`block text-[14px] leading-[1.2] font-bold text-balance ${longTitles ? "min-h-[2.4em]" : ""}`}
                  >
                    {p.title}
                  </span>
                  <span className="mt-0.5 flex items-center justify-between gap-1">
                    <span
                      className={`text-[13px] font-semibold whitespace-nowrap ${active ? "text-(--c-on-primary)" : "text-(--c-primary)"}`}
                    >
                      {p.price}
                    </span>
                    {/* Кружок-переключатель: сразу видно, что карточку можно выбрать.
                      Справа от цены — названия длинные, а строка цены короткая */}
                    <span
                      aria-hidden
                      className={`flex shrink-0 h-[18px] w-[18px] items-center justify-center rounded-md border-2 text-[10px] font-black ${
                        active
                          ? "border-white bg-white text-(--c-primary)"
                          : "border-(--c-border) bg-white"
                      }`}
                    >
                      {active && "✓"}
                    </span>
                  </span>
                  {p.childPrice && (
                    <span
                      className={`block text-[11.5px] whitespace-nowrap ${active ? "text-white/80" : "text-(--c-muted)"}`}
                    >
                      {dest.childPriceLabel} — {p.childPrice}
                    </span>
                  )}
                  {p.formNotes && (
                    <span
                      className={`mt-1.5 block space-y-0.5 border-t pt-1.5 text-[11.5px] leading-snug ${
                        active
                          ? "border-white/25 text-white/90"
                          : "border-(--c-bg-2) text-(--c-muted)"
                      }`}
                    >
                      {p.formNotes.map((n) => (
                        <span key={n} className="block">
                          {n}
                        </span>
                      ))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <FieldError text={errors.packageId} />
        </div>
        )}

        {vis(1) && (
        <div id="park-field-date">
          <label htmlFor="park-date" className={LABEL}>
            Дата поездки
          </label>
          <input
            id="park-date"
            type="date"
            min={minDate || undefined}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            // По клику открываем календарь, а не правку дд/мм/гггг по частям
            onClick={(e) => {
              try {
                e.currentTarget.showPicker();
              } catch {}
            }}
            className={`${INPUT} appearance-none`}
          />
          <FieldError text={errors.date} />
        </div>
        )}

        {!vis(2) ? null : dest.departureMode === "free" ? (
          <div id="park-field-departureTime">
            <label htmlFor="park-time" className={LABEL}>
              Во сколько вас забрать от отеля
            </label>
            <input
              id="park-time"
              type="time"
              value={departureTime ?? ""}
              onChange={(e) => setDepartureTime(e.target.value)}
              className={`${INPUT} appearance-none tabular-nums`}
            />
            <p className="mt-1.5 text-[12px] text-(--c-muted)">
              Трансфер индивидуальный — заберём во сколько удобно вам.
            </p>
            <FieldError text={errors.departureTime} />
          </div>
        ) : (
          <div id="park-field-departureTime">
            <span className={LABEL}>Во сколько выезд от отеля</span>
            {/* Три слота (Хон Там) — в одну строку, компактно, без иконки */}
            <div
              className={`grid gap-2 ${compactSlots ? "grid-cols-3" : "grid-cols-2"}`}
            >
              {dest.departureTimes.map((t) => {
                const key = slotKey(t);
                const active = departureTime === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDepartureTime(key)}
                    aria-pressed={active}
                    className={`rounded-md border-2 py-2 transition-colors ${compactSlots ? "px-1 text-center" : "px-3 text-left"} ${
                      active
                        ? "border-(--c-primary) bg-(--c-primary) text-white"
                        : "border-(--c-border) bg-white"
                    }`}
                  >
                    <span className="block text-[17px] leading-tight font-bold tabular-nums">
                      {compactSlots ? t.pickup : `🚐 ${t.pickup}`}
                    </span>
                    <span
                      className={`block text-[12.5px] ${active ? "text-(--c-on-primary)" : "text-(--c-muted)"}`}
                    >
                      {t.boat
                        ? `катер ${compactSlots ? "" : "в "}${t.boat}`
                        : `на канатку в ${t.cableCar}`}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[12px] text-(--c-muted)">
              Время выезда указываем всегда ±10 минут.
            </p>
            <FieldError text={errors.departureTime} />
          </div>
        )}

        {vis(1) && (
        <div id="park-field-guests">
          <span className={LABEL}>Сколько вас</span>
          <div className="divide-y divide-(--c-bg-2) rounded-md bg-white">
            {dest.guests.map((g) => (
              <div
                key={g.key}
                className="flex items-center justify-between gap-2 px-3 py-2"
              >
                <span className="text-[14px] leading-tight">
                  {g.emoji} {g.formLabel}
                </span>
                <Stepper
                  label={g.formLabel}
                  value={guests[g.key] ?? 0}
                  onChange={(d) => changeGuests(g.key, d)}
                />
              </div>
            ))}
          </div>
          <FieldError text={errors.guests} />
        </div>
        )}

        {wizard && step === 1 && extrasBlock}

        {vis(2) && (
        <div id="park-field-hotel">
          <label htmlFor="park-hotel" className={LABEL}>
            Отель, откуда забрать
          </label>
          <HotelPicker
            value={hotel}
            onChange={setHotel}
            inputClassName={INPUT}
            center={dest.mapCenter}
          />
          <FieldError text={errors.hotel} />
        </div>
        )}

        {vis(2) && dest.districts && (
          <div id="park-field-district">
            <span className={LABEL}>Район отеля — цена трансфера</span>
            <div className="space-y-2">
              {dest.districts.map((d) => {
                const active = district === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDistrict(d.id)}
                    aria-pressed={active}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-left transition-colors ${
                      active
                        ? "border-(--c-primary) bg-(--c-primary) text-white"
                        : "border-(--c-border) bg-white"
                    }`}
                  >
                    <span className="text-[14px] leading-tight font-semibold">
                      {d.label}
                    </span>
                    <span className="shrink-0 text-[17px] font-extrabold tabular-nums">
                      ${d.priceUsd}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[12px] text-(--c-muted)">
              Индивидуальный трансфер туда-обратно, цена за всю машину, а не за
              человека.
            </p>
            <FieldError text={errors.district} />
          </div>
        )}

        {vis(3) && (
        <div id="park-field-name">
          <label htmlFor="park-name" className={LABEL}>
            Как к вам обращаться
          </label>
          <input
            id="park-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="given-name"
            placeholder="Имя"
            maxLength={100}
            className={INPUT}
          />
          <FieldError text={errors.name} />
        </div>
        )}

        {vis(3) && (
        <div id="park-field-contact">
          <span className={LABEL}>Куда вам написать</span>
          <div className="mb-2 grid grid-cols-3 gap-1.5">
            {(Object.keys(CONTACT_CHANNELS) as ContactChannel[]).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setContactChannel(ch)}
                aria-pressed={contactChannel === ch}
                className={`h-10 rounded-md text-[13px] font-bold transition-colors ${
                  contactChannel === ch
                    ? "bg-(--c-primary) text-white"
                    : "border border-(--c-border) bg-white text-(--c-ink)"
                }`}
              >
                {CONTACT_CHANNELS[ch].label}
              </button>
            ))}
          </div>

          {contactChannel === "telegram" && (
            <input
              aria-label="Ник в Telegram"
              value={telegramHandle}
              onChange={(e) => setTelegramHandle(e.target.value.trim())}
              placeholder="@ник — или номер ниже"
              autoComplete="off"
              autoCapitalize="none"
              maxLength={33}
              className={`${INPUT} mb-2`}
            />
          )}

          {!(contactChannel === "telegram" && telegramHandle) && (
            <>
              <div
                className="mb-2 grid grid-cols-4 gap-1.5"
                role="group"
                aria-label="Код страны"
              >
                {PHONE_COUNTRIES.map((c) => (
                  <CountryChip
                    key={c.code}
                    active={phoneCountry === c.code}
                    onClick={() => {
                      setPhoneCountry(c.code);
                      setPhone("");
                    }}
                  >
                    {c.flag} {c.dial}
                  </CountryChip>
                ))}
                <CountryChip
                  active={phoneCountry === undefined}
                  onClick={() => {
                    setPhoneCountry(undefined);
                    setPhone("");
                  }}
                >
                  🌍 Ещё
                </CountryChip>
              </div>
              <PhoneNumberInput
                key={phoneCountry ?? "intl"}
                id="park-contact"
                aria-label="Номер телефона"
                country={phoneCountry}
                international
                withCountryCallingCode
                value={phone}
                onChange={(v) =>
                  setPhone(fixPhonePrefix(v ?? "", phoneCountry))
                }
                placeholder={phoneCountry ? undefined : "+ код страны и номер"}
                autoComplete="tel"
                className={`${INPUT} text-[17px] tracking-wide tabular-nums`}
              />
            </>
          )}
          <FieldError text={errors.contact} />
        </div>
        )}

        {!wizard && extrasBlock}


        {(!wizard || step !== 2) && (
          <ReceiptBox
            receipt={buildReceipt({
              destination,
              packageId: packageId ?? "",
              guests,
              extras,
              district: dest.districts ? district : null,
            })}
          />
        )}

        {status === "failed" && (
          <SendProblem text="Не получилось отправить заявку. Напишите нам в WhatsApp — забронируем вручную." />
        )}
        {status === "rate_limited" && (
          <SendProblem text="Слишком много заявок подряд. Попробуйте позже или напишите нам в WhatsApp." />
        )}

        <div className="flex gap-2">
          {wizard && step > 1 && (
            <button
              type="button"
              onClick={() => goStep(step - 1)}
              className="h-14 shrink-0 rounded-md border-2 border-(--c-border) bg-white px-5 text-[15px] font-bold text-(--c-ink)"
            >
              Назад
            </button>
          )}
          <button
            type="submit"
            disabled={status === "sending"}
            className="h-14 w-full rounded-md bg-(--c-accent) text-[16px] font-extrabold text-white shadow-[0_8px_20px_rgb(0_0_0/0.18)] transition active:scale-[0.99] disabled:opacity-60"
          >
            {status === "sending"
              ? "Отправляем…"
              : wizard && step < WIZARD_STEPS.length
                ? "Далее"
                : dest.submitLabel}
          </button>
        </div>
      </form>

      <div className="mt-3.5 rounded-md bg-white/12 px-4 py-3 text-[14px]">
        ☀️ Утром <b className="text-(--c-on-primary)">за час до выезда</b>{" "}
        подтвердите бронь
      </div>

      {status === "success" && success && (
        <SuccessScreen
          {...success}
          destination={destination}
          promoTours={dest.region === "phuquoc" ? PROMO_TOURS_PQ : PROMO_TOURS}
        />
      )}
    </section>
  );
}

// Код страны уже стоит в поле, а номер часто вводят целиком: «+7 7916…»,
// «+84 84…» или с местным 8/0 впереди («+84 0704…»). Как только номер
// набран полностью, убираем лишние цифры — иначе в заявку и WhatsApp
// уходит номер с мусором.
function fixPhonePrefix(value: string, country: Country | undefined): string {
  if (!country || !value) return value;
  const parsed = parsePhoneNumberFromString(value);
  if (parsed?.isValid()) return parsed.number;
  const code = getCountryCallingCode(country);
  const national = value.slice(1 + code.length);
  const withoutCode = `+${code}${national.slice(code.length)}`;
  return national.startsWith(code) && isValidPhoneNumber(withoutCode)
    ? withoutCode
    : value;
}

// Мини-чек над кнопкой: турист сразу видит, сколько человек и сколько платить
// (Виктор 2026-11-10). Цены те же, что в карточках, поэтому «≈».
function ReceiptBox({ receipt: r }: { receipt: Receipt }) {
  if (!r.people || (!r.ticketsVnd && !r.transferUsd)) return null;
  return (
    <div
      aria-live="polite"
      className="rounded-md border-2 border-(--c-border) bg-white px-4 py-3 text-[14px] leading-snug text-(--c-ink)"
    >
      <p className="text-[12px] font-bold tracking-[0.12em] text-(--c-primary)">
        🧾 ВАШ ЗАКАЗ · {r.people} ЧЕЛ.
      </p>
      <ul className="mt-2 space-y-1">
        {r.lines.map((l) => (
          <li key={l.label} className="flex items-baseline justify-between gap-3">
            <span className="min-w-0">
              {l.label} × {l.qty}
            </span>
            <span className="shrink-0 tabular-nums">
              {l.unitVnd ? formatVnd(l.sumVnd) : "бесплатно"}
            </span>
          </li>
        ))}
        {r.transferUsd ? (
          <li className="flex items-baseline justify-between gap-3">
            <span className="min-w-0">Трансфер: {r.transferLabel}</span>
            <span className="shrink-0 tabular-nums">${r.transferUsd}</span>
          </li>
        ) : null}
      </ul>
      <p className="mt-2 flex items-baseline justify-between gap-3 border-t border-(--c-border) pt-2 text-[16px] font-extrabold">
        <span>Итого</span>
        <span className="text-right tabular-nums">≈ {receiptTotalRu(r)}</span>
      </p>
      <p className="mt-1 text-[12px] text-(--c-muted)">
        Точную сумму подтвердим в WhatsApp
      </p>
    </div>
  );
}

function FieldError({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <p className="mt-1 text-[13px] font-semibold text-[#b3402a]">{text}</p>
  );
}

function CountryChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`h-10 rounded-md px-1 text-[13.5px] font-bold whitespace-nowrap transition-colors ${
        active
          ? "bg-(--c-primary-2) text-white"
          : "border border-(--c-border) bg-white text-(--c-ink)"
      }`}
    >
      {children}
    </button>
  );
}

function Stepper({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (delta: number) => void;
}) {
  const btn =
    "flex size-11 items-center justify-center rounded-full bg-(--c-bg-2) text-[24px] leading-none font-bold text-(--c-primary) active:brightness-95 disabled:opacity-35";
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button
        type="button"
        aria-label={`Уменьшить: ${label}`}
        disabled={value <= 0}
        onClick={() => onChange(-1)}
        className={btn}
      >
        −
      </button>
      <span
        className="w-7 text-center text-[18px] font-bold tabular-nums"
        aria-live="polite"
      >
        {value}
      </span>
      <button
        type="button"
        aria-label={`Увеличить: ${label}`}
        disabled={value >= GUEST_MAX}
        onClick={() => onChange(1)}
        className={btn}
      >
        +
      </button>
    </div>
  );
}

function SendProblem({ text }: { text: string }) {
  return (
    <div
      className="rounded-md border-2 border-[#b3402a]/40 bg-white p-3.5"
      role="alert"
    >
      <p className="text-[14px] leading-snug font-semibold text-[#b3402a]">
        {text}
      </p>
      <a
        href={PARK_WHATSAPP.href}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-2.5 flex h-11 items-center justify-center gap-2 rounded-md bg-[#25d366] text-[15px] font-bold text-white"
      >
        <WhatsAppIcon className="size-5 fill-white" />
        Написать в WhatsApp
      </a>
    </div>
  );
}

function SuccessScreen({
  waText,
  token,
  promoTours,
  destination,
}: {
  waText: string;
  token: string | null;
  destination: DestinationId;
  promoTours: { slug: string; title: string; imageSrc: string }[];
}) {
  const router = useRouter();
  const [secondsLeft, setSecondsLeft] = useState(REDIRECT_SECONDS);
  const [stayed, setStayed] = useState(false);
  // Главный шаг — турист пишет Виктору в WhatsApp. Автопереход на туры
  // запускается только после этого, иначе он уводил бы со страницы раньше.
  const [waSent, setWaSent] = useState(false);

  useEffect(() => {
    if (!waSent || stayed) return;
    if (secondsLeft <= 0) {
      router.push("/tours");
      return;
    }
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [secondsLeft, stayed, waSent, router]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const waHref = waTextLink(PARK_WHATSAPP.display, waText);

  return (
    <div
      role="dialog"
      aria-modal
      aria-labelledby="park-success-title"
      className="fixed inset-0 z-50 overflow-y-auto bg-(--c-bg) text-(--c-ink)"
    >
      <div className="mx-auto max-w-[560px] px-4 pt-[calc(env(safe-area-inset-top)+16px)] pb-10">
        <div className="rounded-lg bg-(--c-primary) p-5 text-white shadow-(--c-shadow-primary)">
          <p className="text-[13px] font-bold tracking-[0.14em] text-(--c-on-primary)">
            {waSent ? "✅ ГОТОВО" : "✅ ЗАЯВКА ПРИНЯТА · ШАГ 2 ИЗ 2"}
          </p>
          <h2
            id="park-success-title"
            className="mt-2 font-(family-name:--font-park-serif) text-[26px] leading-tight font-bold"
          >
            {waSent
              ? "Спасибо! Ждём вас в WhatsApp"
              : "Закрепите бронь в WhatsApp"}
          </h2>

          {!waSent && (
            <>
              <p className="mt-2 text-[14.5px] leading-snug opacity-95">
                Сайт не может написать вам первым — так устроен WhatsApp.
                Отправьте нам заявку одним нажатием, и у нас будет ваш чат:
              </p>
              <ul className="mt-3 space-y-1.5 text-[14px] leading-snug">
                <li>⏰ напомним утром — подтвердить выезд за час</li>
                <li>
                  🚐 будем на связи в день поездки, если водитель не найдёт вас
                </li>
                <li>💬 быстро поможем, если планы изменятся</li>
              </ul>
            </>
          )}

          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setWaSent(true)}
            className={`mt-4 flex h-15 items-center justify-center gap-2.5 rounded-md bg-[#25d366] text-[17px] font-extrabold text-white shadow-[0_8px_20px_rgb(0_0_0/0.25)] active:scale-[0.99] ${waSent ? "" : "park-wa-pulse"}`}
          >
            <WhatsAppIcon className="size-7 fill-white" />
            {waSent ? "Открыть чат ещё раз" : "Отправить заявку в WhatsApp"}
          </a>
          <p className="mt-2 text-center text-[12px] leading-snug opacity-80">
            Текст заявки уже написан — останется нажать «Отправить» ➤
          </p>

          {waSent &&
            (!stayed ? (
              <div className="mt-3 flex items-center justify-between gap-3 text-[13px] opacity-90">
                <span aria-live="polite">
                  Переход к турам через{" "}
                  <b className="tabular-nums">{secondsLeft}</b> с
                </span>
                <button
                  type="button"
                  onClick={() => setStayed(true)}
                  className="h-9 rounded-md bg-white/15 px-4 font-bold"
                >
                  Остаться
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-3 text-[13px] font-bold underline underline-offset-4 opacity-90"
              >
                ← Вернуться на страницу
              </button>
            ))}
        </div>

        {token && (
          <a
            href={`/api/park-booking/ics?token=${encodeURIComponent(token)}`}
            onClick={() => setStayed(true)}
            className="mt-3 flex h-12 items-center justify-center gap-2 rounded-md border-2 border-(--c-primary) bg-white text-[15px] font-bold text-(--c-primary)"
          >
            🔔 Поставить напоминание в календарь
          </a>
        )}
        {token && (
          <Link
            href="/trips"
            onClick={() => setStayed(true)}
            className="mt-2 flex h-12 items-center justify-center gap-2 rounded-md bg-white/90 text-[15px] font-bold text-(--c-ink)"
          >
            🧳 Моя поездка: детали и изменения
          </Link>
        )}

        {DESTINATIONS[destination].region === "phuquoc" && <PqMemo destination={destination} />}

        <h3 className="mt-5 mb-3 px-1 font-(family-name:--font-park-serif) text-[20px] leading-snug font-bold text-(--c-primary)">
          Пока ждёте — посмотрите наши авторские туры
        </h3>
        <div className="grid grid-cols-2 gap-3">
          {promoTours.map((tour) => (
            <Link
              key={tour.slug}
              href={`/tours/${tour.slug}`}
              className="group overflow-hidden rounded-lg bg-white shadow-[0_8px_24px_rgb(60_60_40/0.12)]"
            >
              <div className="relative aspect-[3/2]">
                <Image
                  src={tour.imageSrc}
                  alt={tour.title}
                  fill
                  sizes="(max-width: 560px) 50vw, 270px"
                  className="object-cover transition-transform group-hover:scale-105"
                />
              </div>
              <div className="px-3 py-2.5 text-[14px] leading-tight font-bold text-(--c-primary)">
                {tour.title}
              </div>
            </Link>
          ))}
        </div>

        <Link
          href="/tours"
          className="mt-5 flex h-14 items-center justify-center rounded-md bg-(--c-accent) text-[16px] font-extrabold text-white shadow-[0_8px_20px_rgb(0_0_0/0.18)]"
        >
          Смотреть все туры
        </Link>
      </div>
    </div>
  );
}
