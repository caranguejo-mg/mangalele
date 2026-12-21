import postgres from 'postgres'

// LISTEN mantém uma sessão própria. Use a URL direta do Neon, sem o pooler de transações.
const channel = 'mangalele_salas'

export function postgresRooms(url: string, ttl: number) {
  const sql = postgres(url, {
    ssl: 'verify-full',
    max: 3,
    idle_timeout: 15,
    connect_timeout: 7,
    fetch_types: false,
    onnotice: () => {},
  })
  let initialized: Promise<void> | undefined

  function ready() {
    if (!initialized) {
      initialized = sql
        .begin(async (tx) => {
          // Serializa o primeiro acesso de funções que acabam de iniciar.
          await tx`SELECT pg_advisory_xact_lock(hashtext('mangalele.salas'))`
          await tx`CREATE SCHEMA IF NOT EXISTS mangalele`
          await tx`CREATE TABLE IF NOT EXISTS mangalele.salas (
          chave text PRIMARY KEY,
          estado text NOT NULL,
          expira timestamptz NOT NULL
        )`
          await tx`CREATE INDEX IF NOT EXISTS salas_expira ON mangalele.salas (expira)`
        })
        .catch((e) => {
          initialized = undefined
          throw e
        })
    }
    return initialized
  }

  return {
    async read(key: string) {
      await ready()
      const [row] = await sql<{ estado: string }[]>`
        SELECT estado FROM mangalele.salas WHERE chave = ${key} AND expira > now()`
      return row?.estado ?? null
    },
    async commit(key: string, previous: string | null, json: string, message: string) {
      await ready()
      // Preserva exatamente a serialização original para a comparação atômica.
      // A notificação só é emitida se esta operação vencer a disputa pela versão.
      if (previous === null) {
        await sql`DELETE FROM mangalele.salas WHERE expira <= now()`
      }
      const expiry = sql`now() + ${ttl}::int * interval '1 second'`
      const change =
        previous === null
          ? sql`INSERT INTO mangalele.salas (chave, estado, expira)
              VALUES (${key}, ${json}, ${expiry}) ON CONFLICT DO NOTHING`
          : json
            ? sql`UPDATE mangalele.salas SET estado = ${json}, expira = ${expiry}
                WHERE chave = ${key} AND estado = ${previous} AND expira > now()`
            : sql`DELETE FROM mangalele.salas WHERE chave = ${key} AND estado = ${previous}`
      const rows = await sql`
        WITH alterada AS (${change} RETURNING chave)
        SELECT ${message ? sql`pg_notify(${channel}, ${message})` : sql`1`} FROM alterada`
      return rows.length === 1
    },
    async listen(receive: (payload: string) => void) {
      await sql.listen(channel, receive)
    },
  }
}
