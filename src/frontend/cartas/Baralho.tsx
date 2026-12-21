import { useState } from 'react'
import { catalog, deckSize } from '../../shared/cartas'
import { Carta } from './Carta'
import { Mini } from './Mini'
import { Modal } from '../ui/dialog'
import { Button } from '../ui/button'
import { ArrowLeft } from 'lucide-react'

export function Baralho({ close }: { close: () => void }) {
  const [kind, choose] = useState<number | null>(null)
  return (
    <Modal title="Baralho" wide={kind === null} bare={kind !== null} close={close}>
      {kind === null ? (
        <>
          <p>
            {deckSize} cartas compartilhadas · {catalog.length} personagens
          </p>
          <div className="collection">
            {catalog.map((c, k) => (
              <div key={k}>
                <Mini card={{ kind: k, id: k }} onClick={() => choose(k)} />
                <small>{c.copies} cópias</small>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="stack center">
          <Carta card={{ kind, id: kind }} />
          <Button variant="secondary" onClick={() => choose(null)}>
            <ArrowLeft />
            Ver baralho
          </Button>
        </div>
      )}
    </Modal>
  )
}
export function Regras({ close }: { close: () => void }) {
  return (
    <Modal title="Como jogar" close={close}>
      <div className="rules">
        <h3>Complete sua cesta</h3>
        <p>
          Cada captura vale 1 ponto, até na defesa. Faça 6 no duelo, 5 com três jogadores, 4 com
          quatro ou 7 por dupla. Só a cesta é compartilhada entre parceiros.
        </p>
        <h3>Na sua vez</h3>
        <p>
          Todos recebem 5 cartas. A compra de mais uma é automática. Toque nas cartas com borda verde
          para jogar. Você pode pular qualquer etapa.
        </p>
        <ol>
          <li>
            <strong>Coloque uma fruta.</strong> Com 3 no campo, troque uma sem pontuar. Se terminar a
            etapa sem frutas, o jogo revela até achar uma no monte e descarta o resto.
          </li>
          <li>
            <strong>Use um apoio.</strong> Doces fortalecem suas frutas. Sucos enfraquecem rivais ou
            compram cartas. Uma geleia fica de cabeça para baixo e dispara no próximo ataque contra
            você.
          </li>
          <li>
            <strong>Ataque uma fruta rival.</strong> Escolha alguém com ataque acima de zero.
            Selecione o alvo e confirme. A vez passa automaticamente.
          </li>
        </ol>
        <h3>O combate desgasta</h3>
        <p>
          Ataque 4 contra defesa 3 captura a fruta rival e fica com 1 de ataque. Ataque 3 contra
          defesa 5 perde a fruta e deixa 2 de defesa. Em empate, os dois atributos usados zeram e
          ninguém captura. Os pontos ficam entre 0 e 6.
        </p>
        <h3>Quando atacar</h3>
        <p>
          No duelo e em duplas, a primeira rodada só permite colocar frutas. Nas demais, a fruta já
          pode atacar ao entrar. Em todos contra todos, apoios valem desde o início e cada fruta
          espera até seu próximo turno para atacar.
        </p>
        <h3>Fim do monte</h3>
        <p>
          Terminem a rodada. Se ninguém chegar à meta, vence a maior cesta. Em empate, a vitória é
          compartilhada.
        </p>
      </div>
    </Modal>
  )
}
