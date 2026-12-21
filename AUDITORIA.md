# Auditoria do Mangalelê

A revisão cobriu o motor TypeScript, os bots, as salas, a API HTTP, o WebSocket, a interface React e o empacotamento para a Vercel. As regras de captura, o baralho de 72 cartas, as metas de vitória e as animações dos 21 personagens foram mantidos.

## Problemas corrigidos

| Impacto | O que acontecia | O que mudou |
| --- | --- | --- |
| Alto | Uma remoção atrasada podia atingir quem acabara de ocupar o lugar. Uma troca de dupla repetida podia desfazer a escolha. | O servidor verifica a versão da sala antes de remover, trocar, adicionar bot ou começar. Quem recebe um aviso de mudança pode conferir os lugares e repetir a ação. |
| Alto | Se alguém aceitasse a revanche e caísse antes dos outros votos, a sala podia ficar parada até mesmo após o retorno. Em outra sequência, a saída de um terceiro participante iniciava a revanche com alguém ausente. | Voto, saída e reconexão aplicam a mesma condição. A próxima partida começa quando todos os participantes restantes estão conectados e aceitaram. |
| Alto | A tela de resultado cobria a opção de substituir quem se desconectou. Com mais de uma queda, apenas um nome era exibido. | A mesa e o resultado mostram todos os ausentes. Cada lugar tem uma contagem de 60 segundos baseada no relógio do servidor. A substituição continua sendo uma escolha do jogador. |
| Médio | Ao voltar ao jogo no celular, uma conexão interrompida podia aparentar estar ativa. Uma aba antiga também podia interferir na nova sessão. | O cliente verifica a conexão ao retornar. Se não houver resposta em 5 segundos, inicia a reconexão. Mensagens e fechamentos de conexões antigas são ignorados. |
| Médio | Dados de sessão incompletos ou armazenamento bloqueado podiam impedir a entrada. Uma resposta tardia podia abrir a sala depois que o formulário já tinha sido fechado. | O cliente valida os dados salvos, aceita jogar em memória e descarta respostas de tentativas canceladas. Sem armazenamento, a retomada após recarregar pode ficar indisponível. |
| Médio | Bots consideravam a defesa do parceiro ao escolher um doce e podiam contar com uma fruta impedida de atacar naquele turno. | A decisão passa a considerar o time, o turno de entrada e o limite de seis pontos. O bot continua sem acesso à mão ou à geleia dos rivais. |
| Médio | A API dependia do cabeçalho de tamanho do pedido e rejeitava JSON com indicação de codificação. Erros de entrada podiam ficar atrás da janela de formulário. | A API conta até 1.024 bytes durante a leitura, aceita JSON com UTF-8 e separa erros para o jogador de falhas internas. O formulário mostra a mensagem junto aos campos. |
| Baixo | Builds sucessivos para a Vercel acumulavam arquivos estáticos antigos. | Cada empacotamento recria a pasta estática gerada. O conteúdo final foi comparado com o build do cliente. |

## Organização do código

- O [catálogo](src/shared/cartas.ts) identifica os efeitos por nome. O motor e os bots deixaram de depender de intervalos fixos de índices para decidir o que cada carta faz.
- A [resolução de combate](src/shared/combate.ts) centraliza desgaste, empate, espinhos e geleias. O servidor aplica a mudança. A confirmação mostra os pontos restantes quando o resultado é previsível e avisa quando há uma geleia escondida.
- A [mesa](src/frontend/mesa/Mesa.tsx) delega o campo, a confirmação da jogada e os jogadores ausentes a componentes próprios. A carta ampliada consulta os atributos da mesa atual.
- O [canal WebSocket](src/frontend/sala/canal.ts), a [sessão salva](src/frontend/sala/sessao.ts) e a [integração com React](src/frontend/sala/conexao.ts) têm responsabilidades separadas. O TypeScript também verifica declarações sem uso e quedas acidentais entre casos de um `switch`.

## Evidência da revisão

Antes das correções, falharam testes de remoção atrasada, troca repetida, revanche com alguém ausente, tamanho de pedido sem cabeçalho, JSON inválido com codificação e duas decisões dos bots. Esses casos agora fazem parte da suíte de regressão.

| Verificação | Resultado local |
| --- | --- |
| Compilação, TypeScript e formatação | Aprovados |
| [Motor](tests/motor.test.ts), [salas](tests/salas.test.ts) e [conexão](tests/conexao.test.ts) | 28 testes aprovados, incluindo 672 combinações de combate e 2.000 partidas simuladas |
| [Multiplayer](scripts/verificar-salas.ts) | Quatro modos concluídos em dois processos com Redis compartilhado. Incluiu mãos privadas, turno indevido, comando repetido, retorno após voto na revanche e saída seguida de fechamento imediato da conexão. |
| [Funções empacotadas](scripts/verificar-vercel.mjs) | Redis ausente, disputa da última vaga e recuperação em outra instância após interrupção do processo testados localmente |
| Navegador | Duelo, bônus de entrada, recarga, confirmação, ataque, saída e aviso de sala encerrada. Mesa conferida em 360 × 720, 640 × 360 e 1366 × 768. O ataque de 5 contra defesa 4 deixou 1 de ataque, como previsto. |

A mediana do duelo permaneceu em 22 turnos. Com três participantes, passou de 24 para 23. Com quatro e em duplas, permaneceu em 21. As [estimativas de duração](README.md#partidas-e-duração) usam 45 segundos por turno e um minuto de preparação. A duração real depende dos jogadores.

## Limites e publicação

Os testes usaram salas locais descartáveis. Não houve publicação, teste em domínio público, ensaio de carga nem partida em celular físico usando uma rede diferente. As verificações de tela usaram dimensões simuladas no navegador. Depois de publicar, recarregue as abas antigas para atualizar o formato dos comandos da sala. A validação final em produção deve incluir a troca entre Wi-Fi e dados móveis durante uma partida.
