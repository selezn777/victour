"use client"

import Link from "next/link"
import { ShoppingBagIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { isConfigured, usePackage } from "@/hooks/use-package"
import { formatUsd } from "@/lib/format"

function isPast(iso: string | null): boolean {
  if (!iso) return false
  const today = new Date()
  const t = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`
  return iso < t
}

function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("ru-RU", { day: "2-digit", month: "short" })
}

// Раньше добавленные в заявку туры показывала фиксированная плашка внизу
// экрана (PackageBar) — Виктор увидел её на странице тура (там уже есть
// своя нижняя плашка цены) и попросил убрать: "смотрится плохо", вместо
// неё — иконка корзины СЛЕВА от "ВикТур" в шапке, открывающая список.
// Донастройка (дата/гости) и удаление позиции — только на /request:
// Виктор — "корзину сейчас слишком легко отчистить, убираем оттуда
// крестик, удалить бронирование можно только внутри оформления заявки".
// Здесь — чистый быстрый обзор, без действий.
//
// data-cart-trigger — Виктор: "не совсем очевидно куда нажимать дальше"
// после "Добавить в заявку", нужно анимацией показать, куда смотреть.
// TourBookingSlide (flyToCart) ищет этот атрибут через querySelector,
// чтобы долететь именно до этой иконки — компоненты не связаны напрямую
// (разные части шапки/страницы тура), общий стейт под одноразовую
// анимацию заводить избыточно.
export function CartDrawer() {
  const { items } = usePackage()

  if (items.length === 0) return null

  return (
    <Sheet>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Заявка: ${items.length} тур(а)`}
            data-cart-trigger
          />
        }
      >
        <span className="relative">
          <ShoppingBagIcon className="size-6" />
          <span className="absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
            {items.length}
          </span>
        </span>
      </SheetTrigger>
      <SheetContent side="left">
        <SheetHeader>
          <SheetTitle className="font-heading text-lg tracking-[0.02em]">Ваша заявка</SheetTitle>
        </SheetHeader>

        {/* 15.12 Виктор: кнопка была прижата к низу шторки и на телефоне пряталась
            под панелью браузера - теперь сразу под списком. Прошедшие даты
            помечаем и сразу предлагаем выбрать новую. */}
        <div className="flex min-h-0 flex-col gap-2 overflow-y-auto px-4">
          {items.map((item) => {
            const past = isPast(item.date)
            return (
              <div key={item.tourSlug} className="rounded-xl border border-border bg-card p-4 shadow-sm">
                <div className={past ? "text-sm font-medium text-muted-foreground line-through" : "text-sm font-medium"}>{item.tourTitle}</div>
                {past ? (
                  <div className="mt-1.5 flex items-center justify-between gap-3">
                    <span className="text-xs text-amber-400">Дата {formatDate(item.date!)} уже прошла</span>
                    <Link href={`/tours/${item.tourSlug}`} className="shrink-0 text-xs font-semibold text-primary underline-offset-2 hover:underline">
                      Выбрать новую дату
                    </Link>
                  </div>
                ) : isConfigured(item) ? (
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {formatDate(item.date!)} · {item.adults} гостей · {formatUsd((item.priceAdultUsd ?? 0) * (item.adults ?? 0))}
                  </div>
                ) : (
                  <div className="mt-0.5 text-xs text-muted-foreground">Дата и гости не выбраны</div>
                )}
              </div>
            )
          })}
          {items.some((i) => !isPast(i.date)) && (
            <Button size="lg" className="mt-2 w-full" nativeButton={false} render={<Link href="/request" />}>
              Перейти к заявке
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
