import { defineConfig } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { redact } from '@tanstack/redact/vite'
import tailwind from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import { bindSocket } from './src/backend/salas/socket.ts'

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  ssr: { noExternal: true, external: ['ws', 'ioredis', 'postgres'] },
  plugins: [
    tailwind(),
    tanstackStart(),
    react(),
    redact(),
    {
      name: 'sala-websocket',
      configureServer(server) {
        if (server.httpServer) bindSocket(server.httpServer)
      },
    },
  ],
})
