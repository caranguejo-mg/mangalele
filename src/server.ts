import {
  createStartHandler,
  defaultStreamHandler,
  createServerEntry,
} from '@tanstack/react-start/server'
import { bindSocket } from './backend/salas/socket'
const handler = createServerEntry({ fetch: createStartHandler(defaultStreamHandler) })
export default { ...handler, bindSocket }
