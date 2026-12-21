import { createServer } from 'node:http'
import { getRequestListener } from '@hono/node-server'
import sirv from 'sirv'
import start from './dist/server/server.js'

const assets = sirv('dist/client', { etag: true })
const handle = getRequestListener((request) => start.fetch(request))
const server = createServer((req, res) => assets(req, res, () => handle(req, res)))
start.bindSocket(server)
const port = Number(process.env.PORT || 3210)
server.listen(port, process.env.HOST || '0.0.0.0', () =>
  console.log('Mangalelê · http://localhost:' + port),
)
