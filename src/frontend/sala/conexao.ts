import { useState, useEffect, useRef } from 'react'
import type { Command, Mode, Session, Snapshot } from '../../shared/jogo'
import { sound } from '../som/efeitos'
import { save } from '../armazenamento'
import { clearSession, isSession, restoreSession, saveSession } from './sessao'
import { openChannel } from './canal'

export function useConnection() {
  const [session, setSession] = useState<Session | null>(null)
  const [room, setRoom] = useState<Snapshot | null>(null)
  const [status, setStatus] = useState<'idle' | 'request' | 'online' | 'retry'>('idle')
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [invite, setInvite] = useState('')
  const channel = useRef<ReturnType<typeof openChannel> | null>(null)
  const pending = useRef<AbortController | null>(null)

  useEffect(() => {
    const code = new URLSearchParams(location.search).get('sala')?.trim().toUpperCase() || ''
    const saved = restoreSession(code)
    if (saved) {
      setSession(saved)
      setStatus('retry')
    } else if (code) setInvite(code.slice(0, 5))
    return () => pending.current?.abort()
  }, [])

  function forget(s: Session, preserve = false) {
    clearSession(s, preserve)
    setSession(null)
    setRoom(null)
    setStatus('idle')
    setInvite('')
    history.replaceState({}, '', '/')
  }

  useEffect(() => {
    if (!session) return
    const connection = openChannel(session, {
      connected(snapshot) {
        setRoom(snapshot)
        setStatus('online')
      },
      retry: () => setStatus('retry'),
      error: setError,
      ended(message, otherTab) {
        forget(session, otherTab)
        setError(message)
      },
    })
    channel.current = connection
    return () => {
      connection.stop()
      channel.current = null
    }
  }, [session])

  function cancelEntry() {
    pending.current?.abort()
    pending.current = null
    setStatus('idle')
    setFormError('')
    setInvite('')
    history.replaceState({}, '', '/')
  }

  async function enter(name: string, mode: Mode, practice: boolean, code?: string) {
    if (pending.current) return
    const attempt = new AbortController()
    pending.current = attempt
    const timeout = setTimeout(() => attempt.abort(), 10000)
    setError('')
    setFormError('')
    setStatus('request')
    try {
      const res = await fetch('/api/salas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, mode, practice, code }),
        signal: attempt.signal,
      })
      const s = await res.json()
      if (pending.current !== attempt) return
      if (!res.ok && typeof s?.message === 'string') {
        setFormError(s.message)
        setStatus('idle')
        return
      }
      if (!res.ok || !isSession(s)) throw Error()
      save('mgl.nome', name)
      saveSession(s)
      history.replaceState({}, '', '/?sala=' + s.code)
      setSession(s)
      setStatus('retry')
      sound('start')
    } catch {
      if (pending.current !== attempt) return
      setStatus('idle')
      setFormError('Servidor indisponível. Confira sua conexão.')
    } finally {
      clearTimeout(timeout)
      if (pending.current === attempt) pending.current = null
    }
  }

  function send(cmd: Command) {
    const sent = channel.current?.send(cmd)
    if (session && cmd.action === 'exit') {
      channel.current?.stop()
      forget(session)
    } else if (!sent) setError('Reconectando à mesa…')
  }
  return { room, session, status, send, enter, cancelEntry, formError, error, setError, invite }
}
export type Connection = ReturnType<typeof useConnection>
