import { randomBytes, randomInt } from 'node:crypto'
import { z } from 'zod'
import { create, update } from './estado.ts'
import { GameError, RoomGone } from '../erros.ts'
import {
  canReplace,
  modes,
  type Mode,
  type Member,
  type Snapshot,
  type Command,
} from '../../shared/jogo.ts'
import { startMatch, play, view, type Match } from '../partida/motor.ts'
import { decide } from '../partida/bot.ts'

export type Seat = Member & { token: string; connection?: string; lastSeen?: number; joined: number }
export type Room = {
  code: string
  mode: Mode
  owner: string
  members: Seat[]
  game: Match | null
  version: number
  match: number
}
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const makeCode = () => Array.from({ length: 5 }, () => alphabet[randomInt(alphabet.length)]).join('')
const makeSeat = (name: string, bot = false): Seat => ({
  name,
  token: randomBytes(24).toString('hex'),
  bot,
  online: bot,
  again: bot,
  joined: Date.now(),
})

const requestSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(16)
    .regex(/^[\p{L}\p{N} _.-]+$/u),
  mode: z.enum(['duel', 'three', 'four', 'pairs']).optional(),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z2-9]{5}$/)
    .optional(),
  practice: z.boolean().optional(),
})
const botNames = ['Pimenta', 'Tuca', 'Zezé', 'Lola', 'Nino']
function addBot(r: Room) {
  const name = botNames.find((n) => !r.members.some((m) => m.name.toLowerCase() === n.toLowerCase()))!
  r.members.push(makeSeat(name, true))
}
export async function enter(input: unknown) {
  const parsed = requestSchema.safeParse(input)
  if (!parsed.success)
    throw new GameError('Use um apelido com até 16 letras ou números e confira os dados da sala.')
  const { name, mode, code, practice } = parsed.data
  const member = makeSeat(name)

  if (code) {
    await update(code, (room) => {
      cleanup(room)
      if (!room.members.some((m) => !m.bot)) throw new RoomGone('Sala expirada.')
      if (room.game) throw new GameError('A partida já começou.')
      if (room.members.length >= modes[room.mode].size) throw new GameError('A sala está cheia.')
      if (room.members.some((p) => p.name.toLowerCase() === name.toLowerCase()))
        throw new GameError('Esse apelido já está na sala.')
      room.members.push(member)
    })
    return { code, token: member.token }
  }
  if (!mode) throw new GameError('Escolha um modo.')
  for (let i = 0; i < 6; i++) {
    const room: Room = {
      code: makeCode(),
      mode,
      members: [member],
      owner: member.token,
      match: 0,
      version: 1,
      game: null,
    }
    if (practice) {
      while (room.members.length < modes[mode].size) addBot(room)
      begin(room)
    }
    if (await create(room)) return { code: room.code, token: member.token }
  }
  throw new GameError('Tente criar a sala novamente.')
}

function begin(r: Room) {
  r.match++
  r.game = startMatch(
    r.mode,
    r.members.map((m) => m.name),
  )
  for (const p of r.members) p.again = p.bot
}

function tryRematch(r: Room) {
  if (r.game?.winners && r.members.every((p) => p.again && p.online) && r.members.some((p) => !p.bot))
    begin(r)
}

export function connectSeat(r: Room, token: string, connection: string) {
  cleanup(r)
  const m = r.members.find((p) => p.token === token && !p.bot)
  if (!m) throw new RoomGone()
  m.connection = connection
  m.online = true
  m.lastSeen = Date.now()
  delete m.awaySince
  tryRematch(r)
}

export function disconnectSeat(r: Room, connection: string) {
  // O fechamento de uma aba antiga pode chegar depois da nova conexão.
  const m = r.members.find((p) => p.connection === connection)
  if (!m) return 'skip' as const
  delete m.connection
  m.online = false
  m.awaySince = Date.now()
}
export function snapshot(r: Room, seat: number): Snapshot {
  return {
    code: r.code,
    owner: r.members.findIndex((m) => m.token === r.owner),
    mode: r.mode,
    version: r.version,
    serverTime: Date.now(),
    match: r.match,
    seat,
    members: r.members.map(({ name, online, bot, again, awaySince }) => ({
      name,
      online,
      bot,
      again,
      awaySince,
    })),
    board: r.game ? view(r.game, seat) : null,
  }
}
export function botDelay(r: Room) {
  const g = r.game
  if (!g || g.winners || !r.members[g.active].bot || !r.members.some((m) => !m.bot && m.online))
    return 0
  return g.history.at(-1)?.type === 'attack' ? 2300 : 1350
}
export function autoPlay(r: Room, version: number) {
  if (!r.game || r.version !== version || !botDelay(r)) return 'skip' as const
  const g = r.game
  play(g, g.active, decide(view(g, g.active)))
}

function depart(r: Room, member: Seat) {
  const i = r.members.indexOf(member)
  if (i === -1) return
  if (r.game) {
    r.members[i] = makeSeat(member.name, true)
  } else r.members.splice(i, 1)
  const next = r.members.find((m) => !m.bot && m.online) ?? r.members.find((m) => !m.bot)
  if (!next) return
  if (member.token === r.owner) r.owner = next.token
  tryRematch(r)
}
export function execute(r: Room, m: Seat, cmd: Command) {
  const seat = r.members.indexOf(m)
  if (seat < 0) throw new GameError('Lugar indisponível.')
  if ('version' in cmd && cmd.version !== r.version)
    throw new GameError(
      cmd.action === 'play'
        ? 'A mesa mudou. Escolha a jogada novamente.'
        : 'A sala mudou. Confira os lugares e tente novamente.',
    )
  const cap = modes[r.mode].size
  switch (cmd.action) {
    case 'exit':
      depart(r, m)
      return
    case 'play':
      if (!r.game) throw new GameError('A mesa mudou. Escolha a jogada novamente.')
      play(r.game, seat, cmd.move)
      break
    case 'again':
      if (!r.game?.winners) throw new GameError('A partida ainda está em andamento.')
      m.again = true
      tryRematch(r)
      break
    case 'remove': {
      const p = r.members[cmd.seat]
      if (!p || m === p) throw new GameError('Lugar inválido.')
      if (!canReplace(p, Date.now()) && (m.token !== r.owner || r.game))
        throw new GameError('Esse lugar está reservado.')
      depart(r, p)
      return
    }
    default:
      if (r.owner !== m.token || r.game)
        throw new GameError('Apenas o anfitrião pode alterar a sala.')
      if (cmd.action === 'bot' && r.members.length < cap) addBot(r)
      else if (
        cmd.action === 'swap' &&
        r.mode === 'pairs' &&
        r.members[cmd.seat] &&
        cmd.seat !== seat
      ) {
        const to = (seat + 2) % 4
        if (!r.members[to]) throw new GameError('Preencha mais um lugar primeiro.')
        ;[r.members[to], r.members[cmd.seat]] = [r.members[cmd.seat], r.members[to]]
      } else if (
        cmd.action === 'ready' &&
        r.members.length === cap &&
        r.members.every((p) => p.online)
      )
        begin(r)
      else throw new GameError('Preencha os lugares e aguarde a conexão de todos.')
  }
}

export function cleanup(r: Room) {
  let changed = false
  const now = Date.now()
  for (const p of [...r.members]) {
    if (p.bot) continue
    if (p.online && now - (p.lastSeen ?? p.joined) > 65000) {
      p.online = false
      p.awaySince = p.lastSeen ?? p.joined
      delete p.connection
      changed = true
    }
    if (!r.game && !p.online && now - (p.awaySince ?? p.joined) > 90000) {
      depart(r, p)
      changed = true
    }
  }
  return changed
}
