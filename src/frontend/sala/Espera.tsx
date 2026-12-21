import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Bot, Check, Copy, Crown, Play, QrCode, Users, X } from 'lucide-react'
import { modes, team, type Snapshot } from '../../shared/jogo'
import { Button } from '../ui/button'
import { Modal } from '../ui/dialog'
import { art } from '../cartas/Carta'
import type { Connection } from './conexao'

export function Espera({ room, conn }: { room: Snapshot; conn: Connection }) {
  const { mode, members, seat, owner, code } = room
  const info = modes[mode],
    host = owner === seat,
    ready = members.length === info.size && members.every((p) => p.online)
  const invite =
    location.protocol === 'https:'
      ? new URL('/?sala=' + code, location.origin).href
      : conn.session!.invite
  const [qr, setQr] = useState(false),
    [manual, setManual] = useState(false),
    [copied, setCopied] = useState(false)
  useEffect(() => {
    if (copied) {
      const t = setTimeout(() => setCopied(false), 2300)
      return () => clearTimeout(t)
    }
  }, [copied])
  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
    } catch {
      setManual(true)
    }
  }
  return (
    <main className="lobby panel">
      <div className="eyebrow">
        {info.name} · {info.short}
      </div>
      <h1 className="headline">
        Sala <span className="room-code">{code}</span>
      </h1>
      <p className="invite-tip">
        {host ? (
          <>
            Envie o código ao seu amigo. No site do jogo, ele escolhe{' '}
            <strong>Entrar com código</strong>.
          </>
        ) : (
          <>Você entrou na sala. Aguarde o início da partida.</>
        )}
      </p>
      {manual && (
        <input
          className="field code"
          readOnly
          aria-label="Código para copiar"
          value={code}
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
      <div className="flex-row">
        <Button variant="mint" onClick={copy}>
          {copied ? <Check /> : <Copy />}
          {copied ? 'Copiado!' : 'Copiar código'}
        </Button>
        <Button variant="secondary" onClick={() => setQr(true)}>
          <QrCode />
          QR Code
        </Button>
      </div>
      <div className="seats">
        {Array.from({ length: info.size }, (_, i) => {
          const m = members[i],
            pair = team(mode, i)
          return (
            <div className={'seat team' + pair} key={i}>
              {m ? (
                <>
                  <img src={art([6, 18, 12, 15][i])} alt="" />
                  <span>
                    {m.name}
                    {i === seat ? ' (você)' : ''}
                    <small>
                      {mode === 'pairs' ? 'Time ' + (pair + 1) + ' · ' : ''}
                      {m.bot ? 'Bot' : m.online ? 'Conectado' : 'Conectando…'}
                    </small>
                  </span>
                  {i === owner && <Crown size={20} fill="#ffda48" stroke="currentColor" />}
                  {mode === 'pairs' &&
                    host &&
                    pair !== team(mode, seat) &&
                    members[(seat + 2) % 4] && (
                      <button
                        className="swap"
                        onClick={() => conn.send({ action: 'swap', version: room.version, seat: i })}
                      >
                        Minha dupla
                      </button>
                    )}
                  {host && i !== seat && (
                    <button
                      aria-label={'Retirar ' + m.name}
                      className="icon"
                      onClick={() => conn.send({ action: 'remove', version: room.version, seat: i })}
                    >
                      <X />
                    </button>
                  )}
                </>
              ) : (
                <>
                  <Users />
                  <span>Lugar livre</span>
                  {host && members.length === i && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => conn.send({ action: 'bot', version: room.version })}
                    >
                      <Bot />
                      Adicionar bot
                    </Button>
                  )}
                </>
              )}
            </div>
          )
        })}
      </div>
      {host ? (
        <Button
          className="w-full"
          disabled={!ready}
          onClick={() => conn.send({ action: 'ready', version: room.version })}
        >
          <Play fill="currentColor" />
          {ready ? 'Começar partida' : 'Aguardando jogadores'}
        </Button>
      ) : (
        <p className="center">Aguardando o anfitrião iniciar a partida…</p>
      )}
      {qr && (
        <Modal title="Convite da sala" close={() => setQr(false)}>
          <div className="stack center">
            <QRCodeSVG value={invite} size={218} marginSize={3} className="mx-auto rounded-xl" />
            <p>Escaneie com o celular ou envie este link para entrar na sala.</p>
            <input
              className="field"
              readOnly
              aria-label="Link do convite"
              onFocus={(e) => e.currentTarget.select()}
              value={invite}
            />
          </div>
        </Modal>
      )}
    </main>
  )
}
