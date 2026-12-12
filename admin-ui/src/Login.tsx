import { useEffect, useRef, useState, type FormEvent } from 'react'
import QRCode from 'qrcode'
import { ApiError, api, errorText, setToken, takeSessionExpired, type Me } from './api'
import { Button, Field, InlineAlert, Input, LogoMark, OtpInput } from './components'

interface LoginResponse {
  status: 'OK' | 'TOTP_REQUIRED' | 'TOTP_SETUP_REQUIRED'
  token?: string
  setupToken?: string
  totpSecret?: string
  otpauthUri?: string
  admin?: Me
  mustChangePassword?: boolean
}

type Stage =
  | { kind: 'password' }
  | { kind: 'code' }
  | { kind: 'setup'; step: 1 | 2; setupToken: string; secret: string; uri: string }
  | { kind: 'locked'; reason: 'LOCKED' | 'TOO_MANY_ATTEMPTS' }

/** D-4: Kirish — parol, 2FA ulash (QR → kod), OTP, bloklanish holati, sessiya tugashi xabari. */
export function Login({ onLogin }: { onLogin: (me: Me, mustChangePassword: boolean) => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [stage, setStage] = useState<Stage>({ kind: 'password' })
  const [error, setError] = useState<string | null>(null)
  const [expired] = useState(() => takeSessionExpired())
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const [qr, setQr] = useState<string | null>(null)

  const setupUri = stage.kind === 'setup' ? stage.uri : null
  useEffect(() => {
    if (!setupUri) return
    QRCode.toDataURL(setupUri, { margin: 1, width: 200 }).then(setQr).catch(() => setQr(null))
  }, [setupUri])

  function finish(r: LoginResponse) {
    if (r.status === 'OK' && r.token && r.admin) {
      setToken(r.token)
      onLogin(r.admin, !!r.mustChangePassword)
    }
  }

  async function send(otp?: string) {
    if (lock.current) return // ikki marta yuborilmasin
    lock.current = true
    setError(null)
    setBusy(true)
    try {
      if (stage.kind === 'setup') {
        finish(await api<LoginResponse>('/auth/totp/confirm', { method: 'POST', body: { setupToken: stage.setupToken, code: otp ?? code } }))
        return
      }
      const r = await api<LoginResponse>('/auth/login', {
        method: 'POST',
        body: { email, password, code: stage.kind === 'code' ? otp ?? code : undefined },
      })
      if (r.status === 'TOTP_REQUIRED') {
        setStage({ kind: 'code' })
        setCode('')
      } else if (r.status === 'TOTP_SETUP_REQUIRED') {
        setStage({ kind: 'setup', step: 1, setupToken: r.setupToken!, secret: r.totpSecret!, uri: r.otpauthUri! })
        setCode('')
      } else {
        finish(r)
      }
    } catch (err) {
      if (err instanceof ApiError && (err.code === 'LOCKED' || err.code === 'TOO_MANY_ATTEMPTS')) {
        setStage({ kind: 'locked', reason: err.code })
      } else {
        setError(errorText(err))
        setCode('')
      }
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    void send()
  }

  const back = () => { setStage({ kind: 'password' }); setCode(''); setError(null) }

  return (
    <div className="sf-auth">
      <div className="sf-auth__inner">
        <div className="sf-auth__brand">
          <LogoMark size={36} />
          <h1 className="sf-auth__title">SellerFlow Admin</h1>
          <p className="sf-auth__sub">Faqat platforma administratorlari uchun</p>
        </div>
        <form onSubmit={submit} className="sf-card sf-auth__card" aria-label="Kirish">
          {expired && stage.kind === 'password' && (
            <InlineAlert tone="warning" title="Sessiya tugadi">Xavfsizlik uchun qaytadan kiring.</InlineAlert>
          )}
          {error && <InlineAlert tone="danger">{error}</InlineAlert>}

          {stage.kind === 'password' && (
            <>
              <Field label="Email">
                <Input type="email" autoComplete="username" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
              <Field label="Parol">
                <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              </Field>
              <Button type="submit" variant="primary" loading={busy} disabled={busy} className="sf-btn--block">Kirish</Button>
            </>
          )}

          {stage.kind === 'code' && (
            <>
              <div>
                <h2 className="sf-auth__step-title">Ikki bosqichli tasdiqlash</h2>
                <p className="sf-auth__hint">Authenticator ilovasidagi 6 xonali kodni kiriting.</p>
              </div>
              <OtpInput value={code} onChange={setCode} onComplete={(v) => void send(v)} disabled={busy} invalid={!!error} autoFocus />
              <Button type="submit" variant="primary" loading={busy} disabled={busy || code.length !== 6} className="sf-btn--block">Tasdiqlash</Button>
              <Button variant="ghost" onClick={back}>Ortga</Button>
            </>
          )}

          {stage.kind === 'setup' && (
            <>
              <ol className="sf-steps" aria-label="2FA ulash bosqichlari">
                <li data-state={stage.step === 1 ? 'current' : 'done'} aria-current={stage.step === 1 ? 'step' : undefined}><span className="sf-steps__n">1</span>QR kodni skanerlash</li>
                <li data-state={stage.step === 2 ? 'current' : undefined} aria-current={stage.step === 2 ? 'step' : undefined}><span className="sf-steps__n">2</span>Kodni tasdiqlash</li>
              </ol>
              {stage.step === 1 ? (
                <>
                  <InlineAlert tone="info">Ikki bosqichli himoya majburiy. Google Authenticator yoki Authy ilovasida QR kodni skanerlang.</InlineAlert>
                  {qr && <img className="sf-auth__qr" src={qr} alt="2FA QR kod" width={200} height={200} />}
                  <div className="sf-auth__secret">
                    <span className="sf-auth__hint">Skanerlab bo‘lmasa, kalitni qo‘lda kiriting:</span>
                    <code className="sf-mono" data-testid="totp-secret">{stage.secret}</code>
                  </div>
                  <Button variant="primary" onClick={() => setStage({ ...stage, step: 2 })} className="sf-btn--block">Davom etish</Button>
                </>
              ) : (
                <>
                  <p className="sf-auth__hint">Ilovada paydo bo‘lgan 6 xonali kodni kiriting.</p>
                  <OtpInput value={code} onChange={setCode} onComplete={(v) => void send(v)} disabled={busy} invalid={!!error} autoFocus />
                  <Button type="submit" variant="primary" loading={busy} disabled={busy || code.length !== 6} className="sf-btn--block">2FA ni yoqish</Button>
                  <Button variant="ghost" onClick={() => setStage({ ...stage, step: 1 })}>QR kodga qaytish</Button>
                </>
              )}
            </>
          )}

          {stage.kind === 'locked' && (
            <>
              <InlineAlert tone="danger" title={stage.reason === 'LOCKED' ? 'Akkaunt vaqtincha bloklandi' : 'Juda ko‘p urinish'}>
                {stage.reason === 'LOCKED'
                  ? 'Ko‘p marta noto‘g‘ri parol yoki kod kiritildi. 15 daqiqadan keyin qayta urinib ko‘ring. Bu siz bo‘lmasangiz — SUPERADMIN’ga xabar bering.'
                  : 'Bu qurilmadan juda ko‘p xato urinish bo‘ldi. 15 daqiqadan keyin qayta urinib ko‘ring.'}
              </InlineAlert>
              <Button variant="secondary" onClick={back}>Kirish sahifasiga qaytish</Button>
            </>
          )}
        </form>
      </div>
    </div>
  )
}
