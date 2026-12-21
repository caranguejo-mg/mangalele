"""Agrega os histogramas das partidas. Apenas biblioteca padrão do Python 3."""
import csv
import gzip
from pathlib import Path
from math import ceil
from statistics import mean
import sys

out=Path('resultados')
out.mkdir(exist_ok=True)
data=Path(sys.argv[1])
with data.open(encoding='utf8') as f:
    rows=list(csv.DictReader(f))
def save(name,head,items):
    with (out/(name+'.csv')).open('w',newline='',encoding='utf-8-sig') as fp:
        w=csv.writer(fp,delimiter=';')
        w.writerow(head.split())
        w.writerows(items)
def f(row,key):
    return float(row[key])
def n(rs):
    return sum(int(r['n']) for r in rs)
def portion(rs,key):
    return sum(f(r,key)*int(r['n']) for r in rs)/n(rs)
def pct(val):
    return round(val*100,4)
def group(test):
    return [r for r in rows if r['teste']==test]
def hist(rs):
    return [0]+[sum(int(r['t'+str(i)]) for r in rs) for i in range(1,161)]
def quantile(h,q):
    goal=ceil(q*sum(h))
    total=0
    for i,x in enumerate(h):
        total+=x
        if total>=goal:return i
def window(h,sec):
    return sum(x for t,x in enumerate(h) if 600<=60+sec*t<=1800)/sum(h)
def combined(rs):
    return sum(f(r,'n')*f(r,'vBot6') for r in rs)/n(rs)
def weight(rs,v,k):
    return sum(f(r,k)*f(r,v) for r in rs)/sum(f(r,k) for r in rs)
def check():
    for r in rows:
        assert sum(int(r['t'+str(i)]) for i in range(1,161))==int(r['n'])
        assert abs(1-sum(f(r,'v'+str(j)) for j in range(2 if r['modo']=='22' else int(r['modo']))))<1e-6
    assert len(group('grade'))==1380
    print('Simulações:',n(rows),'cenários:',len(rows))
    print('Validação:',n(group('validacao')))
    for test in dict.fromkeys(r['teste'] for r in rows):
        print(test,n(group(test)))
check()
with (out/'medidas.csv.gz').open('wb') as fp:
    fp.write(gzip.compress(data.read_bytes(),compresslevel=7,mtime=0))
modes={'2':'Duelo','3':'Três','4':'Quatro','22':'Duplas'}
summary=[]
bins=[]
for mode,label in modes.items():
    rs=[r for r in group('validacao') if r['modo']==mode]
    h=hist(rs)
    sm=[label,rs[0]['meta'],n(rs),*[quantile(h,q) for q in (.1,.5,.9)],1+quantile(h,.5)*.75,
        *[pct(window(h,s)) for s in (30,45,60)],
        *[pct(portion(rs,'v'+str(i))) if i<(2 if mode=='22' else int(mode)) else '' for i in range(4)],
        *[pct(portion(rs,k)) for k in ('apertado','empate','metaAtingida')],
        *[round(portion(rs,k),3) for k in ('ataques','armadilhas','trocas','capturas')]]
    print(sm)
    summary.append(sm)
    bins.extend([[label,i,x] for i,x in enumerate(h) if x])
save('validacao','modo meta partidas P10_turnos mediana_turnos P90_turnos mediana_min_45s na_meta_30s_pct na_meta_45s_pct na_meta_60s_pct lado_1_pct lado_2_pct lado_3_pct lado_4_pct margem_ate_1_pct empate_pct meta_atingida_pct ataques_media geleias_ativadas_media trocas_media capturas_media',summary)
save('duracoes','modo turnos partidas',bins)
labels={'0':'Casual','1':'Ataque','2':'Defesa','3':'Equilíbrio','4':'Armadilhas','5':'Passar','6':'Compra','7':'Líder','8':'Ignora aviso','9':'Sem geleia'}
rivals='012347'
styles=[]
for test,plans in [('estilos',range(32)),('confirmacao',[0,8,9,11,25])]:
    for v in plans:
        rs=[r for r in group(test) if int(r['plano'])==v]
        vector=[combined([r for r in rs if opp in r['perfil']]) for opp in rivals]
        styles.append([test,v,n(rs),pct(mean(vector)),*[pct(s) for s in vector]])
save('estrategias','etapa plano partidas vitoria_pct vs_casual vs_ataque vs_defesa vs_equilibrio vs_armadilhas vs_lider',styles)
grid=[]
for i in '012346789':
    vals=[]
    for j in '0123467':
        rs=[r for r in group('torneio') if r['perfil'] in [i+j,j+i]]
        vals.append(weight(rs,'vBot'+i,'nBot'+i))
    grid.append([labels[i],pct(mean(vals)),*[pct(s) for s in vals]])
save('confrontos','perfil vitoria_pct vs_casual vs_ataque vs_defesa vs_equilibrio vs_armadilhas vs_compra vs_lider',grid)
cards=list(csv.DictReader(Path('simulacao/cartas.csv').open(encoding='utf8')))
assert len(cards)==21
vs=[r for r in group('validacao') if r['modo']=='2']
deck=[]
for idx,card in enumerate(cards):
    copies=2 if idx<8 else 5 if idx<12 else 4
    r=str(idx)
    played=sum(int(v['jogou'+r]) for v in vs)
    won=sum(int(v['ganhou'+r]) for v in vs)
    opening=weight(vs,'vInicio'+r,'inicio'+r)
    deck.append([idx+1,copies,*card.values(),played,round(won/played,3) if idx<12 else '',pct(opening)])
assert sum(row[1] for row in deck)==72
save('baralho','numero copias tipo nome ataque defesa efeito usos_no_duelo capturas_por_entrada vitoria_por_copia_inicial_pct',deck)
save('baterias','teste cenarios simulacoes',[[t,len(group(t)),n(group(t))] for t in dict.fromkeys(r['teste'] for r in rows)])
