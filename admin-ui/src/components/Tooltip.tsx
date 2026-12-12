import { cloneElement, isValidElement, useId, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useFloating } from './floating'

/** Klaviatura tugmasi belgisi. */
export function Kbd({ children }: { children: ReactNode }) { return <kbd className="sf-kbd">{children}</kbd> }

export interface TooltipProps { content: ReactNode; shortcut?: string; placement?: 'top' | 'bottom' | 'right'; defaultOpen?: boolean; children: ReactElement }

/** Hover/fokus tooltip. Faqat qisqa matn; muhim ma'lumot bu yerda yashirilmaydi. Portal orqali — hech qayerda kesilmaydi. */
export function Tooltip({ content, shortcut, placement = 'top', children, defaultOpen = false }: TooltipProps) {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()
  const anchor = useRef<HTMLSpanElement>(null)
  const tip = useRef<HTMLSpanElement>(null)
  const pos = useFloating(open, anchor, tip, { placement, align: 'center', offset: 8 })
  const child = isValidElement(children)
    ? cloneElement(children as ReactElement<{ 'aria-describedby'?: string }>, { 'aria-describedby': open ? id : undefined })
    : children
  return (
    <span ref={anchor} className="sf-tooltip-wrap" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(defaultOpen)}
      onFocus={() => setOpen(true)} onBlur={() => setOpen(defaultOpen)} onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false) }}>
      {child}
      {open && createPortal(
        <span ref={tip} role="tooltip" id={id} className="sf-tooltip" style={pos}>
          {content}{shortcut && <Kbd>{shortcut}</Kbd>}
        </span>,
        document.body)}
    </span>
  )
}
