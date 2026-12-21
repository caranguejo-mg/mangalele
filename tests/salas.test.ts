import { strict as assert } from 'node:assert'
import test from 'node:test'
import {
  autoPlay,
  cleanup,
  connectSeat,
  disconnectSeat,
  execute,
  snapshot,
  type Room,
} from '../src/backend/salas/salas'
import { openRoom } from '../src/backend/salas/http'

function lobby(): Room {
  return {
    code: 'ABCDE',
    mode: 'pairs',
    owner: 'Ana',
    members: ['Ana', 'Bia', 'Caio', 'Davi'].map((name) => ({
      name,
      token: name,
      online: true,
      connection: name,
      bot: false,
      again: false,
      joined: Date.now(),
    })),
    version: 5,
    match: 0,
    game: null,
  }
}

function finished() {
  const r = lobby()
  execute(r, r.members[0], { action: 'ready', version: r.version })
  r.game!.winners = [0]
  return r
}

test('Remoção atrasada não retira o jogador que acabou de ocupar o lugar', () => {
  const r = lobby()
  const cmd = { action: 'remove', seat: 1, version: r.version } as const
  execute(r, r.members[1], { action: 'exit' })
  r.version++
  assert.throws(() => execute(r, r.members[0], cmd), /mudou/)
  assert.equal(r.members[1].name, 'Caio')
})

test('Troca de dupla atrasada não reorganiza uma sala diferente', () => {
  const r = lobby()
  const cmd = { action: 'swap', seat: 1, version: r.version } as const
  execute(r, r.members[0], cmd)
  r.version++
  assert.throws(() => execute(r, r.members[0], cmd), /mudou/)
  assert.equal(r.members[2].name, 'Bia')
})

test('A saída de um jogador não inicia a revanche com outra pessoa desconectada', () => {
  const r = finished()
  for (const m of r.members.slice(0, 3)) execute(r, m, { action: 'again' })
  r.members[0].online = false
  execute(r, r.members[3], { action: 'exit' })
  assert.equal(r.match, 1)
})

test('Sala sem anfitrião promove um participante conectado e preserva os demais', () => {
  const r = lobby()
  r.members[0].online = false
  r.members[0].awaySince = Date.now() - 91_000
  r.members[1].online = false
  assert(cleanup(r))
  assert.equal(r.owner, 'Caio')
  assert.equal(snapshot(r, 1).owner, 1)
  assert.equal(r.members.length, 3)
  assert.equal(cleanup(r), false)
})

test('Bot de uma versão anterior não joga após a mudança da sala', () => {
  const r = lobby()
  execute(r, r.members[0], { action: 'ready', version: r.version })
  r.members[r.game!.active].bot = true
  const before = structuredClone(r)
  assert.equal(autoPlay(r, r.version - 1), 'skip')
  assert.deepEqual(r, before)
})

function post(body: string, contentType = 'application/json') {
  return openRoom(
    new Request('http://localhost/api/salas', {
      method: 'POST',
      headers: { 'Content-Type': contentType },
      body,
    }),
  )
}

test('A API limita o corpo também sem Content-Length', async () => {
  const response = await post(JSON.stringify({ name: 'a'.repeat(1100) }))
  assert.equal(response.status, 413)
})

test('A API responde em JSON com erro legível para formulários inválidos', async () => {
  const response = await post('{', 'application/json; charset=utf-8')
  assert.equal(response.status, 400)
  assert.match((await response.json()).message, /inválido/)
})

test('A última reconexão conclui uma revanche já aceita por todos uma única vez', () => {
  const r = finished()
  execute(r, r.members[0], { action: 'again' })
  disconnectSeat(r, 'Ana')
  for (const m of r.members.slice(1)) execute(r, m, { action: 'again' })
  assert.equal(r.match, 1)
  connectSeat(r, 'Ana', 'novo')
  assert.equal(r.match, 2)
  assert.equal(r.game!.winners, null)
  assert(r.members.every((m) => !m.again))
  assert.equal(disconnectSeat(r, 'Ana'), 'skip')
  assert.equal(r.members[0].connection, 'novo')
  assert.equal(r.members[0].online, true)
  connectSeat(r, 'Ana', 'outra-aba')
  assert.equal(r.match, 2)
})

test('O bot só assume após o prazo de retorno e a credencial antiga expira', () => {
  const r = finished()
  const guest = r.members[1]
  disconnectSeat(r, guest.connection!)
  const cmd = { action: 'remove', version: r.version, seat: 1 } as const
  assert.throws(() => execute(r, r.members[0], cmd), /reservado/)
  guest.awaySince = Date.now() - 60_000
  execute(r, r.members[0], cmd)
  assert(r.members[1].bot)
  assert.throws(() => connectSeat(r, guest.token, 'antiga'))
})

test('O bot não repete o apelido de um jogador com caixa diferente', () => {
  const r = lobby()
  r.members.length = 1
  r.members[0].name = 'pimenta'
  execute(r, r.members[0], { action: 'bot', version: r.version })
  assert.notEqual(r.members[1].name.toLowerCase(), 'pimenta')
})

test('Dois comandos baseados na mesma sala não adicionam dois bots', () => {
  const r = lobby()
  r.members.length = 1
  const cmd = { action: 'bot', version: r.version } as const
  execute(r, r.members[0], cmd)
  r.version++
  assert.throws(() => execute(r, r.members[0], cmd), /mudou/)
  assert.equal(r.members.length, 2)
})

test('O tempo e o estado público de desconexão não expõem credenciais', () => {
  const r = finished()
  r.members[0].token = 'credencial-privada'
  r.members[0].connection = 'canal-privado'
  disconnectSeat(r, 'Bia')
  const state = snapshot(r, 0)
  assert(state.serverTime >= state.members[1].awaySince!)
  assert(!JSON.stringify(state).includes('credencial-privada'))
  assert(!JSON.stringify(state).includes('canal-privado'))
})
