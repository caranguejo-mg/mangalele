# Mangalelê

Jogo de combate para dois a quatro participantes. A mesa usa um baralho compartilhado de 72 cartas, com 12 frutas, três sucos, três doces e três geleias diferentes. Não há contas, compras de itens ou progressão entre partidas.

[Jogar Mangalelê](https://mangalele.vercel.app)

## Jogar pela internet

1. Os dois jogadores abrem o mesmo endereço público do jogo, mesmo em redes diferentes.
2. Uma pessoa escolhe **Criar sala**, define o modo e usa **Copiar código**. Envie os cinco caracteres pelo aplicativo de sua preferência.
3. A outra pessoa toca em **Entrar com código**, informa o apelido e cola o código. Também dá para usar o link ou o QR Code da sala.
4. Com todos conectados, o anfitrião inicia a partida. O computador do anfitrião não precisa servir o site.

## Publicar na Vercel

O arquivo `vercel.json` instala as versões do `package-lock.json` com `npm ci`, ativa o Fluid Compute e seleciona São Paulo (`gru1`). O script de build prepara as funções para Node.js 24. Somente os arquivos com hash em `/assets/` recebem cache imutável. Os SVGs em `/cartas/` podem mudar sem trocar de nome.

1. Importe o projeto a partir da pasta que contém `package.json` e `vercel.json`. O arquivo configura o build personalizado `npm run build:vercel`. Deixe a substituição do diretório de saída desativada. Se a interface pedir um preset, use **Other**. O script empacota o TanStack Start para a [Build Output API](https://vercel.com/docs/build-output-api) e gera os arquivos estáticos e as funções Node em `.vercel/output`.
2. Em **Storage**, conecte um banco exclusivo ao ambiente **Production**. Este projeto usa [Neon](https://vercel.com/marketplace/neon) na região de São Paulo, com o prefixo `MGL`. A variável `MGL_DATABASE_URL_UNPOOLED` deve conter a URL direta com TLS para permitir [notificações entre instâncias](https://neon.com/docs/connect/connection-pooling). No primeiro acesso, o servidor cria a tabela `mangalele.salas`.
3. Como alternativa, conecte [Upstash for Redis](https://vercel.com/marketplace/upstash) e configure `REDIS_URL` ou `KV_URL` com a URL TCP do Redis. Se ambas as tecnologias estiverem configuradas, o Redis tem prioridade. Trocar de banco não transfere partidas em andamento. Mantenha os segredos no servidor, sem prefixo `VITE_`.
4. Mantenha o [Fluid Compute](https://vercel.com/docs/functions/websockets) ativado e refaça o deploy depois de conectar o armazenamento. A página inicial pode abrir sem o banco, mas as salas exigem uma conexão configurada.
5. Use o domínio de produção para jogar. Para testar de ponta a ponta em um ambiente de teste próprio, defina `BASE_URL=https://seu-dominio` e rode `npm run test:online`. O teste cria salas temporárias. A aplicação usa `POST /api/salas` e `wss://seu-dominio/mesa`.

O estado, a ordem das cartas, os apelidos e as credenciais dos lugares ficam no banco configurado. Cada instância entrega aos seus clientes apenas a visão do respectivo assento. As alterações usam comparação e gravação atômicas. O canal de eventos envia um aviso para que as outras instâncias recarreguem a sala. O navegador se reconecta quando a Vercel encerra uma conexão por limite de duração.

## Executar na rede local

Com Node.js 22.12 ou superior e npm, abra um terminal na pasta do projeto. Na primeira instalação, execute

```sh
npm ci
npm run build
npm start
```

Nas vezes seguintes, basta executar `npm start`. Após alterar o código, refaça o build. Para desenvolver com recarga automática, use `npm run dev` e o endereço exibido pelo Vite.

1. No computador, abra [Mangalelê](http://localhost:3210), selecione **Criar sala**, informe um apelido e escolha o modo.
2. Na sala, escolha **QR Code**. No celular, conectado à mesma rede, escaneie o código e entre com outro apelido. O convite também pode ser compartilhado como link. Nos testes locais sem banco externo, abra o endereço da mesma máquina em todos os aparelhos.
3. Quando os lugares estiverem preenchidos, o anfitrião escolhe **Começar partida**. Em duplas, pode escolher o parceiro na sala. Para testar sozinho, escolha **Treinar com bots** na tela inicial.
4. Toque em uma carta para ampliar. Um contorno verde indica uma jogada disponível. Deslize a mão para ver outras cartas. O livro explica as regras, o pergaminho mostra o histórico e a cesta abre o placar.
5. A compra e as etapas sem opções são automáticas. Cada fruta guarda seus pontos atuais de ataque e defesa. As geleias ficam ocultas e são reveladas no primeiro ataque contra seu dono.

Ao usar o modo local, o computador precisa permanecer ligado, com o processo em execução. Se o QR Code apontar para uma interface de rede incorreta, abra o jogo no computador pelo endereço IPv4 do Wi-Fi com a porta 3210 e gere o convite a partir dele. Redes de convidados podem impedir o acesso entre aparelhos. O navegador pode exigir o primeiro toque para ativar o som.

## Partidas e duração

| Modo | Cesta | Turnos P10 / mediana / P90 | Estimativa na mediana |
| --- | ---: | :---: | ---: |
| Duelo | 6 | 16 / 22 / 29 | 17,5 min |
| Três pessoas | 5 | 19 / 23 / 30 | 18,25 min |
| Quatro pessoas | 4 | 17 / 21 / 27 | 16,75 min |
| Duplas | 7 por time | 18 / 21 / 25 | 16,75 min |

Resultados de 500 partidas automáticas por modo no motor TypeScript, com sementes fixas. A projeção usa um minuto de preparação e 45 segundos por turno individual. Os tempos são estimativas. Partidas humanas dependem da leitura e do ritmo de cada jogador, e os bots jogam mais rápido. Não há relógio obrigatório.

## Organização

- `src/routes` faz a ligação das rotas com o TanStack Start. A entrada HTTP de produção e o WebSocket usam a mesma porta.
- `src/backend/salas` cria as salas, emite credenciais individuais, valida os comandos, acompanha a conexão e distribui as visões de cada assento.
- `src/backend/partida` contém embaralhamento, turnos, efeitos, desgaste, vitória e decisões dos bots. A projeção de cada jogador contém sua mão, sua geleia, campos públicos e a quantidade de cartas dos rivais. O servidor não envia a ordem do monte.
- `src/frontend` agrupa a interface por sala, mesa, cartas, som e componentes locais do shadcn/ui adaptados ao tema. Em `sala`, o módulo `canal.ts` controla o WebSocket, `sessao.ts` recupera o lugar do jogador e `conexao.ts` integra os dois ao React. Os efeitos usam Web Audio.
- `src/shared` contém o catálogo, os tipos das mensagens e o cálculo de combate. O servidor aplica o resultado. A interface usa o mesmo cálculo para mostrar o desgaste antes de confirmar um ataque sem geleia escondida. A tabela de atributos e regras é verificada contra `simulacao/cartas.csv`.
- `public/cartas` contém a arte SVG dos 21 personagens. A moldura, o texto e os atributos são renderizados separadamente.
- `artes`, `simulacao` e `resultados` preservam os protótipos e a avaliação original.

## Avaliação e verificações

O [relatório da auditoria](AUDITORIA.md) reúne os problemas encontrados, as correções e o alcance dos testes. Após atualizar o servidor, recarregue abas que já estavam abertas para que os comandos de sala enviem a versão atual da mesa.

```sh
npm run check
npm run test:online
```

O primeiro comando compila, verifica o TypeScript e testa o motor, as salas e a conexão, incluindo 672 combinações de combate e 2.000 partidas. Para o segundo comando, deixe uma instância de teste rodando em outro terminal. O teste cria salas próprias e conecta de dois a quatro clientes por WebSocket. Verifica reconexão, privacidade da mão, placar, comandos duplicados, ordem dos turnos, revanche com queda de conexão e saída. Use `BASE_URL` para apontar para outro endereço e `PEER_URL` para distribuir os clientes entre dois servidores que compartilhem o mesmo banco.

Para testar a recuperação das funções, execute `npm run build:vercel`, defina `MGL_DATABASE_URL_UNPOOLED` ou `REDIS_URL` para um banco de teste e execute `npm run test:vercel`. O teste usa processos independentes, disputa a última vaga e interrompe a instância que criou a sala. A reconexão precisa preservar a mão, o turno e o placar e permitir a jogada seguinte.

A avaliação no Chromium incluiu um duelo completo em janelas independentes de desktop e celular simulado, recarga durante a partida, convite por endereço da rede local, revanche e controles de áudio. O modo de duplas passou por 12 tamanhos de tela de 320 × 568 a 1920 × 1080, incluindo celular deitado. Ainda falta validar a experiência em aparelhos físicos e medir a duração com pessoas.

## Limites operacionais

Uma queda de conexão permite retomar pelo mesmo navegador. Depois de um minuto desconectado na partida, outro jogador pode colocar um bot no assento. Sair pelo botão entrega o assento ao bot imediatamente se alguém ficar na partida. As salas inativas expiram em cerca de duas horas. Na Vercel, o banco mantém o jogo entre instâncias. Em desenvolvimento sem banco configurado, as salas ficam em memória e se perdem ao reiniciar o processo. A porta e a interface do servidor local são configuráveis por `PORT` e `HOST`.

Referências de integração disponíveis nos guias de [TanStack Redact com Start](https://tanstack.com/redact/latest/docs/start), [rotas do servidor](https://tanstack.com/start/latest/docs/framework/react/guide/server-routes) e [shadcn/ui](https://ui.shadcn.com/docs/installation/tanstack-start).


Prévia da [tela inicial](output/previas/inicio.png), do [duelo no computador](output/previas/duelo-desktop.png), do [duelo no celular](output/previas/duelo-celular.png), do [combate](output/previas/combate.png) e das duplas no celular [em pé](output/previas/duplas.png) ou [deitado](output/previas/duplas-horizontal.png).
