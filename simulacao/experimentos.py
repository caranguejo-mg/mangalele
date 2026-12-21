"""Matriz de experimentos. Cada linha é independente, com semente reproduzível."""
import sys
from itertools import product

def run(tag,mode=2,goal=5,entry=0,finish=0,rescue=1,fruit=12,sup=3,deck=(36,12,12,12),n=5000,seed=902104,bot='misto',mix=0,plan=0):
    print(tag,mode,goal,entry,finish,rescue,fruit,sup,*deck,n,seed,bot,mix,plan)

def piloto():
    for mode,ent,end in product([2,3,4,22],range(3),range(2)):
        run('iniciativa',mode,entry=ent,finish=end,n=12000)
    for rescue,bot in product([0,1],['misto','35','53','55','33','00']):
        run('vazio',rescue=rescue,bot=bot,n=5000)
    for goal in [4,5,6,7,8]:
        run('duracao',goal=goal,n=10000)


def regras():
    for mode,ent,r in product([2,3,4,22],range(6),[1,2,3]):
        run('abertura',mode,entry=ent,rescue=r,n=12000,seed=23311009)


def grade():
    decks=[(40,12,12,16),(40,12,12,12)]
    decks += [t for t in product([24,36,48],[6,9,12,15],[6,9,12,15],[6,9,12,15,18])
              if 48<=sum(t)<=96 and .36<=t[0]/sum(t)<=.69]
    for m in [2,22,3,4]:
        for deck in decks:
            for g in {2:[5,6],22:[6,7],3:[5],4:[5]}[m]:
                run('grade',m,goal=g,entry=3,rescue=2,deck=deck,n=3500 if m==2 else 1400,seed=20261222)

def variedade():
    for total,f in [(72,36),(84,48),(60,36),(72,24),(96,48),(80,40)]:
        for v,u,gate in product([4,8,12],[2,3],[5,6]):
            g=(total-f)//3
            run('variedade',goal=gate,entry=3,rescue=2,fruit=v,sup=u,deck=(f,g,g,total-f-2*g),n=18000,seed=20261223)


finalistas=[(36,12,12,12),(36,15,12,12),(40,12,12,16),(48,12,12,12),(36,12,15,9),(36,9,12,12),(36,9,9,9)]
def desempate():
    for bar,ent,goal in product(finalistas,[2,3,4,5,6,7,8],[5,6]):
        run('finalistas',entry=ent,deck=bar,goal=goal,rescue=2,n=29000,seed=4591013)
    for bar,ent,m in product(finalistas,[3,4,6,7],[3,4,22]):
        run('grupos',mode=m,entry=ent,deck=bar,goal=7 if m==22 else 5,rescue=2,n=15000,seed=4591014)


def dosagem():
    mixes=[100*z+10*y+x for x,y,z in product(range(1,6),repeat=3) if x+y+z==9]
    for mix,ent,goal in product(mixes,[2,3,4,5],[5,6]):
        run('dosagem',entry=ent,goal=goal,rescue=2,n=21000,seed=77712411,mix=mix)
    for m,mix in product([3,4,22],mixes):
        for e in ([3,9] if m==4 else [3]):
            run('dosagem',m,entry=e,goal=7 if m==22 else 5,rescue=2,n=14000,seed=77712412,mix=mix)


def formatos():
    for mix,ent,(m,g) in product([513,522,531],range(6),[(2,5),(2,6),(3,5),(4,4),(4,5),(22,6),(22,7)]):
        run('formatos',mode=m,entry=ent,goal=g,rescue=2,n=16000,seed=3827593,mix=mix)


def grupos():
    for m,g in [(3,4),(3,5),(4,4),(4,5)]:
        for e in [1,5,10]:
            run('grupos',mode=m,goal=g,entry=e,rescue=2,mix=522,n=60000,seed=84512879)
    for e in [0,1,2,3,5,10]:
        for mode,goal in [(2,6),(22,7)]:
            run('lados',mode=mode,goal=goal,entry=e,rescue=2,mix=522,n=50000,seed=84512880)


# Após a seleção. Novas sementes para validação e comparação entre estratégias.
metas={2:6,3:5,4:4,22:7}
def oficial(tag,m,seed,n,bot='misto'):
    run(tag,m,metas[m],entry=5 if m in (2,22) else 1,rescue=2,mix=522,n=n,seed=seed,bot=bot)

def validacao():
    for m in metas:
        for b in range(20):
            oficial('validacao',m,44007819+100*m+b,25000 if m==2 else 10000)
    for idx,bot in enumerate(['35','53','55','50','05','33','44','66','00']):
        oficial('estresse',2,907742+idx,20000,bot)

def torneio():
    for i,j in product('012346789',repeat=2):
        if (i in '89' and j in '89'):continue
        oficial('torneio',2,20440901+10*min(int(i),int(j))+max(int(i),int(j)),30000,i+j)
    for m in (3,4,22):
        for j in range(6):
            oficial('torneio_grupo',m,52000301+m*10+j,20000)
def controles():
    for bar in [(36,12,12,12),(36,18,18,0),(36,15,15,6),(36,9,9,18),(36,6,6,24)]:
        for g in [5,6,7]:
            run('armadilhas',2,goal=g,entry=5,rescue=2,deck=bar,n=30000,seed=7205182,mix=522)
    for r in range(4):
        for bot in ['misto','35','53']:
            run('situações',2,goal=6,entry=5,rescue=r,n=30000,seed=7205183,mix=522,bot=bot)
    for f in (4,8,12):
        for s in (2,3):
            run('diversidade',2,goal=6,entry=5,rescue=2,n=30000,seed=7205184,fruit=f,sup=s)


def estilos():
    for plan,opp,seat in product(range(32),'012347',range(2)):
        run('estilos',2,6,5,rescue=2,mix=522,bot=(opp+'6' if seat else '6'+opp),
            seed=2937301+int(opp),n=6500,plan=plan)


def confirmacao():
    for plan,opp,seat in product([0,8,9,11,25],'012347',range(2)):
        run('confirmacao',2,6,5,rescue=2,mix=522,bot=(opp+'6' if seat else '6'+opp),
            seed=623080052+int(opp),n=40000,plan=plan)


baterias=[piloto, regras, grade, variedade, desempate, dosagem, formatos, grupos, controles, torneio, estilos, confirmacao, validacao]
if __name__=="__main__":
    for bateria in baterias:
        if len(sys.argv)==1 or bateria.__name__ in sys.argv[1:]:
            bateria()
