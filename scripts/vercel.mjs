import { build } from 'esbuild'
import { mkdir, cp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

// A Vercel recebe funções Node nos caminhos usados pelo cliente. Não há um segundo domínio,
// um proxy de WebSocket ou um processo com listen() para manter no computador do anfitrião.
const output = '.vercel/output'
const bundled = await build({
  stdin: {
    contents: `
      import {createServer} from 'node:http'
      import {getRequestListener} from '@hono/node-server'
      import start from './dist/server/server.js'
      const server=createServer(getRequestListener(req=>start.fetch(req)))
      start.bindSocket(server)
      export default server
    `,
    resolveDir: process.cwd(),
  },
  platform: 'node',
  target: 'node24',
  format: 'esm',
  bundle: true,
  write: false,
  banner: {
    js: `import {createRequire as makeRequire} from 'node:module';const require=makeRequire(import.meta.url);process.env.MGL_REQUIRE_STORE='1';`,
  },
  external: ['bufferutil', 'utf-8-validate'],
})
await mkdir(output, { recursive: true })
// O diretório estático é gerado integralmente pelo build. Não carregue bundles obsoletos.
await rm(join(output, 'static'), { recursive: true, force: true })
await cp('dist/client', join(output, 'static'), { recursive: true })
for (const endpoint of ['index', 'api/salas', 'mesa']) {
  const dir = join(output, 'functions', endpoint + '.func')
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, 'handler.mjs'), bundled.outputFiles[0].contents)
  await writeFile(
    join(dir, '.vc-config.json'),
    JSON.stringify({
      runtime: 'nodejs24.x',
      handler: 'handler.mjs',
      launcherType: 'Nodejs',
      supportsResponseStreaming: true,
      maxDuration: endpoint === 'mesa' ? 300 : 30,
    }),
  )
}
await writeFile(
  join(output, 'config.json'),
  JSON.stringify({
    version: 3,
    routes: [
      {
        src: '^/assets/(.*)$',
        headers: { 'cache-control': 'public, max-age=31536000, immutable' },
        continue: true,
      },
      { handle: 'filesystem' },
      { src: '^/$', dest: '/index' },
    ],
  }),
)
console.log('Vercel · arquivos estáticos, TanStack Start, /api/salas e /mesa preparados.')
