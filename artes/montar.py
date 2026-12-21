"""Reúne a prévia em um HTML que funciona offline. Execute com python3 artes/montar.py."""
from pathlib import Path
import csv
from html import escape
from xml.etree import ElementTree
root=Path(__file__).resolve().parent
selecao=[
    ('Fruta','Abacaxi','abacaxi'),
    ('Suco','Limão','suco-de-limao'),
    ('Geleia','Morango','geleia-de-morango'),
    ('Doce','Bananada','bananada'),
]
with (root.parent/'simulacao/cartas.csv').open(encoding='utf-8-sig') as file:
    baralho={(r['tipo'], r['nome']):r for r in csv.DictReader(file)}
def medidor(slug,prop,v):
    chave=slug+'-'+prop
    return f'''<div class="atributo" data-inicial="{int(v)}">
      <label for="{chave}">{prop.upper()}</label>
      <button type="button" aria-label="Diminuir {prop}" data-ajuste="-1">−</button>
      <output id="{chave}">{int(v)}</output>
      <button type="button" aria-label="Aumentar {prop}" data-ajuste="1">+</button>
    </div>'''
def montar(i,tipo,sabor,slug):
    dados=baralho[tipo,sabor]
    nome=f'{tipo} de {sabor}' if tipo in ('Suco','Geleia') else sabor
    desenho=(root/'svg'/f'{slug}.svg').read_text(encoding='utf8')
    ElementTree.fromstring(desenho)
    desenho=desenho.replace('<svg ',f'<svg class="mgl" style="--ritmo:{2.35+i*.21:.2f}s;--espera:{-i*.84:.2f}s" ',1)
    verso=''
    if tipo=='Geleia':
        verso='<button class="verso" type="button" aria-label="Revelar a carta"><span class="marca">Mangale<em>lê</em></span></button>'
    if tipo=='Fruta':
        dados_jogo=''.join(medidor(slug,ch,dados[ch]) for ch in ('ataque','defesa'))
        dados_jogo='<p>'+escape(dados['efeito'])+'</p><div class="pontos">'+dados_jogo+'</div>'
    else:
        dados_jogo='<p>'+escape(dados['efeito'])+'</p>'
    return f'''<article class="{tipo.lower()}"><div class="cartao">
      <button type="button" class="arte" aria-label="Ver movimento de {nome}">{desenho}</button>
      <div class="dados"><span class="categoria">{tipo}</span><h2>{nome}</h2><div class="jogo">{dados_jogo}</div></div>
      {verso}</div></article>'''
def ler(nome):
    return (root/nome).read_text(encoding='utf8')
html=ler('modelo.html').replace('<!--ARTES-->','\n'.join(montar(i,*card) for i,card in enumerate(selecao)))
for chave,nome in [('MOVIMENTOS','movimentos.css'),('CARTAS','cartas.css'),('INTERACAO','previa.js')]:
    html=html.replace('/*'+chave+'*/',ler(nome))
(root/'index.html').write_text(html,encoding='utf8')
