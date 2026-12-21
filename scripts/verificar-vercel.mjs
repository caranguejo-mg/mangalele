// Usa processos separados para que um cache global em memória não consiga mascarar falhas.
import { fork } from 'node:child_process'
import { once } from 'node:events'
import { setTimeout as pause } from 'node:timers/promises'
import { randomUUID } from 'node:crypto'
import { strict as assert } from 'node:assert'
import { fileURLToPath } from 'node:url'
import WebSocket from 'ws'

if (process.argv[2] === 'worker') {
  const path = process.argv[3]
  const { default: server } = await import(
    '../.vercel/output/functions/' + path + '.func/handler.mjs'
  )
  server.listen(0, '127.0.0.1', () => process.send(server.address().port))
} else {
  if (!process.env.REDIS_URL && !process.env.MGL_DATABASE_URL_UNPOOLED)
    throw Error('Defina REDIS_URL ou MGL_DATABASE_URL_UNPOOLED para os testes.')
  const env = 'teste-' + randomUUID()
  const workers = []
  const connections = []
  async function start(endpoint, configured = true) {
    const proc = fork(fileURLToPath(import.meta.url), ['worker', endpoint], {
      env: {
        ...process.env,
        VERCEL: '1',
        VERCEL_ENV: env,
        REDIS_URL: configured ? process.env.REDIS_URL : '',
        KV_URL: '',
        MGL_DATABASE_URL_UNPOOLED: configured ? process.env.MGL_DATABASE_URL_UNPOOLED : '',
      },
    })
    workers.push(proc)
    const [port] = await once(proc, 'message', { signal: AbortSignal.timeout(12000) })
    return { proc, origin: 'http://127.0.0.1:' + port }
  }
  async function enter(server, name, code) {
    const { origin } = server
    return fetch(origin + '/api/salas', {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify({ name, mode: 'duel', code }),
    })
  }
  async function until(check) {
    for (let i = 0; i < 800; i++) {
      if (check()) return
      await pause(10)
    }
    throw Error('A atualização não chegou a tempo.')
  }
  async function connect(server, session) {
    const { origin } = server
    const ws = new WebSocket(origin.replace('http', 'ws') + '/mesa', { origin })
    connections.push(ws)
    const client = { ws }
    ws.on('open', () => ws.send(JSON.stringify(session)))
    ws.on('message', (data) => {
      const msg = JSON.parse(data.toString())
      if (msg.type === 'state') client.room = msg.room
    })
    await until(() => client.room)
    return client
  }
  try {
    const misconfigured = await start('api/salas', false)
    assert.equal((await enter(misconfigured, 'Teste')).status, 503)
    const a = await start('api/salas'),
      b = await start('mesa')
    const owner = await (await enter(a, 'Sol')).json()
    const first = await connect(a, owner)
    const applicants = await Promise.all([enter(a, 'Lua', owner.code), enter(b, 'Mar', owner.code)])
    assert.deepEqual(applicants.map((r) => r.status).sort(), [200, 400])
    const guest = await applicants.find((r) => r.ok).json()
    const second = await connect(b, guest)
    await until(() => first.room.members.length === 2 && first.room.members.every((p) => p.online))
    first.ws.send(JSON.stringify({ action: 'ready', version: first.room.version }))
    await until(() => first.room.board && second.room.board)
    const previous = first.room
    a.proc.kill()
    await once(a.proc, 'exit')
    const c = await start('mesa')
    const restored = await connect(c, owner)
    await until(() => second.room.version === restored.room.version)
    assert.deepEqual(restored.room.board, previous.board)
    assert.equal(restored.room.owner, restored.room.seat)
    const active = restored.room.board.active === restored.room.seat ? restored : second
    const version = active.room.version
    active.ws.send(JSON.stringify({ action: 'play', move: { type: 'skip' }, version }))
    await until(() => second.room.version > version && second.room.version === restored.room.version)
    assert.deepEqual(restored.room.board.score, second.room.board.score)
    console.log(
      'Build Vercel · ausência de armazenamento detectada, última vaga exclusiva, retomada em nova instância e sincronização OK.',
    )
    restored.ws.send(JSON.stringify({ action: 'exit' }))
    await until(() => second.room.members.some((p) => p.bot))
    second.ws.send(JSON.stringify({ action: 'exit' }))
    await once(second.ws, 'close', { signal: AbortSignal.timeout(5000) })
  } finally {
    for (const ws of connections) ws.terminate()
    for (const proc of workers) if (!proc.killed) proc.kill()
  }
}
