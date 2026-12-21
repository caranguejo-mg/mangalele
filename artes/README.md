# Mangalelê • Estudos de personagem

Abra `index.html` diretamente no navegador. Ele reúne as quatro ilustrações, as folhas de estilo e os controles em uma página local. O arquivo `previa.webp` é uma captura da animação para apresentação.

## Arquivos do jogo

Os arquivos em `svg/` são ilustrações vetoriais com fundo transparente e área de desenho de 520 × 520. A moldura, os atributos e as descrições ficam fora dos desenhos. Cada imagem tem grupos separados para a expressão, luvas, braços, pés, corpo e acessórios.

As animações ficam em `movimentos.css`. Insira o SVG em linha no componente e acrescente a classe `mgl` à raiz. Por padrão o personagem respira, pisca e movimenta as luvas. Atribua `data-movimento="entrar"` ou `data-movimento="golpe"` à raiz e remova o atributo depois da animação para voltar ao repouso. Use `data-pausa` para pausar. Ao renderizar várias cópias da mesma ilustração em linha, mantenha os IDs das definições e as referências url(#…) exclusivos por instância.

Na prévia, todos podem demonstrar o golpe para testar a articulação. Na partida, apenas frutas atacam. Os botões de ajuste simulam os valores que o motor de combate enviará à interface, entre 0 e 6.

## Atualização da prévia

O arquivo `montar.py` usa somente a biblioteca padrão do Python 3. Ele lê as cartas selecionadas de `../simulacao/cartas.csv`, combina as ilustrações com `modelo.html`, `cartas.css`, `movimentos.css` e `previa.js`, e produz `index.html`. Depois de editar os arquivos de origem, rode `python3 artes/montar.py` na raiz do projeto.
