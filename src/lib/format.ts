import { usdToRub, usdToVnd } from "@/lib/pricing"

export function formatUsd(usd: number): string {
  return `$${usd.toLocaleString("ru-RU")}`
}

export function formatTourTotal(perPerson: number, guests: number): string {
  if (guests === 1) return `${formatUsd(perPerson)} за одного`
  const label = guests === 2 ? "за двоих" : guests === 3 ? "за троих" : guests === 4 ? "за четверых" : `за ${guests} гостей`
  return `${formatUsd(perPerson * guests)} ${label}`
}

export function formatVndFromUsd(usd: number, vndRate: number): string {
  return `${usdToVnd(usd, vndRate).toLocaleString("ru-RU")} ₫`
}

export function formatVnd(vnd: number): string {
  return `${Math.round(vnd).toLocaleString("ru-RU")} ₫`
}

export function formatRubFromUsd(usd: number, rubRate: number, markupPct: number): string {
  return `${Math.round(usdToRub(usd, rubRate, markupPct)).toLocaleString("ru-RU")} ₽`
}
