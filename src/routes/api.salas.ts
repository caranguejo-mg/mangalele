import { createFileRoute } from '@tanstack/react-router'
import { openRoom } from '../backend/salas/http'
export const Route = createFileRoute('/api/salas')({
  server: { handlers: { POST: ({ request }) => openRoom(request) } },
})
