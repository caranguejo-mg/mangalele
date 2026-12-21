import WebSocket from 'ws'
import { strict as assert } from 'node:assert'
import { setTimeout as pause } from 'node:timers/promises'
import {
  modes,
  type Mode,
  type Packet,
  type Session,
  type Snapshot,
  type Command,
} from '../src/shared/jogo'
import { decide } from '../src/backend/partida/bot'

const origin = process.env.BASE_URL ?? 'http://localhost:3210'
const peer = process.env.PEER_URL ?? origin
type Client = { ws: WebSocket; state?: Snapshot; errors: string[]; pongs: number; session: Session }
async function wait(check: () => boolean) {
  for (let n = 0; n < 800; n++) {
    if (check()) return
    await pause(10)
  }
  throw Error('A sala não sincronizou a tempo.')
}
async function join(mode: Mode, i: number, code?: string) {
  const host = i % 2 === 0 ? peer : origin
  const res = await fetch(host + '/api/salas', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: host },
    body: JSON.stringify({ mode, name: 'Jogador ' + i, code }),
  })
  assert.equal(res.status, 200)
  const session = (await res.json()) as Session
  return connect(session, host)
}
async function connect(session: Session, host = origin) {
  const ws = new WebSocket(host.replace('http', 'ws') + '/mesa', { origin: host })
  const c: Client = { ws, errors: [], pongs: 0, session }
  ws.on('close', (code) => {
    if (code === 4002) console.error('O cliente enviou comandos rápido demais.')
  })
  ws.on('open', () => ws.send(JSON.stringify(session)))
  ws.on('message', (data) => {
    const packet = JSON.parse(data.toString()) as Packet
    if (packet.type === 'state') c.state = packet.room
    else if (packet.type === 'error') c.errors.push(packet.message)
    else c.pongs++
  })
  await wait(() => !!c.state)
  return c
}
function send(c: Client, cmd: Command) {
  c.ws.send(JSON.stringify(cmd))
}
async function exercise(mode: Mode) {
  const all: Client[] = []
  try {
    const owner = await join(mode, 1)
    all.push(owner)
    const beforePing = owner.state!.version
    owner.ws.send(JSON.stringify({ action: 'ping' }))
    await wait(() => owner.pongs === 1)
    assert.equal(owner.state!.version, beforePing)
    for (let i = 1; i < modes[mode].size; i++) all.push(await join(mode, i + 1, owner.session.code))
    const synced = async (version: number) => wait(() => all.every((c) => c.state!.version > version))
    await wait(() =>
      all.every(
        (c) => c.state!.members.length === all.length && c.state!.members.every((m) => m.online),
      ),
    )
    if (mode === 'pairs') {
      const v = owner.state!.version
      send(owner, { action: 'swap', seat: 1, version: v })
      await synced(v)
      assert.equal(all[1].state!.seat, 2)
      send(owner, { action: 'swap', seat: 1, version: v })
      await wait(() => owner.errors.length === 1)
      assert.match(owner.errors[0], /mudou/)
      assert.equal(all[1].state!.seat, 2)
      owner.errors = []
    }
    send(owner, { action: 'ready', version: owner.state!.version })
    await wait(() => all.every((c) => !!c.state?.board))
    const guest = all[1]
    const hand = guest.state!.board!.hand
    guest.ws.close()
    await wait(() => !owner.state!.members[guest.state!.seat].online)
    all[1] = await connect(guest.session)
    await wait(() => all.every((c) => c.state!.members.every((m) => m.online)))
    assert.deepEqual(all[1].state!.board!.hand, hand)
    const wrong = all.find((c) => c.state!.seat !== owner.state!.board!.active)!
    send(wrong, { action: 'play', version: wrong.state!.version, move: { type: 'skip' } })
    await wait(() => wrong.errors.length === 1)
    wrong.errors = []
    let steps = 0
    while (!owner.state!.board!.winners) {
      const c = all.find((c) => c.state!.seat === owner.state!.board!.active)!
      const b = c.state!.board!,
        version = c.state!.version
      for (const player of all) {
        const board = player.state!.board!
        assert.deepEqual(board.score, b.score)
        assert.equal(typeof board.deck, 'number')
        assert(!JSON.stringify(player.state).includes('token'))
        for (const p of board.players) {
          assert.equal(typeof p.trap, 'boolean')
          assert(!('hand' in p))
        }
        if (player !== c) assert.equal(board.legal.length, 0)
      }
      const move = decide(b)
      await pause(48) // Respeita o limite de mensagens por conexão.
      send(c, { action: 'play', move, version })
      await synced(version)
      assert(++steps <= 230)
      if (steps === 1) {
        send(c, { action: 'play', move, version })
        await wait(() => c.errors.length === 1)
        c.errors = []
      }
    }
    const b = owner.state!.board!
    console.log(mode, steps, 'ações em', b.turn, 'turnos · placar', b.score.join(' × '))
    // Um jogador aceita a revanche e perde a conexão antes dos demais.
    const voter = all[1]
    const seat = voter.state!.seat
    send(voter, { action: 'again' })
    await wait(() => owner.state!.members[seat].again)
    voter.ws.close()
    await wait(() => !owner.state!.members[seat].online)
    for (const c of all) if (c !== voter) send(c, { action: 'again' })
    await wait(() => owner.state!.members.every((p) => p.again))
    assert.equal(owner.state!.match, 1)
    all[1] = await connect(voter.session, peer)
    await wait(() => all.every((c) => c.state!.match === 2))
    assert(all.every((c) => !c.errors.length))
    send(all[1], { action: 'exit' })
    all[1].ws.close()
    await wait(() => owner.state!.members.some((p) => p.bot))
  } finally {
    for (const c of all)
      if (c.ws.readyState === 1) {
        send(c, { action: 'exit' })
        c.ws.close()
      }
  }
}
for (const mode of Object.keys(modes) as Mode[]) await exercise(mode)
console.log(
  'Salas, reconexão, proteção das mãos, turnos, revanche e substituição por bot passaram nos quatro modos.',
)
