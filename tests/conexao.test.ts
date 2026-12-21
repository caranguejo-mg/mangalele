import { strict as assert } from 'node:assert'
import test, { type TestContext } from 'node:test'
import { openChannel } from '../src/frontend/sala/canal'
import { clearSession, restoreSession, saveSession } from '../src/frontend/sala/sessao'

const session = {
  code: 'ABCDE',
  token: 'a'.repeat(48),
  invite: 'https://jogo.local/?sala=ABCDE',
}

function browserGlobal(t: TestContext, name: string, value: unknown) {
  const old = Object.getOwnPropertyDescriptor(globalThis, name)
  Object.defineProperty(globalThis, name, { configurable: true, value })
  t.after(() => {
    if (old) Object.defineProperty(globalThis, name, old)
    else Reflect.deleteProperty(globalThis, name)
  })
}

class StorageMock {
  values = new Map<string, string>()
  getItem(key: string) {
    return this.values.get(key) ?? null
  }
  setItem(key: string, value: string) {
    this.values.set(key, value)
  }
  removeItem(key: string) {
    this.values.delete(key)
  }
}

test('Sessão inválida na aba não impede recuperar a sala do convite', (t) => {
  const tab = new StorageMock(),
    local = new StorageMock()
  browserGlobal(t, 'window', { sessionStorage: tab, localStorage: local })
  saveSession(session)
  tab.setItem('mgl.sessao', '{')
  assert.deepEqual(restoreSession('ABCDE'), session)
  assert.equal(restoreSession('BCDEF'), null)
  assert.deepEqual(restoreSession(''), session)
  clearSession(session, true)
  assert.equal(restoreSession(''), null)
  assert.deepEqual(restoreSession('ABCDE'), session)
  clearSession(session)
  assert.equal(restoreSession('ABCDE'), null)
})

test('Bloqueio de armazenamento não interrompe a sessão em memória', (t) => {
  browserGlobal(t, 'window', {
    get sessionStorage() {
      throw Error('indisponível')
    },
    get localStorage() {
      throw Error('indisponível')
    },
  })
  saveSession(session)
  assert.equal(restoreSession('ABCDE'), null)
  clearSession(session)
})

test('A volta do celular verifica a conexão, ignora a antiga e para ao trocar de aba', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const sockets: TestSocket[] = []
  class TestSocket {
    static OPEN = 1
    static CLOSING = 2
    readyState = 1
    sent: unknown[] = []
    constructor() {
      sockets.push(this)
    }
    onopen!: () => void
    onmessage!: (e: { data: string }) => void
    onclose!: (e: { code: number }) => void
    close() {
      this.readyState = 3
    }
    send(data: string) {
      this.sent.push(JSON.parse(data))
    }
    state(version: number) {
      this.onmessage({ data: JSON.stringify({ type: 'state', room: { version } }) })
    }
  }
  const doc = new EventTarget()
  browserGlobal(t, 'window', new EventTarget())
  browserGlobal(t, 'document', doc)
  browserGlobal(t, 'location', new URL(session.invite))
  browserGlobal(t, 'WebSocket', TestSocket)
  const seen: (number | string)[] = []
  const connection = openChannel(session, {
    connected: (room) => seen.push(room.version),
    retry: () => seen.push('retry'),
    error: (message) => assert.fail(message),
    ended: (_, preserve) => seen.push(preserve ? 'outra aba' : 'expirou'),
  })
  t.after(connection.stop)
  const first = sockets[0]
  first.onopen()
  assert.equal(connection.send({ action: 'again' }), false)
  first.state(1)
  doc.dispatchEvent(new Event('visibilitychange'))
  assert.deepEqual(first.sent.at(-1), { action: 'ping' })
  first.onmessage({ data: '{"type":"pong"}' })
  t.mock.timers.tick(6000)
  assert.equal(sockets.length, 1)
  doc.dispatchEvent(new Event('visibilitychange'))
  t.mock.timers.tick(5000)
  t.mock.timers.tick(600)
  assert.equal(sockets.length, 2)
  first.state(2)
  sockets[1].state(3)
  first.onclose({ code: 4003 })
  assert.equal(connection.send({ action: 'again' }), true)
  sockets[1].onclose({ code: 4003 })
  doc.dispatchEvent(new Event('visibilitychange'))
  t.mock.timers.tick(20000)
  assert.equal(sockets.length, 2)
  assert.deepEqual(seen, [1, 'retry', 3, 'outra aba'])
})
