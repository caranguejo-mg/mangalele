import { randomUUID } from 'node:crypto'
import { WebSocketServer, type WebSocket } from 'ws'
import type { Server } from 'node:http'
import type { Http2SecureServer } from 'node:http2'
import { z } from 'zod'
import {
  cleanup,
  connectSeat,
  disconnectSeat,
  execute,
  snapshot,
  botDelay,
  autoPlay,
  type Room,
} from './salas.ts'
import { listen, read, update, onChange } from './estado.ts'
import { GameError, RoomGone, Unavailable } from '../erros.ts'
import { deckSize } from '../../shared/cartas.ts'
import type { Packet } from '../../shared/jogo.ts'

const id = z
  .number()
  .int()
  .min(0)
  .max(deckSize - 1)
const move = z.discriminatedUnion('type', [
  z.object({ type: z.literal('skip') }),
  z.object({ type: z.literal('place'), id, replace: id.optional() }),
  z.object({ type: z.literal('use'), id, target: id.optional() }),
  z.object({ type: z.literal('attack'), id, target: id }),
])
const version = z.number().int().positive()
const request = z.discriminatedUnion('action', [
  z.object({ action: z.literal('ping') }),
  z.object({ action: z.enum(['exit', 'again']) }),
  z.object({ action: z.enum(['bot', 'ready']), version }),
  z.object({ action: z.enum(['remove', 'swap']), seat: z.number().int().min(0).max(3), version }),
  z.object({ action: z.literal('play'), version, move }),
])

const credentials = z.object({
  code: z.string().regex(/^[A-Z2-9]{5}$/),
  token: z.string().regex(/^[a-f0-9]{48}$/),
})
type Link = {
  code: string
  token: string
  connection: string
  version: number
  ws: WebSocket
  leaving: boolean
}
type Group = { links: Set<Link>; timer?: ReturnType<typeof setTimeout>; botVersion?: number }

function send(ws: WebSocket, packet: Packet) {
  if (ws.readyState === 1) ws.send(JSON.stringify(packet))
}
function expired(ws: WebSocket) {
  send(ws, { type: 'error', fatal: true, message: 'A sala expirou ou seu lugar foi liberado.' })
  ws.close(4001)
}

export function bindSocket(server: Server | Http2SecureServer) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2048, perMessageDeflate: false })
  const groups = new Map<string, Group>()
  const waiting = new WeakSet<WebSocket>()
  server.on('upgrade', (req, socket, head) => {
    if (req.url?.split('?')[0] !== '/mesa') return
    if (
      !req.headers.origin ||
      !['http://' + req.headers.host, 'https://' + req.headers.host].includes(req.headers.origin)
    ) {
      socket.destroy()
      return
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws))
  })

  // Cada instância envia a visão privada somente aos navegadores conectados a ela.
  function deliver(code: string, room: Room | null) {
    const group = groups.get(code)
    if (!group) return
    for (const link of group.links) {
      if (link.leaving || link.ws.readyState !== 1) continue
      if (room && room.version <= link.version) continue
      const index = room?.members.findIndex((m) => m.token === link.token) ?? -1
      if (!room || index < 0) {
        expired(link.ws)
        continue
      }
      if (room.members[index].connection !== link.connection) {
        link.ws.close(room.members[index].connection ? 4003 : 1012)
        continue
      }
      link.version = room.version
      send(link.ws, { type: 'state', room: snapshot(room, index) })
    }
    if (!room || room.version < (group.botVersion ?? 0)) return
    const delay = botDelay(room)
    if (group.botVersion === room.version && group.timer) return
    clearTimeout(group.timer)
    group.botVersion = room.version
    if (!delay) return
    group.timer = setTimeout(() => {
      group.timer = undefined
      // Várias instâncias podem acordar juntas. Só uma grava a ação dessa versão.
      void update(code, (r) => autoPlay(r, room.version))
        .then((r) => deliver(code, r))
        .catch(() => refresh(code))
    }, delay)
    group.timer.unref()
  }
  async function refresh(code: string) {
    if (!groups.has(code)) return
    try {
      deliver(code, await read(code))
    } catch {
      /* O próximo pulso vai tentar recuperar o estado. */
    }
  }
  const stop = onChange((code, room) => {
    if (room) deliver(code, room)
    else void refresh(code)
  })

  async function heartbeat(code: string, group: Group) {
    try {
      const r = await update(code, (room) => {
        for (const link of group.links) {
          const seat = room.members.find((m) => m.connection === link.connection)
          if (seat && link.ws.readyState === 1) seat.lastSeen = Date.now()
        }
        if (!cleanup(room)) return 'silent'
      })
      // Também recupera notificações perdidas durante uma queda de pub/sub.
      deliver(code, r)
    } catch (e) {
      if (e instanceof RoomGone) deliver(code, null)
      else for (const link of group.links) link.ws.close(1012)
    }
  }
  const timer = setInterval(() => {
    for (const ws of wss.clients) {
      if (waiting.has(ws)) {
        ws.terminate()
        continue
      }
      if (ws.readyState === 1) {
        waiting.add(ws)
        ws.ping()
      }
    }
    for (const [code, group] of groups) void heartbeat(code, group)
  }, 20000)
  timer.unref()
  server.once('close', () => {
    stop()
    clearInterval(timer)
    for (const group of groups.values()) clearTimeout(group.timer)
    wss.close()
  })

  wss.on('connection', (ws) => {
    ws.on('error', () => ws.terminate())
    ws.on('pong', () => waiting.delete(ws))
    const hello = setTimeout(() => ws.close(4002), 12000)
    let link: Link | undefined
    let since = Date.now(),
      count = 0
    let queue = Promise.resolve()
    async function receive(raw: string) {
      // Uma saída já recebida deve ser processada mesmo se a aba fechar logo depois.
      if (!link && ws.readyState !== 1) return
      let input: unknown
      try {
        input = JSON.parse(raw)
      } catch {
        throw new GameError('Mensagem inválida.')
      }
      if (!link) {
        const auth = credentials.safeParse(input)
        if (!auth.success) {
          expired(ws)
          return
        }
        const { code, token } = auth.data
        const connection = randomUUID()
        await listen()
        const room = await update(code, (r) => connectSeat(r, token, connection))
        clearTimeout(hello)
        link = { code, token, ws, version: 0, connection, leaving: false }
        const group = groups.get(code) ?? { links: new Set<Link>() }
        groups.set(code, group)
        group.links.add(link)
        deliver(code, room)
        // Um evento remoto pode ter chegado durante a autenticação.
        void refresh(code)
        return
      }
      const cmd = request.safeParse(input)
      if (!cmd.success) throw new GameError('Comando inválido. Atualize a página e tente novamente.')
      const command = cmd.data
      if (command.action === 'ping') {
        send(ws, { type: 'pong' })
        return
      }
      const session = link
      session.leaving = command.action === 'exit'
      await update(session.code, (r) => {
        const m = r.members.find(
          (m) => m.token === session.token && m.connection === session.connection,
        )
        if (!m) throw new RoomGone()
        m.lastSeen = Date.now()
        execute(r, m, command)
      })
      if (session.leaving) ws.close(1000)
    }
    ws.on('message', (data) => {
      if (Date.now() - since > 1000) {
        since = Date.now()
        count = 0
      }
      if (++count > 24) {
        ws.close(4002)
        return
      }
      queue = queue
        .then(() => receive(data.toString()))
        .catch((e) => {
          if (e instanceof RoomGone) {
            expired(ws)
            return
          }
          if (e instanceof Unavailable) {
            ws.close(1012)
            return
          }
          send(ws, {
            type: 'error',
            message: e instanceof GameError ? e.message : 'Não foi possível jogar.',
          })
        })
    })
    ws.on('close', () => {
      clearTimeout(hello)
      void queue
        .then(async () => {
          if (!link) return
          const { code, connection } = link
          const group = groups.get(code)
          group?.links.delete(link)
          if (group && !group.links.size) {
            clearTimeout(group.timer)
            groups.delete(code)
          }
          if (link.leaving) return
          await update(code, (r) => disconnectSeat(r, connection))
        })
        .catch(() => {
          /* A presença expira se a função for interrompida. */
        })
    })
  })
}
