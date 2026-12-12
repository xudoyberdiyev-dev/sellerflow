import { useState } from 'react'
import { api, download, errorText } from '../api'
import { Badge, Button, DataTable, Icon, Input, Select, formatDateTime, type Column } from '../components'
import { useShell } from '../shell'
import { PageHeader, Pager, PeriodSelect } from './common'
import { ACTOR_LABEL, AUDIT_ACTION, auditAction, periodParams, today } from './labels'
import { useLoad } from './useLoad'
import { useDebouncedApply, useUrlFilters } from './useUrlFilters'

interface Event { id: number; at: string; actorType: string; actorId: string | null; businessId: number | null; action: string; entityType: string | null; entityId: string | null; summary: string | null; sourceIp?: string | null }
interface Page { total: number; page: number; items: Event[] }

const SIZE = 50
const ACTOR_TONE: Record<string, 'brand' | 'info' | 'neutral'> = { ADMIN: 'brand', USER: 'info', SYSTEM: 'neutral' }
const ENTITY_LABEL: Record<string, string> = { ACCESS_GRANT: 'So‘rov', ADMIN: 'Admin', USER: 'Sotuvchi', BUSINESS: 'Biznes', SUPPORT: 'Kontakt' }
const FILTER_DEFAULTS = { page: '0', range: '', actor: '', action: '', biz: '' }

/** D-6: audit jurnali — sana, bajaruvchi, amal, biznes filtrlari; server sahifalash; CSV eksport. Filtrlar manzilda saqlanadi. */
export function AuditPage() {
  const [f, update] = useUrlFilters(FILTER_DEFAULTS)
  const page = Number(f.page) || 0
  const [actorText, setActorText] = useState(f.actor)
  const [bizText, setBizText] = useState(f.biz)
  const [exporting, setExporting] = useState(false)
  const { toast } = useShell()
  const actorPending = useDebouncedApply(actorText.trim(), f.actor, (v) => update({ actor: v, page: '0' }))
  const bizPending = useDebouncedApply(bizText, f.biz, (v) => update({ biz: v, page: '0' }))
  const filters = () => {
    const p = new URLSearchParams()
    periodParams(f.range, p)
    if (f.actor) p.set('actor', f.actor)
    if (f.action) p.set('action', f.action)
    if (f.biz) p.set('businessId', f.biz)
    return p
  }
  const list = useLoad((signal) => {
    const p = filters()
    p.set('page', String(page)); p.set('size', String(SIZE))
    return api<Page>(`/audit?${p}`, { signal })
  }, [page, f.range, f.actor, f.action, f.biz])
  const any = !!(f.range || f.actor || f.action || f.biz)

  const exportCsv = async () => {
    setExporting(true)
    try {
      const r = await download(`/audit/export.csv?${filters()}`, `sellerflow-audit-${today()}.csv`)
      toast(r.truncated
        ? { tone: 'warning', title: 'Eksport qisqartirildi', description: 'Faqat eng yangi 10 000 qator yuklandi — davrni toraytiring.', audit: true }
        : { tone: 'success', title: 'Eksport tayyor', audit: true })
    } catch (e) {
      toast({ tone: 'danger', title: errorText(e) })
    } finally {
      setExporting(false)
    }
  }

  const columns: Column<Event>[] = [
    { key: 'at', header: 'Vaqt', hideable: false, render: (e) => <span className="sf-num sf-cell-sub">{formatDateTime(e.at)}</span> },
    { key: 'action', header: 'Amal', hideable: false, render: (e) => {
      const a = auditAction(e.action)
      return <span className="sf-event" data-tone={a.tone}><span className="sf-event__icon"><Icon name={a.icon} size={14} /></span><span title={e.action}>{a.label}</span></span>
    } },
    { key: 'actorType', header: 'Kim', render: (e) => (
      <span className="sf-row" style={{ flexWrap: 'nowrap' }}><Badge tone={ACTOR_TONE[e.actorType] ?? 'neutral'} dot={false}>{ACTOR_LABEL[e.actorType] ?? e.actorType}</Badge>
        {e.actorId && <span className="sf-cell-sub sf-truncate" style={{ maxWidth: 180 }}>{e.actorId}</span>}</span>) },
    { key: 'entity', header: 'Obyekt', render: (e) => <span className="sf-cell-sub">{e.entityType ? `${ENTITY_LABEL[e.entityType] ?? e.entityType} #${e.entityId ?? ''}` : '—'}</span> },
    { key: 'businessId', header: 'Biznes', align: 'right', render: (e) => <span className="sf-num">{e.businessId ?? '—'}</span> },
    { key: 'sourceIp', header: 'IP', defaultHidden: true, render: (e) => <span className="sf-id">{e.sourceIp ?? '—'}</span> },
    { key: 'summary', header: 'Izoh', render: (e) => <span className="sf-truncate sf-cell-sub" title={e.summary ?? ''}>{e.summary ?? ''}</span> },
  ]

  return (
    <div className="sf-page">
      <PageHeader title="Audit jurnali" description="Muhim amallar: kim, qachon, nima. Tijoriy qiymatlar yozilmaydi."
        actions={<Button icon="download" loading={exporting} onClick={exportCsv}>Eksport (CSV)</Button>} />
      <DataTable caption="Audit hodisalari" selectable={false} columns={columns} rows={list.data?.items ?? []} pageSize={SIZE}
        loading={list.loading && !list.data} refreshing={list.loading && !!list.data} error={list.error} onRetry={list.reload}
        footer={list.data ? <Pager page={page} total={list.data.total} size={SIZE} onPage={(p) => update({ page: String(p) })} /> : null}
        emptyTitle={any ? 'Filtr bo‘yicha hodisa yo‘q' : 'Hali hodisa yo‘q'} emptyDescription={any ? 'Filtrlarni o‘zgartirib ko‘ring.' : undefined}
        toolbar={<>
          <Input size="sm" icon={actorPending ? 'loader-circle' : 'user-search'} placeholder="Bajaruvchi (email yoki ID)" value={actorText} style={{ width: 220 }} aria-label="Bajaruvchi"
            onChange={(e) => setActorText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') update({ actor: actorText.trim(), page: '0' }) }} />
          <Select size="sm" aria-label="Amal" value={f.action} onChange={(e) => update({ action: e.target.value, page: '0' })}
            options={[{ value: '', label: 'Barcha amallar' }, ...Object.entries(AUDIT_ACTION).map(([value, a]) => ({ value, label: a.label }))]} />
          <PeriodSelect value={f.range} onChange={(v) => update({ range: v, page: '0' })} />
          <Input size="sm" icon={bizPending ? 'loader-circle' : 'store'} placeholder="Biznes ID" inputMode="numeric" value={bizText} style={{ width: 130 }} aria-label="Biznes ID"
            onChange={(e) => setBizText(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => { if (e.key === 'Enter') update({ biz: bizText, page: '0' }) }} />
          {any && <Button size="sm" variant="ghost" icon="x" onClick={() => { setActorText(''); setBizText(''); update(FILTER_DEFAULTS) }}>Tozalash</Button>}
        </>} />
    </div>
  )
}
