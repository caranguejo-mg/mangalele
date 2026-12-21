import type { Command, Packet, Session, Snapshot } from '../../shared/jogo'

type Events = {
  connected: (room: Snapshot) => void
  retry: () => void
  error: (message: string) => void
  ended: (message: string, otherTab: boolean) => void
}

export function openChannel({ code, token }: Session, events: Events) {
  const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/mesa'
  let current: WebSocket | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let attempts = 0
  let ready = false
  let stopped = false

  function detach() {
    clearTimeout(timer)
    const ws = current
    current = undefined
    ready = false
    ws?.close()
  }

  function stop() {
    if (stopped) return
    stopped = true
    detach()
    document.removeEventListener('visibilitychange', wake)
    window.removeEventListener('online', wake)
    window.removeEventListener('pageshow', wake)
  }

  function retry() {
    detach()
    events.retry()
    timer = setTimeout(connect, Math.min(6000, 600 * 2 ** attempts++))
  }

  function connect() {
    if (stopped) return
    detach()
    const ws = new WebSocket(url)
    current = ws
    timer = setTimeout(retry, 15000)
    ws.onopen = () => {
      if (ws === current) ws.send(JSON.stringify({ code, token }))
    }
    ws.onmessage = (e) => {
      if (ws !== current) return
      const msg = JSON.parse(e.data) as Packet
      if (msg.type === 'error') {
        if (msg.fatal) {
          stop()
          events.ended(msg.message, false)
        } else events.error(msg.message)
        return
      }
      clearTimeout(timer)
      if (msg.type === 'pong') return
      attempts = 0
      ready = true
      events.connected(msg.room)
    }
    ws.onclose = (e) => {
      if (ws !== current) return
      if (e.code === 4003 || e.code === 4001) {
        stop()
        const otherTab = e.code === 4003
        events.ended(
          otherTab ? 'Você abriu a mesa em outra aba.' : 'A sala expirou ou seu lugar foi liberado.',
          otherTab,
        )
      } else retry()
    }
  }

  function wake() {
    if (document.hidden || stopped) return
    if (!current || current.readyState >= WebSocket.CLOSING) {
      connect()
    } else if (ready && current.readyState === WebSocket.OPEN) {
      // Após trocar de rede, uma conexão pode aparentar estar aberta até o próximo envio.
      clearTimeout(timer)
      timer = setTimeout(retry, 5000)
      current.send(JSON.stringify({ action: 'ping' }))
    }
  }

  document.addEventListener('visibilitychange', wake)
  window.addEventListener('online', wake)
  window.addEventListener('pageshow', wake)
  connect()
  return {
    stop,
    send(cmd: Command) {
      if (current?.readyState !== WebSocket.OPEN || !ready) return false
      current.send(JSON.stringify(cmd))
      return true
    },
  }
}
