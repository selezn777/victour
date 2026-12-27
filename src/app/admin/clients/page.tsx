import { TripPlan } from "@/components/admin/trip-plan"
import type { Metadata } from "next"
import { createClient } from "@/lib/supabase/server"
import { SignOutButton } from "@/components/sign-out-button"
import { AdminNav } from "@/components/admin/admin-nav"
import { ClientCard, ClientsBoard, type CrmClient } from "@/components/admin/clients-board"
import Link from "next/link"
import { ParkBookingsBoard, type ParkRow } from "@/components/admin/park-bookings-board"
import { MarmorisBoard } from "@/components/admin/marmoris-board"
import { PrepBoard } from "@/components/admin/prep-board"
import { PayBoard } from "@/components/admin/pay-board"

export const metadata: Metadata = {
  title: "CRM — админка ВикТур",
}

// CRM: вкладка «Лиды» (Instagram/WhatsApp + фаст-трек с сайта) и «Билеты» (заявки /park, /phuquoc)
export default async function AdminClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; card?: string }>
}) {
  const { tab,card } = await searchParams
  const focus = !tab || tab === "focus"
  const tickets = tab === "tickets"
  const marmoris = tab === "marmoris"
  const prep = tab === "prep"
  const pay = tab === "pay"
  const supabase = await createClient()
  const [{ data, error }, { data: tours }, park] = await Promise.all([
    supabase.from("crm_clients").select("*").order("created_at", { ascending: false }),
    supabase.from("tours").select("title").order("title"),
    supabase.from("park_bookings").select("*").order("date", { ascending: true }),
  ])
  const titles = (tours ?? []).map((t) =>
    typeof t.title === "string" ? t.title : ((t.title as { ru?: string } | null)?.ru ?? ""),
  )
  const quotes = ((data ?? []) as CrmClient[]).filter((c) => c.note?.startsWith("VTQ-"))
  const selected = tab==="leads" && card ? ((data??[]) as CrmClient[]).find(c=>c.id===card) : null
  const { data: orders } = focus
    ? await supabase
        .from("bookings")
        .select("id,notes,total_usd,payment_status,status,created_at,booking_items(tours(title))")
        .order("created_at", { ascending: false })
        .limit(250)
    : { data: null }
  const webOrders = (orders ?? []).filter(
    (o) => o.notes?.includes("Просмотры и расчёты") || o.notes?.includes("Источник "),
  )
  const parkRows = (park.data as ParkRow[]) ?? []
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <h1 className="font-heading text-2xl font-semibold sm:text-3xl">
            {focus
              ? "Туры и обязательства"
              : tickets
                ? "Билеты в парки"
                : marmoris
                  ? "Яхты Marmoris"
                  : prep
                    ? "Подготовка туров"
                    : pay
                      ? "Оплаты"
                      : "CRM"}
          </h1>
        </div>
        <SignOutButton />
      </div>

      <div className="mt-5">
        <AdminNav />
      </div>

      {focus && (
        <details className="mt-4 rounded-xl border border-border p-4">
          <summary className="cursor-pointer font-semibold">
            Сайт · {quotes.length} расчётов · {quotes.filter((c) => c.status === "booked").length} с бронью ·{" "}
            {webOrders.length} заявок с источником или историей
          </summary>
          <p className="my-3 text-sm text-muted-foreground">
            Бронь в CRM учитывается отдельно от оплаты. У полной заявки показан статус платежа. История
            просмотров сохраняется с согласия гостя.
          </p>
          {quotes.map((c) => (
            <div className="border-t border-border py-3 text-sm" key={c.id}>
              <b>
                {c.tour} · {c.status === "booked" ? "Бронь" : c.status === "lost" ? "Закрыто" : "В работе"}
              </b>{" "}
              ·{" "}
              <a href={"https://wa.me/" + (c.contact || "").replace(/\D/g, "")} className="underline">
                {c.contact}
              </a>
              <p className="mt-1 break-words">{c.note}</p>
            </div>
          ))}
          {webOrders.map((o) => (
            <div key={o.id} className="border-t border-border py-3 text-sm">
              <b>
                {o.created_at.slice(0, 10)} ·{" "}
                {o.booking_items
                  .map(
                    (item) =>
                      ((Array.isArray(item.tours) ? item.tours[0] : item.tours)?.title as { ru?: string })
                        ?.ru,
                  )
                  .join(", ")}{" "}
                · ${o.total_usd} · {o.status} · {o.payment_status}
              </b>
              <p>
                {o.notes
                  ?.split("\n")
                  .filter((s: string) => s.startsWith("Источник ") || s.startsWith("Просмотры и расчёты"))
                  .join(" ")}
              </p>
            </div>
          ))}
        </details>
      )}
      {tickets ? (
        <ParkBookingsBoard rows={parkRows} error={park.error?.message} />
      ) : error ? (
        <p className="mt-6 rounded-xl border border-destructive/40 p-4 text-sm text-destructive">
          Не удалось загрузить клиентов: {error.message}
        </p>
      ) : tab==="leads" && card ? (
        <section className="mt-6 space-y-4">
          <div className="flex flex-wrap gap-5 text-sm font-semibold underline">
            <Link href="/admin/sales">← К продажам</Link>
            <Link href="/admin/clients?tab=leads">Все карточки</Link>
          </div>
          {selected ? <ClientCard c={selected} tourTitles={[...new Set(titles.filter(Boolean))]} /> : <p>Карточка не найдена. Обновите список продаж.</p>}
        </section>
      ) : focus ? (
        <TripPlan clients={(data as CrmClient[]) ?? []} />
      ) : pay ? (
        <PayBoard clients={(data as CrmClient[]) ?? []} />
      ) : prep ? (
        <PrepBoard clients={(data as CrmClient[]) ?? []} tourTitles={[...new Set(titles.filter(Boolean))]} />
      ) : marmoris ? (
        <MarmorisBoard
          clients={(data as CrmClient[]) ?? []}
          tourTitles={[...new Set(titles.filter(Boolean))]}
        />
      ) : (
        <ClientsBoard
          clients={(data as CrmClient[]) ?? []}
          tourTitles={[...new Set(titles.filter(Boolean))]}
        />
      )}
    </main>
  )
}
