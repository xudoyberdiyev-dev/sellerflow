import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * Ro'yxat filtrlari manzil satrida (?tab=…&page=…) saqlanadi: sahifa yangilansa, orqaga qaytilsa
 * yoki havola ulashilsa filtrlar yo'qolmaydi. Standart qiymatlar manzilga yozilmaydi.
 */
export function useUrlFilters<T extends Record<string, string>>(defaults: T): [T, (patch: Partial<T>) => void] {
  const [params, setParams] = useSearchParams()
  const key = JSON.stringify(defaults)
  const values = useMemo(() => {
    const d = JSON.parse(key) as T
    const out = { ...d }
    for (const k of Object.keys(d)) { const v = params.get(k); if (v != null) (out as Record<string, string>)[k] = v }
    return out
  }, [params, key])
  const update = useCallback((patch: Partial<T>) => {
    setParams((prev) => {
      const d = JSON.parse(key) as T
      const next = new URLSearchParams(prev)
      for (const [k, v] of Object.entries(patch)) {
        if (v == null || v === d[k]) next.delete(k); else next.set(k, String(v))
      }
      return next
    }, { replace: true })
  }, [setParams, key])
  return [values, update]
}

/** Yozilayotgan qiymat `delay` ms to'xtagandan keyin qo'llanadi (har harfda so'rov ketmaydi). */
export function useDebouncedApply(value: string, applied: string, apply: (v: string) => void, delay = 450, accept: (v: string) => boolean = () => true) {
  const [pending, setPending] = useState(false)
  useEffect(() => {
    if (value === applied || !accept(value)) { setPending(false); return }
    setPending(true)
    const t = window.setTimeout(() => { setPending(false); apply(value) }, delay)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, applied, delay])
  return pending
}
