import { useState, useEffect } from 'react'
import { BookOpen, Layers, LogOut, ScrollText, Volume2, VolumeX, WifiOff, X } from 'lucide-react'
import { load } from './armazenamento'
import { Button } from './ui/button'
import { Modal } from './ui/dialog'
import { Inicio } from './sala/Inicio'
import { Espera } from './sala/Espera'
import { useConnection } from './sala/conexao'
import { mute, sound, unlock } from './som/efeitos'
import { Mesa } from './mesa/Mesa'
import { Baralho, Regras } from './cartas/Baralho'

export function Game() {
  const conn = useConnection(),
    { room, send, status } = conn
  const [muted, setMuted] = useState(false)
  const [panel, open] = useState<'cards' | 'help' | 'exit' | 'log' | null>(null)
  function close() {
    open(null)
  }
  function exit() {
    close()
    send({ action: 'exit' })
  }
  useEffect(() => {
    if (load('mgl.som') === 'off') {
      setMuted(true)
      mute(true)
    }
    const touch = (e: Event) => {
      unlock()
      if ((e.target as HTMLElement)?.closest('button')) sound('tap')
    }
    document.addEventListener('pointerdown', touch)
    document.addEventListener('keydown', unlock)
    document.addEventListener('click', unlock)
    return () => {
      document.removeEventListener('pointerdown', touch)
      document.removeEventListener('keydown', unlock)
      document.removeEventListener('click', unlock)
    }
  }, [])
  useEffect(() => {
    if (conn.error) {
      const t = setTimeout(() => conn.setError(''), 5000)
      return () => clearTimeout(t)
    }
  }, [conn.error])
  useEffect(() => {
    close()
  }, [room?.match, room?.code])
  return (
    <div className={'game ' + (room?.board ? 'playing' : room ? 'waiting-room' : 'home')}>
      <div className="scene" aria-hidden="true">
        <div className="clouds" />
        <div className="orchard" />
      </div>
      <header className="tools">
        {room ? (
          <>
            <Button
              variant="secondary"
              size="icon"
              aria-label="Sair da sala"
              onClick={() => open('exit')}
            >
              <LogOut />
            </Button>
            <strong>{room.code}</strong>
          </>
        ) : (
          <Button variant="secondary" size="sm" onClick={() => open('cards')}>
            <Layers />
            Baralho
          </Button>
        )}
        <div className="spacer" />
        {room?.board && (
          <Button size="icon" aria-label="Histórico" variant="secondary" onClick={() => open('log')}>
            <ScrollText />
          </Button>
        )}
        <Button
          variant="secondary"
          size={room ? 'icon' : 'sm'}
          aria-label="Como jogar"
          onClick={() => open('help')}
        >
          <BookOpen />
          {!room && 'Como jogar'}
        </Button>
        <Button
          size="icon"
          aria-label={muted ? 'Ativar som' : 'Desativar som'}
          variant="secondary"
          onClick={() => {
            mute(!muted)
            setMuted(!muted)
          }}
        >
          {muted ? <VolumeX /> : <Volume2 />}
        </Button>
      </header>
      {!room && !conn.session ? (
        <Inicio conn={conn} />
      ) : room?.board ? (
        <Mesa key={room.match} room={room} b={room.board} send={send} exit={exit} />
      ) : room ? (
        <Espera room={room} conn={conn} />
      ) : null}
      {panel === 'exit' && (
        <Modal close={close} title="Sair da sala?">
          <div className="stack">
            <p>
              {room?.board && !room.board.winners
                ? 'Um bot assume seu lugar se ainda houver outras pessoas jogando.'
                : 'Você voltará para o início.'}
            </p>
            <Button variant="destructive" onClick={exit}>
              Sair da sala
            </Button>
            <Button variant="secondary" onClick={close}>
              Continuar
            </Button>
          </div>
        </Modal>
      )}
      {panel === 'cards' && <Baralho close={close} />}
      {panel === 'help' && <Regras close={close} />}
      {panel === 'log' && room?.board && (
        <Modal close={close} title="Histórico">
          <ol className="history">
            {room.board.history.length ? (
              [...room.board.history].reverse().map((v, i) => <li key={i}>{v.text}</li>)
            ) : (
              <li>O baralho foi distribuído.</li>
            )}
          </ol>
        </Modal>
      )}
      {conn.error && (
        <button role="alert" className="notice" onClick={() => conn.setError('')}>
          {conn.error}
          <X />
        </button>
      )}
      {status === 'retry' && (
        <div className="notice">
          <WifiOff />
          Conectando à sala…<button onClick={exit}>Sair</button>
        </div>
      )}
    </div>
  )
}
