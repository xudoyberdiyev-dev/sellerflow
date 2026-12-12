/* Ko'rgazma rejimi: haqiqiy API o'rniga soxta (to'qima) ma'lumot. Faqat `vite.preview.config.ts` bilan yig'iladi —
   production bundle'ga kirmaydi. Hech qanday haqiqiy sotuvchi ma'lumoti yo'q. */
const DAY = 86_400_000
const now = Date.UTC(2026, 11, 12, 9, 30)
const iso = (t: number) => new Date(t).toISOString()
let seed = 7
const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280)
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)]

const CHANNELS = ['UZUM', 'WILDBERRIES', 'OZON', 'INSTAGRAM', 'TELEGRAM_SALES', 'OFFLINE_STORE']
const STATUSES = ['ACTIVE', 'ACTIVE', 'ACTIVE', 'ACTIVE', 'ONBOARDING', 'ONBOARDING', 'SUSPENDED', 'DELETION_REQUESTED', 'CLOSED']
const sellers = Array.from({ length: 137 }, (_, i) => {
  const status = pick(STATUSES)
  const created = now - Math.floor(rnd() * 120) * DAY - i * 3_600_000
  return {
    telegramUserId: 5_120_000_000 + Math.floor(rnd() * 900_000_000), status, createdAt: iso(created),
    deletionRequestedAt: status === 'DELETION_REQUESTED' ? iso(now - 2 * DAY) : null,
    businessId: status === 'ONBOARDING' ? null : 1000 + i, primaryChannel: status === 'ONBOARDING' ? null : pick(CHANNELS),
    planCode: 'FREE', activatedAt: status === 'ONBOARDING' ? null : iso(created + DAY),
  }
}).sort((a, b) => b.createdAt.localeCompare(a.createdAt))

const ADMINS = ['dilnoza@sellerflow.uz', 'azizbek@sellerflow.uz', 'support@sellerflow.uz']
const GSTATUS = ['REQUESTED', 'APPROVED', 'APPROVED', 'DECLINED', 'EXPIRED', 'REVOKED']
const grants = Array.from({ length: 23 }, (_, i) => {
  const status = i === 0 ? 'REQUESTED' : i === 1 ? 'APPROVED' : pick(GSTATUS)
  const req = now - i * 7 * 3_600_000
  return {
    id: 412 - i, telegramUserId: sellers[(i * 5) % sellers.length].telegramUserId, adminEmail: i < 3 ? 'demo@sellerflow.uz' : pick(ADMINS),
    purpose: pick(['Narx hisobidagi xatoni tekshirish', 'Komissiya noto‘g‘ri chiqyapti degan murojaat', 'Mahsulotlar importini ko‘rib chiqish']),
    minutes: pick([30, 45, 60]), status, requestedAt: iso(req), decidedAt: status === 'REQUESTED' ? null : iso(req + 600_000),
    expiresAt: status === 'APPROVED' ? iso(now + 40 * 60_000) : null, revokedBy: status === 'REVOKED' ? 'ADMIN' : null,
  }
})

const ACTIONS = ['ADMIN_LOGIN', 'ACCESS_REQUESTED', 'ACCESS_APPROVED', 'ACCESS_DECLINED', 'ADMIN_STATUS_CHANGE', 'SELLER_REGISTERED', 'EXPORT_SELLERS', 'SUPPORT_UPDATED', 'DELETION_REQUESTED', 'ADMIN_CREATED']
const audit = Array.from({ length: 186 }, (_, i) => {
  const action = pick(ACTIONS)
  const actorType = action.startsWith('ADMIN') || action.startsWith('EXPORT') || action === 'ACCESS_REQUESTED' || action === 'SUPPORT_UPDATED' ? 'ADMIN' : action === 'SELLER_REGISTERED' || action === 'DELETION_REQUESTED' || action.startsWith('ACCESS_') ? 'USER' : 'SYSTEM'
  return {
    id: 9000 - i, at: iso(now - i * 47 * 60_000), actorType, actorId: actorType === 'ADMIN' ? pick(ADMINS) : actorType === 'USER' ? String(pick(sellers).telegramUserId) : null,
    businessId: actorType === 'USER' ? 1000 + Math.floor(rnd() * 130) : null, action,
    entityType: action.startsWith('ACCESS') ? 'ACCESS_GRANT' : action.startsWith('ADMIN') ? 'ADMIN' : 'USER', entityId: String(400 - i),
    summary: null, sourceIp: actorType === 'ADMIN' ? '10.0.0.12' : null,
  }
})

function dashboard(period: number) {
  const series = Array.from({ length: period }, (_, i) => {
    const w = 1 + i / period
    return { day: iso(now - (period - 1 - i) * DAY).slice(0, 10), newSellers: Math.round((2 + rnd() * 6) * w), activeSellers: Math.round((40 + rnd() * 18) * w), savedCalculations: Math.round((90 + rnd() * 60) * w) }
  })
  const sum = (k: 'newSellers' | 'savedCalculations') => series.reduce((a, s) => a + s[k], 0)
  const kpi = (value: number, previous: number) => ({ value, previous, changePct: previous ? ((value - previous) / previous) * 100 : null })
  return {
    period, from: series[0].day, to: series[series.length - 1].day,
    kpis: { newSellers: kpi(sum('newSellers'), Math.round(sum('newSellers') * 0.84)), activeSellers: kpi(68, 61), savedCalculations: kpi(sum('savedCalculations'), Math.round(sum('savedCalculations') * 1.06)), activeProducts: kpi(1846, 1710), totalSellers: kpi(137, 118) },
    series,
    channels: [{ channel: 'UZUM', count: 54 }, { channel: 'WILDBERRIES', count: 31 }, { channel: 'INSTAGRAM', count: 22 }, { channel: 'TELEGRAM_SALES', count: 14 }, { channel: 'OZON', count: 9 }, { channel: 'OFFLINE_STORE', count: 7 }],
    funnel: [{ step: 'STARTED', count: 212 }, { step: 'TERMS_ACCEPTED', count: 188 }, { step: 'BUSINESS_CREATED', count: 151 }, { step: 'FIRST_PRODUCT', count: 119 }, { step: 'FIRST_CALCULATION', count: 96 }],
    retention7d: { cohort: 41, retained: 27, pct: 65.9 },
  }
}

const health = {
  database: 'UP', dbLatencyMs: 3, bot: 'UP', lastPollOkAt: iso(now - 4000), lastErrorAt: null, lastError: null, processedUpdates: 48213, activeDrafts: 6,
  engineVersion: 'v3', uptimeSeconds: 3 * 86400 + 7 * 3600, serverTime: iso(now),
  backup: { state: 'OK', lastSuccessAt: iso(now - 5 * 3_600_000), lastSuccessFile: 'daily.dump', lastFailureAt: null, lastError: null, consecutiveFailures: 0 },
}

function sellersPage(q: URLSearchParams) {
  const page = Number(q.get('page') ?? 0), size = Number(q.get('size') ?? 25)
  let rows = sellers
  const status = q.get('status'); if (status) rows = rows.filter((r) => r.status === status)
  const ch = q.get('channel'); if (ch) rows = rows.filter((r) => r.primaryChannel === ch)
  const tg = q.get('telegramUserId'); if (tg) rows = rows.filter((r) => String(r.telegramUserId) === tg)
  if (q.get('sort') === 'created_asc') rows = [...rows].reverse()
  const counts: Record<string, number> = {}
  for (const s of sellers) counts[s.status] = (counts[s.status] ?? 0) + 1
  return { total: rows.length, page, size, counts, items: rows.slice(page * size, page * size + size) }
}

function route(method: string, path: string): [number, unknown, Record<string, string>?] {
  const u = new URL(path, 'http://x'), p = u.pathname, q = u.searchParams
  if (p === '/auth/me') return [200, { id: 1, email: 'demo@sellerflow.uz', role: 'SUPERADMIN' }]
  if (p === '/auth/sessions') return [200, [{ id: 1, current: true, createdAt: iso(now - 3_600_000), lastSeenAt: iso(now), userAgent: 'Chrome · macOS', ip: '10.0.0.12' }]]
  if (p === '/dashboard') return [200, dashboard(Number(q.get('period') ?? 30))]
  if (p === '/health') return [200, health]
  if (p === '/notifications') return [200, { items: audit.slice(0, 6).map(({ id, at, action, actorType, actorId, entityType, entityId, summary }) => ({ id, at, action, actorType, actorId, entityType, entityId, summary })), backupState: 'OK' }]
  if (p === '/grants/counts') { const c: Record<string, number> = {}; for (const g of grants) c[g.status] = (c[g.status] ?? 0) + 1; return [200, c] }
  if (p === '/grants' && method === 'GET') {
    let rows = grants
    const st = q.get('status'); if (st) rows = rows.filter((g) => g.status === st)
    const tg = q.get('telegramUserId'); if (tg) rows = rows.filter((g) => String(g.telegramUserId) === tg)
    const size = Number(q.get('size') ?? 25), page = Number(q.get('page') ?? 0)
    return [200, rows.slice(page * size, page * size + size), { 'X-Total-Count': String(rows.length) }]
  }
  if (p === '/sellers') return [200, sellersPage(q)]
  const sm = p.match(/^\/sellers\/(\d+)$/)
  if (sm) {
    const s = sellers.find((r) => String(r.telegramUserId) === sm[1]) ?? sellers[0]
    return [200, { ...s, businessName: null, displayName: null, terms: { version: '2026-10', acceptedAt: s.createdAt }, productCount: 14, savedCalculationCount: 63, lastActivityAt: iso(now - 2 * 3_600_000), lastStatusChange: null }]
  }
  if (p === '/audit') {
    const page = Number(q.get('page') ?? 0), size = Number(q.get('size') ?? 50)
    let rows = audit
    const a = q.get('action'); if (a) rows = rows.filter((e) => e.action === a)
    const t = q.get('actorType'); if (t) rows = rows.filter((e) => e.actorType === t)
    return [200, { total: rows.length, page, items: rows.slice(page * size, page * size + size) }]
  }
  if (p === '/admins') return [200, ADMINS.map((email, i) => ({ id: i + 1, email, role: i === 2 ? 'SUPPORT' : 'SUPERADMIN', status: 'ACTIVE', createdAt: iso(now - (90 - i * 20) * DAY), lastLoginAt: iso(now - i * 5 * 3_600_000), totpEnabled: true }))]
  if (p === '/support') return [200, { telegram: { enabled: true, url: '@sellerflow_support' }, email: { enabled: false, url: '' } }]
  if (method !== 'GET') return [403, { error: 'PREVIEW_READ_ONLY' }]
  return [404, { error: 'NOT_FOUND' }]
}

export function installMock() {
  try { sessionStorage.setItem('sf.admin.token', 'preview') } catch { /* yo'q */ }
  const real = window.fetch.bind(window)
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const i = url.indexOf('/admin/api/v1')
    if (i < 0) return real(input, init)
    const [status, body, headers] = route((init?.method ?? 'GET').toUpperCase(), url.slice(i + '/admin/api/v1'.length))
    await new Promise((r) => setTimeout(r, 180))
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...(headers ?? {}) } })
  }
}
