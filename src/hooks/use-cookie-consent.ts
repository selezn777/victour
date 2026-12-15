"use client"

import { useCallback, useSyncExternalStore } from "react"

// Согласие на cookie (только статистика) — в localStorage, общее для полосы
// в шапке и подключения GA. null = ещё не выбрал.
const STORAGE_KEY = "viktour-cookie-consent"
export type CookieConsentValue = "accepted" | "declined"
const listeners = new Set<() => void>()

function read(): CookieConsentValue | null {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY)
    return v === "accepted" || v === "declined" ? v : null
  } catch {
    return null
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

/** [значение, выбрать, смонтировано]. До гидратации mounted=false — полосу
 *  не рисуем, чтобы вернувшиеся гости не видели мелькания. */
export function useCookieConsent() {
  const value = useSyncExternalStore(subscribe, read, () => null)
  const mounted = useSyncExternalStore(subscribe, () => true, () => false)
  const choose = useCallback((v: CookieConsentValue) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, v)
    } catch {}
    listeners.forEach((l) => l())
  }, [])
  return [value, choose, mounted] as const
}
