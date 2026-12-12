import { useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react'

export interface FloatingOptions {
  placement?: 'bottom' | 'top' | 'right'
  align?: 'start' | 'end' | 'center'
  offset?: number
}

const HIDDEN: CSSProperties = { position: 'fixed', top: 0, left: 0, visibility: 'hidden' }
const MARGIN = 8

/**
 * Suzuvchi panel (menyu, popover, tooltip) uchun `position: fixed` koordinatalari.
 * Panel portal orqali body'ga chiqariladi, shuning uchun jadval yoki yon panelning `overflow: hidden`
 * qismi uni kesmaydi. Pastda joy bo'lmasa — tepaga ochiladi; ekran chetidan chiqmaydi.
 */
export function useFloating(
  open: boolean,
  anchor: RefObject<HTMLElement | null>,
  floating: RefObject<HTMLElement | null>,
  { placement = 'bottom', align = 'start', offset = 6 }: FloatingOptions = {},
): CSSProperties {
  const [style, setStyle] = useState<CSSProperties>(HIDDEN)
  useLayoutEffect(() => {
    if (!open) { setStyle(HIDDEN); return }
    const update = () => {
      const a = anchor.current, f = floating.current
      if (!a || !f) return
      const r = a.getBoundingClientRect()
      const fw = f.offsetWidth, fh = f.offsetHeight
      const vw = window.innerWidth, vh = window.innerHeight
      let top: number, left: number
      if (placement === 'right') {
        left = r.right + offset
        top = r.top + r.height / 2 - fh / 2
      } else {
        const below = r.bottom + offset, above = r.top - fh - offset
        top = placement === 'top' ? above : below
        if (placement === 'bottom' && below + fh > vh - MARGIN && above >= MARGIN) top = above
        if (placement === 'top' && above < MARGIN && below + fh <= vh - MARGIN) top = below
        left = align === 'end' ? r.right - fw : align === 'center' ? r.left + r.width / 2 - fw / 2 : r.left
      }
      left = Math.max(MARGIN, Math.min(left, vw - fw - MARGIN))
      top = Math.max(MARGIN, Math.min(top, vh - fh - MARGIN))
      setStyle({ position: 'fixed', top: Math.round(top), left: Math.round(left) })
    }
    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
    if (ro && floating.current) ro.observe(floating.current)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
      ro?.disconnect()
    }
  }, [open, anchor, floating, placement, align, offset])
  return style
}
