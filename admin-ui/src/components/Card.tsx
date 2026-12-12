import type { CSSProperties, ElementType, ReactNode } from 'react'
import { Icon } from './Icon'

export interface CardProps {
  title?: ReactNode; description?: ReactNode; actions?: ReactNode; footer?: ReactNode; children?: ReactNode
  padded?: boolean; interactive?: boolean; onClick?: () => void; style?: CSSProperties; as?: ElementType
}

/** 1px chegarali tekis sirt (soyasiz). Ixtiyoriy sarlavha va pastki qism. */
export function Card({ title, description, actions, footer, children, padded = true, interactive, onClick, style, as = 'section' }: CardProps) {
  const Tag = as
  return (
    <Tag className={`sf-card ${interactive ? 'sf-card--interactive' : ''}`} onClick={onClick} style={style}>
      {(title || actions) && (
        <div className="sf-card__head">
          <div style={{ minWidth: 0 }}>
            {title && <h3 className="sf-card__title">{title}</h3>}
            {description && <p className="sf-card__desc">{description}</p>}
          </div>
          {actions && <div className="sf-card__actions">{actions}</div>}
        </div>
      )}
      {padded ? <div className="sf-card__body">{children}</div> : children}
      {footer && <div className="sf-card__foot">{footer}</div>}
    </Tag>
  )
}

export interface SparklineProps { data?: number[]; width?: number; height?: number; color?: string; fill?: boolean; label?: string }

/** Kichik trend chizig'i. */
export function Sparkline({ data = [], width = 96, height = 32, color = 'var(--chart-1)', fill = true, label }: SparklineProps) {
  if (data.length < 2) return null
  const min = Math.min(...data), max = Math.max(...data), r = max - min || 1
  const pts = data.map((v, i) => [(i / (data.length - 1)) * width, height - 2 - ((v - min) / r) * (height - 4)])
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ')
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} style={{ flex: 'none', overflow: 'visible' }}>
      {fill && <path d={`${d} L${width} ${height} L0 ${height} Z`} fill={color} opacity="0.1" />}
      <path d={d} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

export interface StatCardProps {
  label: ReactNode; value?: ReactNode; delta?: number | null; deltaLabel?: string; trend?: number[]
  icon?: string; loading?: boolean; invertDelta?: boolean
}

/** KPI kartasi: nom, qiymat, o'zgarish % va sparkline. */
export function StatCard({ label, value, delta, deltaLabel = 'oldingi davrga nisbatan', trend, icon, loading, invertDelta }: StatCardProps) {
  if (loading) {
    return (
      <div className="sf-card sf-stat" aria-busy="true">
        <span className="sf-skel" style={{ width: 110, height: 14 }} />
        <span className="sf-skel" style={{ width: 140, height: 28 }} />
        <span className="sf-skel" style={{ width: 180, height: 12 }} />
      </div>
    )
  }
  const dir = delta == null ? null : delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat'
  const good = invertDelta ? dir === 'down' : dir === 'up'
  const tone = dir === 'flat' ? 'flat' : good ? 'up' : 'down'
  const pct = delta == null ? '' : (delta > 0 ? '+' : delta < 0 ? '−' : '') + Math.abs(delta).toFixed(1).replace('.', ',') + '%'
  return (
    <div className="sf-card sf-stat">
      <div className="sf-stat__label">{icon && <Icon name={icon} size={14} />}{label}</div>
      <div className="sf-stat__row">
        <div className="sf-stat__value">{value}</div>
        {trend && <Sparkline data={trend} color={tone === 'down' ? 'var(--danger-icon)' : 'var(--chart-1)'} />}
      </div>
      {dir && (
        <div className="sf-stat__meta">
          <span className={`sf-stat__delta sf-stat__delta--${tone}`}>
            <Icon name={dir === 'up' ? 'arrow-up-right' : dir === 'down' ? 'arrow-down-right' : 'minus'} size={12} />{pct}
          </span>
          <span>{deltaLabel}</span>
        </div>
      )}
    </div>
  )
}

export interface KpiItem {
  label: ReactNode; value?: ReactNode; delta?: number | null; deltaLabel?: string; trend?: number[]
  hint?: ReactNode; loading?: boolean; invertDelta?: boolean; onClick?: () => void; actionLabel?: string
}

/**
 * Bir panelda yonma-yon KPI'lar (alohida kartalar o'rniga): ingichka ajratgichlar, katta raqamlar,
 * pastida trend chizig'i. Kichik ekranda 2×2 bo'ladi.
 */
export function KpiStrip({ items, label }: { items: KpiItem[]; label?: string }) {
  return (
    <section className="sf-kpis" aria-label={label}>
      {items.map((k, i) => {
        const dir = k.delta == null ? null : k.delta > 0 ? 'up' : k.delta < 0 ? 'down' : 'flat'
        const good = k.invertDelta ? dir === 'down' : dir === 'up'
        const tone = dir === 'flat' ? 'flat' : good ? 'up' : 'down'
        const pct = k.delta == null ? '' : (k.delta > 0 ? '+' : k.delta < 0 ? '−' : '') + Math.abs(k.delta).toFixed(1).replace('.', ',') + '%'
        const body = (
          <>
            <span className="sf-kpi__label">{k.label}</span>
            {k.loading ? (
              <>
                <span className="sf-skel" style={{ width: 96, height: 32, margin: '6px 0 4px' }} />
                <span className="sf-skel" style={{ width: 140, height: 12 }} />
              </>
            ) : (
              <>
                <span className="sf-kpi__value">{k.value}</span>
                <span className="sf-kpi__meta">
                  {dir && (
                    <span className={`sf-stat__delta sf-stat__delta--${tone}`}>
                      <Icon name={dir === 'up' ? 'arrow-up-right' : dir === 'down' ? 'arrow-down-right' : 'minus'} size={12} />{pct}
                    </span>
                  )}
                  <span>{dir ? (k.deltaLabel ?? 'oldingi davrga nisbatan') : k.hint}</span>
                </span>
              </>
            )}
            {!k.loading && k.trend && k.trend.length > 1 && (
              <span className="sf-kpi__spark"><Sparkline data={k.trend} width={200} height={28} color={tone === 'down' ? 'var(--danger-icon)' : 'var(--chart-1)'} /></span>
            )}
          </>
        )
        return k.onClick
          ? <button key={i} type="button" className="sf-kpi sf-kpi--link" onClick={k.onClick} aria-label={k.actionLabel}>{body}<Icon name="arrow-up-right" size={14} className="sf-kpi__go" /></button>
          : <div key={i} className="sf-kpi">{body}</div>
      })}
    </section>
  )
}
