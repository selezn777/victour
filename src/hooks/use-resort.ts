"use client"

import { useCallback, useSyncExternalStore } from "react"
import { RESORTS, type ResortId } from "@/lib/resorts"

// Выбранный гостем курорт — в localStorage, общий для шапки, главной и
// каталога. null = ещё не выбирал (каталог тогда сначала спрашивает курорт).
const STORAGE_KEY = "victour:resort"
const DEFAULT_RESORT: ResortId = "phuquoc"
const listeners = new Set<() => void>()

function read(): ResortId | null {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY)
    // По умолчанию Фукуок: почти все гости приходят из рилсов про остров,
    // окно выбора курорта на входе теряло их (Виктор 15.12). Сменить можно в шапке.
    return RESORTS.some((r) => r.id === v) ? (v as ResortId) : DEFAULT_RESORT
  } catch {
    return DEFAULT_RESORT
  }
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) cb()
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(cb)
    window.removeEventListener("storage", onStorage)
  }
}

export function useResort() {
  const resort = useSyncExternalStore(subscribe, read, () => null)
  const setResort = useCallback((id: ResortId) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, id)
    } catch {}
    listeners.forEach((l) => l())
  }, [])
  return [resort, setResort] as const
}
