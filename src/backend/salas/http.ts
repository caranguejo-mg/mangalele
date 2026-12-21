import { GameError, Unavailable } from '../erros.ts'
import { enter } from './salas.ts'
import { networkInterfaces } from 'node:os'

function invite(request: Request, code: string) {
  const url = new URL(request.url)
  if (
    !process.env.VERCEL &&
    !process.env.MGL_REQUIRE_STORE &&
    !process.env.MGL_REQUIRE_REDIS &&
    ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  ) {
    const lan = Object.entries(networkInterfaces())
      .sort(([a], [b]) => Number(!/^(wl|en|eth)/.test(a)) - Number(!/^(wl|en|eth)/.test(b)))
      .flatMap(([, addresses]) => addresses || [])
      .find(
        (a) =>
          a &&
          !a.internal &&
          a.family === 'IPv4' &&
          /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address),
      )
    if (lan) url.hostname = lan.address
  }
  url.pathname = '/'
  url.search = '?sala=' + code
  return url.href
}

const maxBytes = 1024

function failure(status: number, message: string) {
  return Response.json({ message }, { status, headers: { 'Cache-Control': 'no-store' } })
}

async function readBody(request: Request) {
  if (Number(request.headers.get('content-length')) > maxBytes) return null
  const reader = request.body?.getReader()
  if (!reader) throw new SyntaxError()
  // Limita os bytes recebidos inclusive em requisições sem Content-Length.
  const bytes = new Uint8Array(maxBytes)
  let size = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (size + value.length > maxBytes) {
        void reader.cancel().catch(() => {})
        return null
      }
      bytes.set(value, size)
      size += value.length
    }
  } finally {
    reader.releaseLock()
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, size))
}

export async function openRoom(request: Request) {
  const type = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  if (type !== 'application/json') return failure(415, 'Envie os dados da sala em JSON.')
  const origin = request.headers.get('origin')
  const { host } = new URL(request.url)
  if (origin && !['http://' + host, 'https://' + host].includes(origin))
    return failure(403, 'Origem inválida.')

  let data: unknown
  try {
    const raw = await readBody(request)
    if (raw === null) return failure(413, 'Os dados da sala excedem o limite de tamanho.')
    data = JSON.parse(raw)
  } catch {
    return failure(400, 'JSON inválido. Confira os dados da sala.')
  }
  try {
    const session = await enter(data)
    return Response.json(
      { ...session, invite: invite(request, session.code) },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (e) {
    if (e instanceof GameError) return failure(e instanceof Unavailable ? 503 : 400, e.message)
    return failure(500, 'Não foi possível entrar. Tente novamente.')
  }
}
