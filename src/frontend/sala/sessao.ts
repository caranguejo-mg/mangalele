import type { Session } from '../../shared/jogo'
import { load, save } from '../armazenamento'

const KEY = 'mgl.sessao'

export function isSession(value: unknown): value is Session {
  if (!value || typeof value !== 'object') return false
  const s = value as Partial<Session>
  return (
    typeof s.code === 'string' &&
    /^[A-Z2-9]{5}$/.test(s.code) &&
    typeof s.token === 'string' &&
    /^[a-f0-9]{48}$/.test(s.token) &&
    typeof s.invite === 'string' &&
    /^https?:\/\//.test(s.invite)
  )
}

function readSaved(code?: string) {
  const key = KEY + (code ?? '')
  const scope = code ? 'localStorage' : 'sessionStorage'
  const raw = load(key, scope)
  if (raw === null) return null
  try {
    const s: unknown = JSON.parse(raw)
    if (isSession(s) && (!code || s.code === code)) return s
  } catch {
    // Os dados de uma sessão antiga podem estar incompletos.
  }
  save(key, null, scope)
  return null
}

export function restoreSession(code: string) {
  const tab = readSaved()
  if (!code || tab?.code === code) return tab
  const s = readSaved(code)
  if (s) save(KEY, JSON.stringify(s), 'sessionStorage')
  return s
}

export function saveSession(s: Session) {
  const raw = JSON.stringify(s)
  save(KEY, raw, 'sessionStorage')
  save(KEY + s.code, raw)
}

export function clearSession(s: Session, preserve = false) {
  if (readSaved()?.token === s.token) save(KEY, null, 'sessionStorage')
  if (!preserve && readSaved(s.code)?.token === s.token) save(KEY + s.code, null)
}
