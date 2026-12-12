import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { ApiError, api, getToken, setToken, type Me } from './api'
import { Login } from './Login'
import { ErrorBoundary } from './pages/common'
import { Notifications } from './Notifications'
import { Profile } from './pages/Profile'

// 13-noyabr LOW: sahifalar alohida chunk'larda (lazy) — birinchi yuklanish kichikroq
const Dashboard = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })))
const SystemStatus = lazy(() => import('./pages/SystemStatus').then((m) => ({ default: m.SystemStatus })))
const Sellers = lazy(() => import('./pages/Sellers').then((m) => ({ default: m.Sellers })))
const SellerDetail = lazy(() => import('./pages/SellerDetail').then((m) => ({ default: m.SellerDetail })))
const Grants = lazy(() => import('./pages/Grants').then((m) => ({ default: m.Grants })))
const AccessViewer = lazy(() => import('./pages/Grants').then((m) => ({ default: m.AccessViewer })))
const SupportPage = lazy(() => import('./pages/Support').then((m) => ({ default: m.SupportPage })))
const AuditPage = lazy(() => import('./pages/Audit').then((m) => ({ default: m.AuditPage })))
const Admins = lazy(() => import('./pages/Admins').then((m) => ({ default: m.Admins })))
import {
  Button, CommandPalette, EmptyState, IconButton, InlineAlert, Logo, Sidebar, SkeletonText, Topbar,
  type CommandItem, type Crumb, type MenuItem, type NavGroup,
} from './components'
import { ShellProvider } from './shell'
import { applyTheme, setTheme, storedTheme, systemTheme, type Theme } from './theme'

const COLLAPSE_KEY = 'sf.sidebar.collapsed'

/** D-3: sahifalar reestri — Sidebar, breadcrumbs va ⌘K shu ro'yxatdan. `superOnly` — SUPPORT'dan yashiriladi. */
interface PageDef { id: string; path: string; label: string; icon: string; group: string; superOnly?: boolean }
const PAGES: PageDef[] = [
  { id: 'dashboard', path: '/', label: 'Boshqaruv paneli', icon: 'layout-dashboard', group: 'Asosiy' },
  { id: 'sellers', path: '/sellers', label: 'Sotuvchilar', icon: 'users', group: 'Asosiy' },
  { id: 'grants', path: '/grants', label: 'Kirish so‘rovlari', icon: 'key-round', group: 'Asosiy' },
  { id: 'status', path: '/status', label: 'Tizim holati', icon: 'activity', group: 'Asosiy' },
  { id: 'support', path: '/support', label: 'Qo‘llab-quvvatlash', icon: 'life-buoy', group: 'Boshqaruv', superOnly: true },
  { id: 'audit', path: '/audit', label: 'Audit jurnali', icon: 'scroll-text', group: 'Boshqaruv', superOnly: true },
  { id: 'admins', path: '/admins', label: 'Administratorlar', icon: 'user-cog', group: 'Boshqaruv', superOnly: true },
  { id: 'profile', path: '/profile', label: 'Profil va xavfsizlik', icon: 'user-round', group: 'Hisob' },
]

export default function App() {
  const [me, setMe] = useState<Me | null>(null)
  const [mustChange, setMustChange] = useState(false)
  const [loading, setLoading] = useState(!!getToken())

  useEffect(() => {
    if (!getToken()) return
    api<Me>('/auth/me')
      .then((m) => { setMe(m); setMustChange(!!m.mustChangePassword) })
      .catch(() => setMe(null))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const onLogout = () => setMe(null)
    window.addEventListener('sf:logout', onLogout)
    return () => window.removeEventListener('sf:logout', onLogout)
  }, [])

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' })
    } catch {
      /* baribir chiqamiz */
    }
    setToken(null)
    setMe(null)
  }, [])

  if (loading) {
    return (
      <div className="sf-boot" aria-busy="true" aria-label="Yuklanmoqda">
        <Logo />
        <div style={{ width: 240 }}><SkeletonText lines={3} /></div>
      </div>
    )
  }
  if (!me) return <Login onLogin={(m, mc) => { setMe(m); setMustChange(mc) }} />

  return (
    <HashRouter>
      <ShellProvider>
        <Shell me={me} mustChange={mustChange} onPasswordChanged={() => setMustChange(false)} onLogout={logout} />
      </ShellProvider>
    </HashRouter>
  )
}

function Shell({ me, mustChange, onPasswordChanged, onLogout }:
  { me: Me; mustChange: boolean; onPasswordChanged: () => void; onLogout: () => void }) {
  const loc = useLocation()
  const nav = useNavigate()
  const superadmin = me.role === 'SUPERADMIN'
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem(COLLAPSE_KEY) === '1' } catch { return false } })
  const toggleCollapsed = useCallback(() => setCollapsed((c) => {
    try { localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1') } catch { /* storage yo'q */ }
    return !c
  }), [])
  // ⌘B / Ctrl+B — yon menyuni yig'ish/yoyish (matn maydonida emas)
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'b' || e.altKey || e.shiftKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      e.preventDefault(); toggleCollapsed()
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [toggleCollapsed])
  const [menuOpen, setMenuOpen] = useState(false)
  const [cmdOpen, setCmdOpen] = useState(false)
  const mainRef = useRef<HTMLElement>(null)
  // D-7: sahifa almashganda fokus kontentga o'tadi (ekran o'quvchi yangi sahifani e'lon qiladi), scroll tepaga
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return }
    mainRef.current?.scrollTo?.(0, 0)
    mainRef.current?.focus({ preventScroll: true })
  }, [loc.pathname])
  const [theme, setThemeState] = useState<Theme>(() => storedTheme() ?? systemTheme())

  // M-5: vaqtinchalik parol bilan faqat Profil
  const visible = useMemo(() => PAGES.filter((p) => (mustChange ? p.id === 'profile' : superadmin || !p.superOnly)), [mustChange, superadmin])
  // ichki sahifalar (/sellers/123, /grants/5) ota bo'limni faol ko'rsatadi
  const current = PAGES.find((p) => p.path === loc.pathname)
    ?? PAGES.find((p) => p.path !== '/' && loc.pathname.startsWith(p.path + '/')) ?? PAGES[0]
  const detail = current.path !== loc.pathname && loc.pathname !== '/'

  const groups: NavGroup[] = useMemo(() => {
    const out: NavGroup[] = []
    for (const p of visible.filter((x) => x.id !== 'profile')) {
      let g = out.find((x) => x.label === p.group)
      if (!g) { g = { label: p.group, items: [] }; out.push(g) }
      g.items.push({ id: p.id, label: p.label, icon: p.icon })
    }
    return out
  }, [visible])

  const go = (id: string) => {
    const p = PAGES.find((x) => x.id === id)
    if (p) nav(p.path)
    setMenuOpen(false)
  }

  const crumbs: Crumb[] = mustChange ? [{ label: 'Profil va xavfsizlik' }]
    : detail ? [{ label: current.label, onClick: (e) => { e.preventDefault(); nav(current.path) }, href: '#' + current.path },
      { label: current.id === 'sellers' ? `Sotuvchi ${loc.pathname.split('/')[2] ?? ''}` : `Ruxsat #${loc.pathname.split('/')[2] ?? ''}` }]
    : [{ label: current.label }]

  const toggleTheme = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    setThemeState(next)
  }
  useEffect(() => { applyTheme(theme) }, [theme])

  const commands: CommandItem[] = [
    ...visible.map((p) => ({ id: p.id, label: p.label, icon: p.icon, group: 'Sahifalar', onSelect: () => go(p.id) })),
    { id: 'theme', label: theme === 'dark' ? 'Yorug‘ mavzu' : 'Qorong‘i mavzu', icon: theme === 'dark' ? 'sun' : 'moon', group: 'Amallar', onSelect: toggleTheme },
    { id: 'logout', label: 'Chiqish', icon: 'log-out', group: 'Amallar', onSelect: onLogout },
  ]

  const userMenu: MenuItem[] = [
    { label: 'Profil va xavfsizlik', icon: 'user-round', onSelect: () => go('profile') },
    { label: theme === 'dark' ? 'Yorug‘ mavzu' : 'Qorong‘i mavzu', icon: theme === 'dark' ? 'sun' : 'moon', onSelect: toggleTheme },
    { separator: true },
    { label: 'Chiqish', icon: 'log-out', onSelect: onLogout },
  ]

  return (
    <div className="sf-shell" data-menu-open={menuOpen || undefined}>
      <a className="sf-skip" href="#sf-main" onClick={(e) => { e.preventDefault(); mainRef.current?.focus() }}>Asosiy kontentga o‘tish</a>
      <div className="sf-shell__side">
        <Sidebar groups={groups} active={current.id} onNavigate={go} collapsed={collapsed && !menuOpen}
          onToggleCollapsed={toggleCollapsed} role={me.role} user={{ name: me.email, role: me.role }} userMenu={userMenu} />
      </div>
      <div className="sf-shell__scrim" onClick={() => setMenuOpen(false)} aria-hidden="true" />
      <div className="sf-shell__body">
        <Topbar
          breadcrumbs={crumbs}
          onOpenSearch={mustChange ? undefined : () => setCmdOpen(true)}
          leading={<span className="sf-shell__menu-btn"><IconButton icon="menu" label="Menyuni ochish" onClick={() => setMenuOpen(true)} /></span>}
          actions={<>
            {!mustChange && <HealthIndicator onOpen={() => go('status')} />}
            {!mustChange && <Notifications />}
            <IconButton icon={theme === 'dark' ? 'sun' : 'moon'} label={theme === 'dark' ? 'Yorug‘ mavzu' : 'Qorong‘i mavzu'} onClick={toggleTheme} />
          </>}
        />
        <main className="sf-shell__main" id="sf-main" tabIndex={-1} ref={mainRef}>
          <div className="sf-shell__content">
            {mustChange ? (
              <>
                <div style={{ marginBottom: 16 }}>
                  <InlineAlert tone="warning" title="Vaqtinchalik parol">Davom etish uchun quyida parolni almashtiring.</InlineAlert>
                </div>
                <Routes>
                  <Route path="*" element={<Profile me={me} forced onChanged={onPasswordChanged} />} />
                </Routes>
              </>
            ) : (
              <ErrorBoundary resetKey={loc.pathname}>
                <Suspense fallback={<div className="sf-page" aria-busy="true"><SkeletonText lines={6} gap={14} /></div>}>
                <Routes>
                  <Route path="/" element={<Dashboard me={me} />} />
                  <Route path="/status" element={<SystemStatus />} />
                  <Route path="/sellers" element={<Sellers me={me} />} />
                  <Route path="/sellers/:tg" element={<SellerDetail me={me} />} />
                  <Route path="/grants" element={<Grants me={me} />} />
                  <Route path="/grants/:id" element={<AccessViewer />} />
                  <Route path="/support" element={superadmin ? <SupportPage /> : <Forbidden />} />
                  <Route path="/audit" element={superadmin ? <AuditPage /> : <Forbidden />} />
                  <Route path="/admins" element={superadmin ? <Admins me={me} /> : <Forbidden />} />
                  <Route path="/profile" element={<Profile me={me} onChanged={onPasswordChanged} />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
                </Suspense>
              </ErrorBoundary>
            )}
          </div>
        </main>
      </div>
      {!mustChange && <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} items={commands} placeholder="Sahifa yoki amalni qidiring…" />}
    </div>
  )
}

interface HealthLite { database: string; bot: string; backup?: { state: string } }

/** Topbar'dagi tizim holati: har 60 s da /health; 401/403 da so'rov to'xtaydi (spam yo'q). */
function HealthIndicator({ onOpen }: { onOpen: () => void }) {
  const [state, setState] = useState<'ok' | 'degraded' | 'unknown'>('unknown')
  const stopped = useRef(false)
  useEffect(() => {
    let timer: number | undefined
    const ctrl = new AbortController()
    const tick = async () => {
      if (stopped.current) return
      try {
        const h = await api<HealthLite>('/health', { signal: ctrl.signal })
        const bad = h.database !== 'UP' || h.bot === 'DEGRADED' || h.backup?.state === 'FAILED' || h.backup?.state === 'STALE'
        setState(bad ? 'degraded' : 'ok')
      } catch (e) {
        if (ctrl.signal.aborted) return
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) { stopped.current = true; return }
        setState('degraded')
      }
      timer = window.setTimeout(tick, 60_000)
    }
    tick()
    return () => { ctrl.abort(); window.clearTimeout(timer) }
  }, [])
  if (state === 'unknown') return null
  return (
    <button type="button" className="sf-health" data-state={state} title="Tizim holati (har 60 soniyada tekshiriladi)" onClick={onOpen}>
      <span className="sf-health__dot" aria-hidden="true" />
      <span>{state === 'ok' ? 'Tizim ishlayapti' : 'Tizimda muammo'}</span>
    </button>
  )
}

/** D-7: SUPPORT roli yopiq bo'limga kirsa — 403 holati (jim yo'naltirish o'rniga). */
function Forbidden() {
  const nav = useNavigate()
  return (
    <div className="sf-page">
      <EmptyState kind="forbidden" code="403" title="Bu bo‘lim faqat Superadmin uchun"
        description="Sizning rolingiz (Support) bu sahifani ko‘ra olmaydi. Kerak bo‘lsa, Superadmin’ga murojaat qiling."
        actions={<Button onClick={() => nav('/')}>Boshqaruv paneliga qaytish</Button>} />
    </div>
  )
}
