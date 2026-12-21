# Simulação de Mangalelê

A bateria oficial executa 26.986.000 partidas simuladas em 2.786 cenários. Isso inclui testes de regras, seleção de baralhos, controles deliberadamente ruins e partidas com as mesmas sementes para comparar mudanças. A amostra de validação tem 1.100.000 partidas e usa sementes separadas. Não some as taxas dos diferentes experimentos.

## Reprodução

Na raiz do projeto, execute `bash simulacao/reproduzir.sh` com Python 3, Bash e g++ com OpenMP e C++17. O script testa o combate, processa os cenários e atualiza os CSV de resultados. A variável OMP_NUM_THREADS controla o paralelismo. Para reproduzir apenas um subconjunto, compile o motor e envie a matriz que deseja testar.

```sh
g++ -std=c++17 -O3 -fopenmp simulacao/mangalele.cpp -o /tmp/mangalele
/tmp/mangalele test
python3 simulacao/experimentos.py validacao | /tmp/mangalele > /tmp/validacao.csv
```

O catálogo acompanha a ordem dos índices do motor. Os atributos e efeitos são simulados em C++ e descritos em cartas.csv. Ao mudar uma carta, mantenha os dois arquivos sincronizados. O script opcional imprimir.py usa os dados de resultados/baralho.csv, ReportLab e as fontes Ubuntu e Open Sans do Linux para imprimir o protótipo.

## Escolhas e medidas

* A grade compara 230 distribuições de categorias, de 48 a 96 cartas. As etapas seguintes comparam início, substituição, efeitos, variedade, quantidade de cópias por grupo e metas. A escolha prioriza o duelo, a proximidade entre as duas posições, o tempo em três ritmos e regras fáceis de lembrar. Várias combinações ficaram próximas. O teste não prova um ótimo global.
* A configuração final usa 36 frutas, 12 sucos, 12 doces e 12 geleias. São duas cópias de cada uma das oito frutas iniciais do catálogo e cinco de cada uma das quatro restantes. Há quatro cópias de cada apoio. O peso dado às frutas de recuperação de placar e de campo vazio ajudou a reduzir a vantagem do primeiro jogador sem pular a compra de ninguém.
* Os testes de abertura e dosagem reutilizam as mesmas sementes entre variantes. Somente os resultados marcados como validacao compõem validacao.csv. O grupo estresse inclui jogadores que se recusam a jogar. Se todos passarem sempre, não haverá combate e a partida termina empatada ao fim do monte.
* Vitória significa um ponto para o ganhador e divisão igual em empates. Os resultados de duplas são por time. P10, mediana e P90 usam o histograma conjunto das partidas, contando turnos individuais. O relógio é uma projeção de 60 segundos de preparação mais 30, 45 ou 60 segundos por turno. Um turno com muitas decisões pode durar mais. Leitura, blefes, tempo de marcação, diversão e aprendizagem requerem testes de mesa.
* Os 500 mil duelos de validação indicam uma margem de amostragem aproximada de 0,14 ponto percentual para cada lado no nível de 95%, sob sorteios independentes. Esse cálculo não cobre o viés das políticas de decisão. A associação entre uma carta na mão inicial e vitória é descritiva. A presença de duas cópias na mão conta duas vezes na coluna de vitória por cópia.
* O guia de mesa e as regras de montagem constam na última página do PDF. O protótipo é de mesa. Nenhum adversário consulta o valor de uma geleia escondida, o conteúdo da mão do rival ou a ordem futura do monte para decidir a jogada. As políticas não aprendem entre partidas e não coordenam estratégias em dupla.

## Arquivos de resultados

* baterias.csv contém o total por experimento. medidas.csv.gz tem dados por cenário, taxas em frações, médias por partida, contagens por carta e histogramas de turnos. Os demais CSV usam ponto e vírgula e taxas em percentual.
* validacao.csv contém os resultados dos quatro modos. duracoes.csv permite projetar outros ritmos. baralho.csv inclui quantidades, efeitos e estatísticas dos duelos. Os tipos de carta diferentes podem compartilhar um efeito.
* confrontos.csv compara sete perfis com os dois controles. O torneio troca os assentos e reutiliza o embaralhamento nos dois sentidos. Na diagonal, a pontuação média é 50%. O perfil 0 prioriza capturas visíveis, mas faz escolhas aleatórias entre opções parecidas. O 1 prioriza ataque, o 2 defesa, o 3 equilíbrio, o 4 geleias, o 6 compras e o 7 o adversário mais próximo de vencer. O 5 passa. O 8 ignora o aviso da geleia rival. O 9 nunca prepara geleia própria.
* estrategias.csv compara 32 variações do perfil 6. Cada variação enfrenta os perfis 0, 1, 2, 3, 4 e 7 nas duas posições. A confirmação repete cinco planos com novas sementes, 40 mil partidas por ordem e por adversário. Na coluna plano, somam-se os códigos 1 para reduzir a preferência por frutas de compra, 2 para priorizar geleias e 4 para retirar a prioridade especial do Suco de Uva. Acrescentar 0, 8, 16 ou 24 representa 34%, 0%, 75% ou 100% de chance de evitar um ataque com margem de até um ponto diante de uma geleia, depois de avaliar outros critérios. A variante 9 obteve 60,97% na confirmação. O adversário ainda consegue vencer e o resultado não garante a mesma taxa entre pessoas.

## Parâmetros do motor

O modo 22 significa duplas alternadas. A ordem das frutas segue cartas.csv. A coluna mix codifica as cópias por grupo de quatro frutas, da direita para a esquerda. O valor 522 equivale a 2, 2 e 5 cópias por grupo. Em zero, as cópias são distribuídas em ordem circular. A coluna tiposA vale para cada categoria de apoio.

A entrada 0 permite ataque imediato. Em 1, toda fruta espera o próximo turno de quem a colocou. As demais opções vetam ataques na primeira rodada. A 2 não tem outra restrição. A 3 pula a primeira compra do primeiro jogador. A 4 tira seu primeiro apoio. A 5 retira os apoios de toda a primeira rodada. As variantes 6 a 8 transferem a primeira compra para depois da preparação, com as permissões de apoio de 2, 4 e 5. A 9 pula as duas primeiras compras. A 10 combina 1 e 5. As regras selecionadas usam 5 para duelo e duplas, 1 para todos contra todos.

A garantia 0 permite manter o campo vazio. A 1 exige reposição pelo monte ao fim da colocação quando o campo fica vazio. A 2 soma a troca com campo cheio e a 3 restringe essa troca a ataque zero. Escolhemos 2. O fim 0 encerra a partida assim que se completa a cesta, inclusive ao defender. O fim 1 aguarda o fim da rodada. Em ambos, se o monte acabar antes, a rodada termina com as cartas disponíveis. Os oponentes simulados fazem a troca se a carta nova tiver melhor avaliação ou se a antiga estiver com ataque zerado.
