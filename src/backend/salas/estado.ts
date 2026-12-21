import { postgresRooms } from './postgres.ts'
import { Redis } from 'ioredis'
import { RoomGone, Unavailable } from '../erros.ts'
import { randomUUID } from 'node:crypto'
import type { Room } from './salas.ts'

const ttl = 2 * 60 * 60
const ns = 'mangalele:v1:' + (process.env.VERCEL_ENV || 'local') + ':'
const channel = ns + 'mudancas'
const url = process.env.REDIS_URL || process.env.KV_URL
const pgUrl = !url && process.env.MGL_DATABASE_URL_UNPOOLED

// O estado das salas é serializável. O Redis não armazena WebSockets nem temporizadores.
type Bus = {
  id: string
  cache: Map<string, { json: string; until: number }>
  listeners: Set<(code: string, room?: Room) => void>
  postgres?: ReturnType<typeof postgresRooms>
  redis?: Redis
  sub?: Redis
  ready?: Promise<void>
}
const shared = globalThis as typeof globalThis & { mglBus?: Bus }
const bus: Bus = (shared.mglBus ??= { id: randomUUID(), cache: new Map(), listeners: new Set() })

function database() {
  if (pgUrl) return (bus.postgres ??= postgresRooms(pgUrl, ttl))
}

function redis() {
  if (!url) {
    if (
      process.env.VERCEL ||
      process.env.MGL_REQUIRE_STORE === '1' ||
      process.env.MGL_REQUIRE_REDIS === '1'
    )
      throw new Unavailable('Configure o armazenamento das salas na Vercel.')
    return
  }
  if (!/^rediss?:\/\//.test(url))
    throw new Unavailable('Configure REDIS_URL com o endereço de conexão do Redis.')
  if (!bus.redis) {
    bus.redis = new Redis(url, {
      connectTimeout: 4000,
      commandTimeout: 5000,
      maxRetriesPerRequest: 1,
      enableReadyCheck: false,
      autoResendUnfulfilledCommands: false,
    })
    bus.redis.on('error', () => console.error('Redis indisponível. Confira REDIS_URL e a conexão.'))
  }
  return bus.redis
}

async function access<T>(fn: () => Promise<T>) {
  try {
    return await fn()
  } catch (e) {
    if (e instanceof Unavailable) throw e
    throw new Unavailable('O serviço de salas está temporariamente indisponível.')
  }
}

export function onChange(listener: (code: string, room?: Room) => void) {
  bus.listeners.add(listener)
  return () => bus.listeners.delete(listener)
}
function notify(code: string, room?: Room) {
  for (const listener of bus.listeners) listener(code, room)
}

// Só a instância que recebe WebSockets precisa de uma conexão de assinatura.
export async function listen() {
  const pg = database()
  if (pg) {
    bus.ready ??= access(() =>
      pg.listen((message) => {
        if (!message.startsWith(ns)) return
        const [sender, code] = message.slice(ns.length).split('/')
        if (sender !== bus.id && /^[A-Z2-9]{5}$/.test(code)) notify(code)
      }),
    ).catch((e) => {
      bus.ready = undefined
      throw e
    })
    return bus.ready
  }
  const client = redis()
  if (!client) return
  if (!bus.ready) {
    const sub = client.duplicate()
    bus.sub = sub
    sub.on('error', () => console.error('Conexão de eventos Redis interrompida.'))
    sub.on('message', (_, message) => {
      const [sender, code] = message.split('/')
      if (sender !== bus.id && /^[A-Z2-9]{5}$/.test(code)) notify(code)
    })
    bus.ready = access(async () => {
      await sub.subscribe(channel)
    }).catch((e) => {
      sub.disconnect()
      bus.ready = undefined
      bus.sub = undefined
      throw e
    })
  }
  return bus.ready
}

function cached(code: string) {
  const item = bus.cache.get(code)
  if (!item) return null
  if (item.until <= Date.now()) {
    bus.cache.delete(code)
    return null
  }
  return item.json
}
export async function read(code: string): Promise<Room | null> {
  const pg = database()
  const client = pg ? undefined : redis()
  const raw = pg
    ? await access(() => pg.read(ns + code))
    : client
      ? await access(() => client.get(ns + code))
      : cached(code)
  return raw ? (JSON.parse(raw) as Room) : null
}

// Compare e grave atomicamente. Um comando atrasado nunca sobrescreve uma jogada nova.
// O canal leva somente o código e a identificação da instância, sem mãos ou credenciais.
const commitScript = `
 local old=redis.call('GET',KEYS[1])
 if (old or '')~=ARGV[1] then return 0 end
 if ARGV[2]=='' then redis.call('DEL',KEYS[1])
 else redis.call('SET',KEYS[1],ARGV[2],'EX',ARGV[3]) end
 if ARGV[4]~='' then redis.call('PUBLISH',ARGV[4],ARGV[5]) end
 return 1`
async function commit(room: Room, previous: string | null, announce: boolean) {
  const pg = database()
  const client = pg ? undefined : redis()
  const code = room.code
  const json = room.members.some((m) => !m.bot) ? JSON.stringify(room) : ''
  if (pg) {
    const message = announce ? ns + bus.id + '/' + code : ''
    if (!(await access(() => pg.commit(ns + code, previous, json, message)))) return false
  } else if (client) {
    const done = await access(() =>
      client.eval(
        commitScript,
        1,
        ns + code,
        previous ?? '',
        json,
        ttl,
        announce ? channel : '',
        bus.id + '/' + code,
      ),
    )
    if (done !== 1) return false
  } else {
    if (cached(code) !== previous) return false
    if (!previous && bus.cache.size >= 500) {
      for (const key of bus.cache.keys()) cached(key)
      if (bus.cache.size >= 500)
        throw new Unavailable('Servidor ocupado. Tente novamente em instantes.')
    }
    if (json) bus.cache.set(code, { json, until: Date.now() + ttl * 1000 })
    else bus.cache.delete(code)
  }
  if (announce) notify(code, room)
  return true
}
export async function create(room: Room) {
  return commit(room, null, true)
}

// As mutações são puras em relação ao transporte, pois podem rodar novamente em caso de disputa.
export async function update(code: string, mutate: (room: Room) => 'silent' | 'skip' | void) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const r = await read(code)
    if (!r) throw new RoomGone('Sala não encontrada ou expirada. Confira o código.')
    const previous = JSON.stringify(r)
    const outcome = mutate(r)
    if (outcome === 'skip') return r
    const announce = outcome !== 'silent'
    if (announce) r.version++
    if (await commit(r, previous, announce)) return r
  }
  throw new Unavailable('A sala recebeu várias ações. Tente novamente.')
}
