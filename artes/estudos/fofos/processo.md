# Mangalelê · Frutas fofas

O [estudo inicial](estudo.png) foi feito com o gerador de imagens integrado. O segundo trio foi escolhido para o jogo. Os desenhos em [SVG](../../../public/cartas/) são vetoriais, com fundo transparente. Os arquivos 6, 12 e 18 correspondem ao Abacaxi, ao Suco de Limão e à Geleia de Morango. A [prévia](index.html) permite experimentar as animações. O [pacote](Mangalele-trio.zip) contém uma cópia dos três arquivos e a prévia para abrir offline.

A ordem em cada linha é Abacaxi, Suco de Limão e Geleia de Morango. A primeira linha usa cores sem contorno, a segunda tem contornos marrons e a terceira mistura cada personagem com um bichinho.

## Prompt do estudo

```text
An impeccably art-directed SQUARE 3 x 3 character exploration model sheet. NINE different, adorable, extremely simple 2D flat vector mascots for a playful Brazilian fruit card game, aligned in a precise invisible grid on a plain warm white background. Absolutely NO text, no borders, NO labels. Equal air and scale around each. A sheet of delightful little graphic characters as if created in Illustrator by an expert Japanese stationery mascot designer. Modern, very cute, not ornate. All characters in all rows have TWO very tiny short little arms ending in adorable colored little boxing mittens, and two very small feet. All are round and plump with kind tiny faces and very short limbs. Friendly gestures of different energy. Large, clear, original silhouettes which are legible at app icon size.
EVERY row shows exactly the same objects, in this exact order: LEFT a sunny gold chubby pineapple with a fresh sprouting green crown and only 3 to 5 small fruit scale marks on the forehead. CENTER a tapered tumbler full of pale green lime juice with a fresh sliced lime and bent colorful straw. RIGHT a squat little glass pot of pink strawberry jam, scalloped cloth cap, a tiny strawberry emblem, tiny gloves held up to cheeks. Their faces are ON the objects.
Make the three ROWS three genuinely different art styles:
TOP ROW flat colors, utterly lineless, no outlines at all. Bold mid-century modernist color blocks in sunny yellow, emerald, lime green and watermelon, miniature floating cobalt blue boxing mitts, very simple cheerful black oval eyes with dot mouths, cheek circles. Lighthearted bouncy poses, running or floating.
SECOND ROW warm dark cocoa outlines of UNIFORM weight, pastel Japanese mochi stickers, sitting in adorable low poses like plump dumplings with tiny feet poking out under them. Dot eyes, pink oval blush, adorable little u or w smiles, small red boxing mitts and tiny feet tucked under round cuddly forms, scalloped little details.
THIRD ROW whimsical fruit animal hybrids. With fine rounded plum contours. The pineapple has a cute teddy bear's ears and small muzzle. Lime juice cup has bunny ears above the rim and a little bunny face. Jam jar has triangular cat ears, tiny whiskers and cat face, pink gingham cloth lid. Endearing, tender, pure, simple and graphic.
All nine have plain flat fills. Use the ABSOLUTE MINIMUM number of marks. No gradients, no noise, no texture, no light sources or shading, no shadows, no 3D, no gloss, no scenic backgrounds, no big eyes or angry faces, no human clothing or shoes. Each icon separate, centered with full silhouette. NO text.
```

## Artes do baralho

A segunda linha serviu como referência para os [21 personagens](baralho.png). O [pacote completo](Mangalele-cartas.zip) contém os SVGs com os nomes dos personagens, a prévia interativa e a [animação do trio](soquinhos.webp). No jogo, a numeração dos arquivos corresponde à posição de cada personagem no catálogo, a partir de zero.

As imagens são estáticas por padrão. Com `#vivo`, os dois braços sobem até a guarda, perto da boca. A luva à esquerda de quem olha desce e sobe duas vezes enquanto a outra mantém a guarda. Depois, a luva da direita repete os dois soquinhos. As duas descem juntas e descansam. O ciclo dura 3,4 segundos e se repete. Só os braços e as luvas se movem.

Os fragmentos `#entrar` e `#golpe` reproduzem a sequência uma vez, em 1,6 e 2,2 segundos, respectivamente. Os arquivos respeitam a preferência do sistema pela redução de movimento.
