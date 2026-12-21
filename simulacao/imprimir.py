import csv,math,os
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
for name,file in [('B','ubuntu/Ubuntu-B'),('M','ubuntu/Ubuntu-M'),('R','ubuntu/Ubuntu-R'),('H','open-sans/OpenSans-ExtraBold')]:
    fm.registerFont(TTFont(name,'/usr/share/fonts/truetype/'+file+'.ttf'))
src=list(csv.DictReader(open('resultados/baralho.csv',encoding='utf-8-sig'),delimiter=';'))
c=Canvas('output/pdf/Mangalele-Baralho.pdf',pagesize=A4)
c.setTitle('Mangalelê | Baralho de teste de 72 cartas')
c.setAuthor('Mangalelê')
P,Q=A4
W,H=63*mm,88*mm
ink='22263B'; white='FFFFFF';soft='F0F3F2';red='B23838';blue='196085'
def fill(v):c.setFillColor(HexColor('#'+v))
def style(v,s,l=1.5):
    fill(v);c.setLineWidth(l);c.setStrokeColor(HexColor('#'+(s or v)))
def box(x,y,w,h,r,v,s=None,l=1.5):
    style(v,s,l);c.roundRect(x,y,w,h,r,fill=1,stroke=int(bool(s)))
def dot(x,y,rx,ry,v,s=None,l=1.5):
    style(v,s,l);c.ellipse(x-rx,y-ry,x+rx,y+ry,fill=1,stroke=int(bool(s)))
def line(x,y,u,v,col=ink,sz=1.8):
    style(col,col,sz);c.line(x,y,u,v)
def shape(points,col,stroke=None,sz=1.7):
    style(col,stroke,sz)
    p=c.beginPath();p.moveTo(*points[0])
    for a in points[1:]:
        if len(a)>2:p.curveTo(*a)
        else:p.lineTo(*a)
    p.close();c.drawPath(p,fill=1,stroke=int(bool(stroke)))
def txt(x,y,t,size=10,F='R',v=ink,align='c',limit=None):
    if limit:size=min(size,limit/fm.stringWidth(t,F,1))
    fill(v);c.setFont(F,size)
    {'c':c.drawCentredString,'l':c.drawString,'r':c.drawRightString}[align](x,y,t)
def wrap(t,w,F,size):
    arr=['']
    for q in t.split():
        z=(arr[-1]+' '+q).strip()
        if fm.stringWidth(z,F,size)>w:arr.append(q)
        else:arr[-1]=z
    return arr
def leaf(x,y,rot,sc=1):
    c.saveState();c.translate(x,y);c.rotate(rot);c.scale(sc,sc)
    shape([(0,0),(-7,10,-1,18,6,23),(14,13,10,5,0,0)],'55BC69',ink,1.65)
    line(0,1,5,15,'14785A',1.3);c.restoreState()
def face(x,y,i):
    c.saveState();c.translate(x,y)
    for side in [-1,1]:
        x=side*9
        dot(x,1,4.3,5.2,white,ink,1.1)
        if i%6==2 and side==1:
            line(6,1,12,2,ink,2.7)
        else:
            dot(x+1,.8,2.5,3.6,ink);dot(x+1.5,2.5,.85,.85,white)
        line(x-side*4,5,x+side*4,8 if i%3 else 5,ink,2.4)
        dot(side*14,-4,2.7,1.4,'F99079')
    if i%3==0:
        shape([(-6,-4),(7,-4),(4,-11,-3,-11,-6,-4)],white,ink,1.4)
    elif i%3==1:
        line(-3,-7,3,-6,ink,2)
    else:
        dot(0,-6.5,4.3,3.4,ink);dot(-.4,-8,2.5,1.4,'FF9191')
    c.restoreState()
def hero(i):
    c.saveState(); c.setLineJoin(1);c.setLineCap(1)
    dot(1,-36,33,3,'E1E9EA')
    if i<12:
        for z in [-1,1]:
            line(z*8,-16,z*14,-32,ink,3);dot(z*16,-32,6,3,ink)
            line(z*16,-6,z*33,-11 if z==1 else -4,ink,3)
            line(z*33,-11 if z==1 else -4,z*38,5 if z==1 else 11,ink,3)
            y=6 if z>0 else 12
            dot(38*z,y,8,8,'E44C42',ink,2);dot(32*z,y-2,3.6,4.3,'E44C42',ink,1.5)
            dot(40*z,y+4,2,1.3,'FFAF78')
    else:
        for z in [-1,1]:line(z*12,-19,z*16,-32,ink,3);dot(z*19,-32,6,3,ink)
    fx=fy=0
    if i==0:
        shape([(-13,25),(-45,17,-22,-38,9,-25),(41,-16,25,25,7,25),(-13,25)],'FFBB27',ink,2)
        leaf(-7,24,-55,.93);dot(-18,9,3,6,'FFE095')
    elif i==1:
        dot(0,0,29,27,'A55C39',ink,2)
        dot(0,6,24,19,'F1AF65',ink,1.6);dot(0,7,21,16,'FFF6D9')
        for x,y in [(-12,-15),(0,-19),(11,-15)]:dot(x,y,2.2,2.2,'562930')
        fy=5
    elif i==2:
        shape([(-30,-13),(0,29),(30,-13),(24,-30,-24,-30,-30,-13)],'258B56',ink,2)
        shape([(-26,-10),(0,28),(26,-10),(22,-23,-22,-23,-26,-10)],'C8EA8F')
        shape([(-24,-8),(0,27),(24,-8),(20,-19,-20,-19,-24,-8)],'F85F6A')
        for x,y in [(-16,-9),(15,-10),(0,14)]:dot(x,y,1.2,2.2,ink)
        fy=-2
    elif i==3:
        dot(0,1,23,28,'F75691',ink,2)
        for z in [-1,1]:
            for k in [-1,1]:
                shape([(z*15,k*10-8),(z*30,k*11+10),(z*18,k*10+4)],'97CB54',ink,1.3)
        leaf(0,24,18,.82);leaf(1,24,-36,.7)
    elif i==4:
        shape([(-30,15),(-11,-6,15,-3,19,30),(24,31),(30,-29,-11,-35,-30,15)],'FFDD38',ink,2)
        box(18,26,8,7,2,'AA7125',ink);line(-29,13,-26,10,ink,4);fx=3;fy=-8
    elif i==5:
        leaf(-1,21,-43,.96)
        for x,y in [(1,-18),(-9,-5),(11,-5),(-17,11),(16,11),(0,14),(0,1)]:
            dot(x,y,11 if y!=1 else 16,11 if y!=1 else 15,'996AC7',ink,1.7)
    elif i==6:
        for r in [60,-60,-25,24]:leaf(0,18,r,.99)
        box(-23,-26,46,51,19,'FFC34B',ink,2)
        for x in [-12,0,12]:
            for y in [-16,16]:line(x-3,y+1,x,y-2,'CE812E',1.3);line(x,y-2,x+3,y+1,'CE812E',1.3)
    elif i==7:
        leaf(5,22,-42,.76)
        box(-26,-26,52,53,20,'B1C539',ink,2)
        for x in range(-18,20,9):
            for y in [-16,16]:dot(x,y,2.2,2.3,'768F30')
        for z in [-1,1]:
            for y in [-6,4]:dot(z*21,y,2,2,'768F30')
    elif i==8:
        shape([(-15,15),(-10,33,11,33,16,15),(16,6,35,-14,18,-21),(7,-28,-15,-23,-19,-20),(-31,-10,-19,6,-15,15)],'FF8045',ink,2)
        shape([(3,-21),(18,-25,7,-38,-2,-32),(-7,-28,-1,-27,3,-21)],'ABAB7F',ink)
        leaf(-1,26,68,.78)
    elif i==9:
        dot(0,0,28,27,'7CC558',ink,2);dot(0,-1,24,23,'F7EEA5');dot(0,-1,21,20,'FA8A89')
        leaf(0,26,-52,.85)
        for x in [-7,0,7]:dot(x,-14,1.5,1.5,'FFE0A5')
    elif i==10:
        leaf(1,17,42,1.05);leaf(0,16,-22,.99)
        for x,y in [(-12,-1),(12,-1),(0,-7)]:dot(x,y,16,18,'F04A4D',ink,1.6)
        dot(0,-3,18,15,'F04A4D');dot(-17,9,4,2,'FFAF8A')
    elif i==11:
        shape([(-25,12),(-21,28,22,27,25,11),(31,-8,5,-30,0,-30),(-6,-30,-32,-7,-25,12)],'F75B57',ink,2)
        for t in [80,36,-22,-70]:leaf(0,19,t,.75)
        for x,y in [(-9,-15),(0,-21),(9,-15),(-20,7),(20,7)]:dot(x,y,1,2,'FFF28B')
    elif i<=14:
        v=['A9D845','FFC64E','AA76DE'][i-12]
        line(1,4,9,36,ink,6);line(9,36,22,41,ink,6)
        line(1,4,9,36,'F9756A',3);line(9,36,22,41,'F9756A',3)
        shape([(-24,23),(24,23),(18,-26),(-18,-26)],v,ink,2)
        box(-26,20,52,6,3,'FFFAE9',ink,1.8)
        dot(-20,24,11,11,v,ink,1.7);dot(-20,24,7,7,'FFFAE9')
        for k in range(6):
            t=k*math.pi/3;line(-20,24,-20+math.cos(t)*7,24+math.sin(t)*7,v,1.5)
        for z in (-10,-3,6,12):dot(z,-17+(z%4),2,2,'FFFAE9')
    elif i<=17:
        v=['D68A38','F5E1A3','D84949'][i-15]
        for z in [-1,1]:
            shape([(z*22,0),(z*44,15),(z*41,3),(z*46,-11),(z*25,-4)],'FFCA6D',ink,1.8)
            line(z*25,0,z*37,1,ink,1.2)
        box(-27,-23,54,46,13,v,ink,2)
        box(-18,13,34,4,2,'FFF7DE')
    else:
        v=['F35559','AD79E8','70549F'][i-18]
        box(-25,-26,50,46,11,v,ink,2)
        box(-25,-13,50,27,6,'FFE9CB',ink,1.2)
        box(-24,19,48,9,2,'FFCD73',ink,1.8)
        for x in range(-17,20,8):line(x,21,x,25,ink,1.1)
        leaf(1,27,-52,.86)
    face(fx,fy,i)
    c.restoreState()
colors={'Fruta':'156951','Suco':'A54A08','Doce':'AB2C5A','Geleia':'65429D'}
def card(row,x,y):
    c.saveState();c.translate(x,y)
    m=W/2
    kind=row['tipo'];key=colors[kind];i=int(row['numero'])-1
    food=row['nome']
    name=kind+' de '+food if kind in ['Geleia','Suco'] else food
    box(4,4,W-8,H-8,10,white,key,1.1)
    box(5,H-27,W-10,22,9,key);box(5,H-28,W-10,14,0,key)
    txt(13,H-20,kind.upper(),9,'H',white,'l')
    txt(W-13,H-20,'Mangalelê',10,'B',white,'r')
    txt(m,H-49,name,16,'H',ink,limit=W-24)
    c.saveState();c.translate(m,H-99);hero(i);c.restoreState()
    if i<12:
        effect=row['efeito'].replace('de ataque','ATQ').replace('de defesa','DEF')
        arr=wrap(effect,W-24,'M',9.4)
        assert len(arr)<=4,arr
        for j,l in enumerate(arr):txt(m,78+(len(arr)-1)*5.6-j*11.2,l,9.4,'M')
        for k,a,col,field in [(0,'ATQ',red,'ataque'),(1,'DEF',blue,'defesa')]:
            center=41-21*k
            txt(14,center-3.3,a+' '+row[field],9.7,'H',col,'l')
            for v in range(7):
                X=60+17*v
                dot(X,center,7.1,7.1,white,col if str(v)==row[field] else 'CAD3D0',1.3 if str(v)==row[field] else .55)
                txt(X,center-3.25,str(v),9,'B',col if str(v)==row[field] else ink)
    else:
        arr=wrap(row['efeito'],W-28,'B',11.6)
        assert len(arr)<=4,arr
        for j,l in enumerate(arr):txt(m,69+(len(arr)-1)*7-j*14,l,11.6,'B')
        st={'Suco':'Use e descarte','Doce':'Use e descarte','Geleia':'Prepare de face para baixo'}[kind]
        txt(m,20,st,9.2,'B',key)
    c.restoreState()
tiles=[r for r in src for _ in range(int(r['copias']))]
assert len(tiles)==72
for sheet in range(8):
    x0,y0=(P-3*W)/2,(Q-3*H)/2
    txt(x0,Q-31,'Mangalelê    /    Baralho de teste',10,'B',ink,'l')
    txt(P-x0,Q-31,f'Folha {sheet+1} de 8',9,'M',ink,'r')
    for i in range(9):
        card(tiles[sheet*9+i],x0+i%3*W,y0+(2-i//3)*H)
    for k in range(4):
        line(x0+k*W,y0-5,x0+k*W,y0+3*H+5,'98A0A5',.35)
        line(x0-5,y0+k*H,x0+3*W+5,y0+k*H,'98A0A5',.35)
    txt(P/2,24,'A4   /   100%   /   Corte nas linhas finas. Use papel opaco ou capas iguais para esconder as geleias.',9,'R')
    c.showPage()
# A última folha é uma referência de mesa. Não entra no baralho.
green='156951'
txt(36,791,'Mangalelê',29,'H',ink,'l')
txt(36,768,'GUIA DE MESA     /     2 A 4 PESSOAS',10,'H',green,'l')
c.saveState();c.translate(506,777);c.scale(.83,.83);hero(0);c.restoreState()
def note(x,y,w,text,f='R',size=10.7,col=ink,gap=14):
    for l in wrap(text,w,f,size):
        txt(x,y,l,size,f,col,'l');y-=gap
    return y
def section(x,y,s):
    txt(x,y,s,15,'H',green,'l');return y-22
M=36
y=section(M,731,'Para começar')
y=note(M,y,P-72,'Embaralhem as 72 cartas. Cada pessoa recebe 5 e o restante vira o monte de compra. Sorteiem quem começa e sigam em sentido horário. Uma rodada termina quando todos jogarem uma vez.')
y=note(M,y-3,P-72,'Vence quem completar a cesta primeiro. Cada fruta capturada vale um ponto, inclusive na defesa.', 'B')
for i,(label,v) in enumerate([('DUELO','6 frutas'),('TRÊS PESSOAS','5 frutas'),('QUATRO PESSOAS','4 frutas'),('DUPLAS','7 por dupla')]):
    x=M+i*133
    box(x,y-42,124,37,6,'EBF5EC')
    txt(x+62,y-17,label,8.5,'B',green)
    txt(x+62,y-33,v,12,'B')
y=note(M,y-61,P-72,'Em duplas, alternem os times na mesa. Cada um tem mão, campo e geleia próprios. Só a cesta é compartilhada. Ataque qualquer oponente. Use doces nas suas frutas. Sua geleia só dispara se você for o alvo.')
top=y-18
x=M;w=243
y=section(x,top,'Na sua vez')
def points(x,yy,w,pairs):
    for h,t in pairs:
        yy=note(x,yy,w,h,'H',10.6)
        yy=note(x,yy-1,w,t)-9
    return yy
y=points(x,y,w,[
 ('1    Compre','Pegue uma carta. Não há limite de mão. Depois de comprar, você pode pular qualquer etapa até passar a vez.'),
 ('2    Coloque até uma fruta','Máximo de três em campo. Se o campo estiver cheio, descarte uma delas para colocar a nova. Ninguém pontua pela troca.'),
 ('Campo vazio','Se ao final da colocação você estiver sem frutas, revele cartas do monte até sair uma fruta. Ela entra em campo. Descarte as outras cartas reveladas. Aplique o efeito de entrada da fruta como de costume.'),
 ('3    Use até um apoio','Use e descarte um suco ou doce, ou prepare uma geleia virada para baixo. Só uma por pessoa. Ela fica até o primeiro ataque contra você.'),
 ('4    Faça até um ataque','Escolha uma fruta sua com ataque acima de zero e uma fruta rival. Revele a geleia de quem defende, se houver. Aplique o efeito e descarte a geleia. Um ataque cancelado também gasta a vez de atacar.'),
 ('5    Passe a vez','As cartas da cesta ficam fora do jogo. Mantenha as demais frutas e seus pontos atuais.')])
print("Limite esquerdo",y)
x=310;w=249
y=section(x,top,'Quando atacar')
y=points(x,y,w,[
 ('Duelo e duplas','Na primeira rodada, só comprem e coloquem frutas. A partir da segunda, uma fruta pode atacar assim que entrar.'),
 ('Todos contra todos, com 3 ou 4 pessoas','Você pode usar apoio desde o início. Cada fruta só pode atacar a partir do seu próximo turno. Ela já pode defender assim que entra.')])
y=section(x,y-5,'Como resolver o combate')
y=points(x,y,w,[
 ('Compare o ataque com a defesa','Use os valores atuais. Quem tiver o número maior captura a outra carta e a coloca na cesta. O atributo vencedor fica com a diferença. O outro não muda. Resolva efeitos de captura depois.'),
 ('Empate','Ataque e defesa usados caem a zero. Ambas as frutas continuam em campo. Ninguém pontua.'),
 ('Marque os pontos de 0 a 6','Circule a lápis ou use marcadores. A carta começa nos números destacados. Só efeitos de cartas recuperam pontos. Ataque 4 contra defesa 3 deixa 1 de ataque.'),
 ('Se o monte acabar','Terminem a rodada sem novas compras nem reposições do monte. A meta ainda vale. Se ninguém a atingir, vence a maior cesta. Quem empatar na liderança divide a vitória.')])
print("Limite direito",y)
txt(36,25,'Mangalelê     /     Protótipo 1.0',9,'B',green,'l')
txt(P-36,25,'Guia de consulta     /     Não misture esta folha ao baralho',9,'M',ink,'r')
c.showPage()
c.save()
