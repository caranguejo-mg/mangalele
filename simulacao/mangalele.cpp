// Motor Monte Carlo de Mangalelê. Compilar com C++17. Todas as decisões são locais.
#include <algorithm>
#include <array>
#include <cassert>
#include <cmath>
#include <cstdint>
#include <stdexcept>
#include <iostream>
#include <numeric>
#include <sstream>
#include <string>
#include <vector>
using namespace std;
struct Dice {
    uint64_t x;
    uint32_t operator()() {
        x ^= x << 13; x ^= x >> 7; x ^= x << 17;
        return x>>32;
    }
    int pick(int n){return (uint64_t((*this)())*n)>>32;}
    double noise(){return (*this)()/4294967296.;}
};
constexpr int J=12,D=15,G=18,K=21,MAX=160;
const int A[]={4,2,3,5,3,4,3,2,4,3,3,4}, B[]={3,5,4,2,3,2,3,4,2,3,3,2};
const int off[]={0,J,D,G};
int clamp6(int z){return max(0,min(z,6));}
struct Card{int a,b,id;};
struct Player{
    int hand[MAX],n=0,nf=0,trap=-1,bot=0;
    Card f[3];
    int take(int pos){int c=hand[pos];hand[pos]=hand[--n];return c;}
    void remove(int pos){f[pos]=f[--nf];}
};
struct Config{
    string name;
    int mode, goal, entry, finish, rescue,types, support, count[4],trials;
    uint64_t seed;
    string policy;
    int mix=0,plan=0;
    int n()const{return mode==22?4:mode;}
    int size()const{return accumulate(count,count+4,0);}
    int team(int i)const{return mode==22?i%2:i;}
    int sides()const{return mode==22?2:n();}
    array<int,K> deck()const{
        array<int,K> a{};
        for(int k=0;k<4;k++){
            int choices=k?support:types;
            for(int z=0;z<count[k];z++)a[off[k]+z%choices]++;
        }
        if(mix){
            assert(count[0]==36&&types==12);
            int m=mix;
            for(int w=0;w<3;w++){
                for(int z=0;z<4;z++)a[w*4+z]=m%10;
                m/=10;
            }
            assert(accumulate(a.begin(),a.end(),0)==size());
        }
        return a;
    }
};
struct Stats{
    long long t=0,atk=0,cap=0,trap=0,tie=0,support=0,fruit=0,empty=0,passed=0,noF=0;
    long long goals=0,multi=0,near=0,reveal=0,trade=0,roundzero=0,trapcap=0;
    long long firstAttack[4]{},played[K]{},kills[K]{},loss[K]{},used[K]{},seen[K]{};
    long long begins[K]{}; double winStart[K]{};
    long long hist[MAX+1]{}, botsN[10]{},scores[4]{};
    double botsW[10]{},win[4]{};
};
struct Choice{
    int j=-1,src=-1,dst=-1,h=-1;
    double best=-1e6;
    void test(double v,int target,int selfFruit,int rivalFruit,int handpos=-1){
        if(v>best){best=v;j=target;src=selfFruit;dst=rivalFruit;h=handpos;}
    }
};
struct Game{
    const Config &c;
    Stats &st;
    Dice rng;
    int pile[MAX]{},deckN=0,score[4]{},turn=0,first=-1;
    Player p[4]{};
    int side(int i)const{return c.team(i);}
    int n()const{return c.n();}
    bool rival(int i,int j)const{return side(i)!=side(j);}
    int otherBest(int i)const{
        int b=0;for(int j=0;j<n();j++)if(rival(i,j))b=max(b,score[side(j)]);return b;
    }
    bool draw(int i){
        if(!deckN)return false;
        int id=pile[--deckN];p[i].hand[p[i].n++]=id;st.seen[id]++;return true;
    }
    Card form(int i,int id)const{
        int bonus=(id==8||id==9)?(score[side(i)]<otherBest(i)):(id>=10&&p[i].nf==0);
        return {A[id]+bonus,B[id]+bonus,id};
    }
    void put(int i,int id){
        Player &a=p[i];assert(a.nf<3&&id>=0&&id<J);
        auto f=form(i,id);a.f[a.nf++]=f;
        st.played[id]++;st.fruit++;
        if(id==4||id==5)draw(i);
    }
    // Sem fruta no fim da colocação: a primeira fruta do monte entra. O resto sai do jogo.
    int place(int i){
        auto &a=p[i];int bot=a.bot,pos=-1; double best=-1e6;
        int replace=-1;
        if(a.nf==3){
            if(c.rescue<2)return -1;
            // Com o campo cheio, a troca usa a colocação. Prioriza a fruta mais gasta.
            for(int z=0;z<3;z++){
                if(c.rescue==3 && a.f[z].a>0)continue;
                if(replace<0||2*a.f[z].a+a.f[z].b<2*a.f[replace].a+a.f[replace].b)replace=z;
            }
            if(replace<0)return -1;
        }
        for(int h=0;h<a.n&&bot!=5;h++){
            int id=a.hand[h];if(id>=J)continue;
            Card f=form(i,id);
            double val=0;
            if(bot==7)val=f.a+f.b*.8+(f.a>=4&&f.b>=3?1.5:0);
            else if(bot==1)val=2*f.a+.45*f.b;
            else if(bot==2)val=2*f.b+.45*f.a;
            else if(bot)val=1.12*f.a+f.b+(id==4||id==5?(bot==6&&!(c.plan&1)?5:1.35):0)+(id==6||id==7?.45:0);
            val+=rng.noise()*.7;
            if(val>best){best=val;pos=h;}
        }
        if(pos>=0){
            if(replace>=0){
                auto q=a.f[replace],f=form(i,a.hand[pos]);
                if(q.a>0&&2*q.a+q.b>=2*f.a+f.b)return -1;
                a.remove(replace);st.trade++;
            }
            put(i,a.take(pos));return a.nf-1;
        }
        if(!a.nf){
            st.empty++;
            if(c.rescue){
                while(deckN){
                    int card=pile[--deckN];st.reveal++;
                    if(card<J){st.seen[card]++;put(i,card);return 0;}
                }
            }
        }
        return -1;
    }
    int strongest(int i,int skip)const{
        int v=0;for(int k=0;k<p[i].nf;k++)if(k!=skip)v=max(v,p[i].f[k].a);return v;
    }
    // Os bots veem o verso das geleias rivais. Nenhum lê cartas da mão alheia ou do monte.
    bool hidden(int j)const{return p[j].trap>=0;}
    Choice prep(int i,int skip){
        const auto &a=p[i];int bot=a.bot;
        Choice r;
        if(bot==5)return r;
        int maxA=strongest(i,skip),threat=0,low=9;
        for(int j=0;j<n();j++)if(rival(i,j)){
            threat=max(threat,strongest(j,-1));
            for(int k=0;k<p[j].nf;k++)low=min(low,p[j].f[k].b);
        }
        auto consider=[&](double v,int h,int j=-1,int f=-1,int k=-1){
            if(bot==0)v=1;
            if(v>0)r.test(v+rng.noise()*.4,j,f,k,h);
        };
        for(int h=0;h<a.n;h++){
            int x=a.hand[h];if(x<J)continue;
            if(x>=G){
                if(bot!=9&&!hidden(i))consider((bot==6&&(c.plan&2)?22:bot==4?15:bot==2?9:bot==1?3:6)+(x!=G?.4:0),h);
            }else if(x==14)consider(bot==6&&!(c.plan&4)?16:a.n<=2?6.8:3.6,h);
            else if(x>=D){
                for(int k=0;k<a.nf;k++){
                    auto q=a.f[k];int da=min(6-q.a,x==15?2:x==17?1:0),db=min(6-q.b,x==16?2:x==17?1:0);
                    double v=(bot==2?2:1)*db+(bot==1?2:1)*da;
                    if(da&&k!=skip&&q.a<=low&&q.a+da>low)v+=6;
                    if(db&&q.b<threat&&q.b+db>=threat)v+=bot==2?7:3;
                    if(v>0)consider(v+1,h,i,k);
                }
            }else{
                for(int j=0;j<n();j++)if(rival(i,j))for(int k=0;k<p[j].nf;k++){
                    Card q=p[j].f[k];double v=0;
                    if(x==12&&q.b>0){
                        v=1.+min(q.b,2)+(bot==1?2:0)+(q.b>=maxA&&maxA>max(0,q.b-2)?6:0);
                    }else if(x==13&&q.a>0)v=1.+q.a*.62+(bot==2?3:0);
                    if(v>0)consider(v+score[side(j)]*.12,h,j,-1,k);
                }
            }
        }
        return r;
    }
    void apply(int i,Choice r){
        if(r.h<0)return;
        int id=p[i].take(r.h);st.played[id]++;st.support++;
        if(id>=G){assert(!hidden(i));p[i].trap=id;}
        else if(id==14){draw(i);draw(i);}
        else if(id>=D){
            auto &f=p[i].f[r.src];f.a=clamp6(f.a+(id==15?2:id==17));f.b=clamp6(f.b+(id==16?2:id==17));
        }else{
            auto &f=p[r.j].f[r.dst];if(id==12)f.b=clamp6(f.b-2);else f.a=clamp6(f.a-2);
        }
    }
    Choice choose(int i,int skip){
        Choice r;int bot=p[i].bot;
        if(bot==5)return r;
        for(int j=0;j<n();j++)if(rival(i,j)){
            bool trap=bot!=8&&hidden(j);
            for(int x=0;x<p[i].nf;x++)if(x!=skip&&p[i].f[x].a>0){
                Card me=p[i].f[x];
                for(int y=0;y<p[j].nf;y++){
                    Card op=p[j].f[y];int d=me.a-op.b;
                    double v=d>0?10:d==0?2:-12;
                    if(bot==0)v=d>0?8:d==0?3:-4;
                    else if(bot==1)v+=d*.9;
                    else if(bot==2)v+=d*.55+op.a*.33-(trap&&d<=1?8:0);
                    else {
                        v+=.55*op.a-.33*op.b-.1*me.a;
                        v+=(bot==7?3.8:.57)*score[side(j)];
                        if(trap)v-=d>2?2.1:d==2?4:10;
                        if(d==0)v+=.48*op.b;
                        if(bot==7&&d>0)v+=.65*op.a+.3*d;
                    }
                    r.test(v+rng.noise()*.75,j,x,y);
                }
            }
        }
        if(r.j<0)return r;
        int d=p[i].f[r.src].a-p[r.j].f[r.dst].b;
        if(d<0&&rng.noise()>(bot==0?.22:bot==1?.07:.003))return {};
        if(d==0&&rng.noise()>(bot==2?.42:bot==0?.7:.90))return {};
        double avoid=bot==2?.62:.34;
        if(bot==6){
            if((c.plan&24)==8)avoid=0;
            if((c.plan&24)==16)avoid=.75;
            if((c.plan&24)==24)avoid=1;
        }
        if(bot>=2&&bot!=8&&hidden(r.j)&&d<=1&&rng.noise()<avoid)return {};
        return r;
    }
    void fight(int i,int x,int j,int y){
        assert(rival(i,j)&&p[i].f[x].a>0);
        Card &a=p[i].f[x],&b=p[j].f[y];
        st.atk++;if(first<0){first=i;st.firstAttack[i]++;}
        bool triggered=hidden(j);
        if(triggered){
            int id=p[j].trap;p[j].trap=-1;st.trap++;st.used[id]++;
            if(id==G)return;
            if(id==G+1)b.b=clamp6(b.b+2);
            if(id==G+2)a.a=clamp6(a.a-2);
        }
        int d=a.a-b.b;
        if(!d){a.a=0;b.b=0;st.tie++;return;}
        if(triggered&&d<0)st.trapcap++;
        int win=d>0?i:j,lose=d>0?j:i;
        auto &w=d>0?a:b;auto &l=d>0?b:a;
        int extra=(l.id==6||l.id==7)?2:0;
        (d>0?w.a:w.b)=clamp6(abs(d)-extra);
        score[side(win)]++;st.cap++;st.kills[w.id]++;st.loss[l.id]++;
        p[lose].remove(d>0?y:x);
    }
    void invariant()const{
        for(int i=0;i<n();i++){
            auto &q=p[i];
            assert(q.nf<=3&&q.nf>=0&&q.n>=0);
            assert(q.trap==-1||(q.trap>=G&&q.trap<K));
            for(int z=0;z<q.nf;z++){
                auto &v=q.f[z];assert(v.id>=0&&v.id<12&&v.a>=0&&v.a<=6&&v.b>=0&&v.b<=6);
            }
        }
    }
    int run(Dice &deckrng,const array<int,K> &counts,const array<int,4> &bots){
        int open[4][5]{};
        for(int k=0;k<K;k++)for(int z=0;z<counts[k];z++)pile[deckN++]=k;
        for(int z=deckN-1;z>0;z--)swap(pile[z],pile[deckrng.pick(z+1)]);
        for(int i=0;i<n();i++){
            p[i].bot=bots[i];bool fruit=false;
            for(int z=0;z<5;z++){draw(i);open[i][z]=p[i].hand[z];fruit|=open[i][z]<J;}
            st.noF+=!fruit;
        }
        bool hit=false;
        for(;;){
            int i=turn%n();turn++;
            if(!((turn==1&&(c.entry==3||c.entry==6||c.entry==7||c.entry==8))||
                 (c.entry==9&&turn<=2)))draw(i);
            int fresh=place(i);
            int skip=((c.entry==1||c.entry==10)?fresh:-1);
            if(!((turn==1&&(c.entry==4||c.entry==7))||(turn<=n()&&(c.entry==5||c.entry==8||c.entry==10))))apply(i,prep(i,skip));
            if(turn==1&&c.entry>=6&&c.entry<=8)draw(i);
            Choice r;
            if(!(c.entry>=2&&turn<=n()))r=choose(i,skip);
            if(r.j>=0)fight(i,r.src,r.j,r.dst);
            else st.passed++;
            #ifdef AUDIT
            invariant();
            #endif
            for(int k=0;k<c.sides();k++)hit|=score[k]>=c.goal;
            if(hit&&!c.finish)break;
            if(turn%n()==0&&(hit||!deckN))break;
            assert(turn<=c.size());
        }
        int best=*max_element(score,score+c.sides()),winners=0,second=0,winmask=0;
        for(int i=0;i<c.sides();i++){
            if(score[i]==best){winners++;winmask|=(1<<i);}
            else second=max(second,score[i]);
        }
        st.hist[turn]++;st.goals+=hit;st.multi+=winners>1;st.near+=winners>1||best-second<=1;
        st.t+=turn;st.roundzero+=first<0;
        for(int i=0;i<n();i++){
            int team=side(i),bot=p[i].bot;
            double credit=(score[team]==best?1./winners:0.);
            st.win[i]+=credit;st.scores[i]+=score[team];
            st.botsN[bot]++;st.botsW[bot]+=credit;
            for(auto id:open[i]){st.begins[id]++;st.winStart[id]+=credit;}
        }
        return winmask;
    }
};
void tests(){
    Config c{};c.mode=2;c.rescue=1;
    Stats s;Game g{c,s,{12345}};auto &a=g.p[0],&b=g.p[1];
    int cases=0;
    for(int x=1;x<=6;x++)for(int y=0;y<=6;y++)for(int trap:{-1,18,19,20}){
        a.nf=b.nf=1;b.trap=trap;a.f[0]={x,4,1};b.f[0]={3,y,2};
        int l=g.score[0],r=g.score[1];g.fight(0,0,1,0);
        assert(b.trap==-1);
        int u=max(0,x-2*(trap==20)),v=min(6,y+2*(trap==19));
        if(trap==18)assert(a.nf&&b.nf&&a.f[0].a==x&&b.f[0].b==y);
        else if(u==v)assert(a.nf&&b.nf&&!a.f[0].a&&!b.f[0].b&&a.f[0].b==4&&b.f[0].a==3);
        else if(u>v)assert(a.nf&&!b.nf&&a.f[0].a==u-v&&a.f[0].b==4);
        else assert(!a.nf&&b.nf&&b.f[0].b==v-u&&b.f[0].a==3);
        assert(g.score[0]==l+(trap!=18&&u>v)&&g.score[1]==r+(trap!=18&&u<v));cases++;
    }
    a.nf=b.nf=1;a.f[0]={4,5,0};b.f[0]={3,4,2};g.fight(1,0,0,0);
    assert(a.f[0].a==4&&a.f[0].b==2&&b.nf==0);
    b.nf=1;b.f[0]={1,3,0};g.fight(0,0,1,0);assert(a.f[0].a==1&&a.f[0].b==2&&b.nf==0);
    b.nf=1;b.f[0]={1,0,6};g.fight(0,0,1,0);assert(!a.f[0].a);
    assert(g.choose(0,-1).j==-1);a.f[0].a=6;
    b.nf=1;b.f[0]={1,2,0};assert(g.choose(0,0).j==-1);
    for(int z=18;z<=20;z++){b.trap=z;g.rng.x=111;assert(g.choose(0,-1).j==1);}
    c.mode=22;assert(g.side(0)==g.side(2)&&g.rival(0,1)&&g.rival(1,2)&&!g.rival(3,1));
    a.nf=0;a.n=0;g.deckN=2;g.pile[0]=1;g.pile[1]=19;g.place(0);assert(a.nf==1&&g.deckN==0&&a.f[0].id==1);
    a.nf=3;assert(g.place(0)==-1);a.nf=1;
    a.n=1;a.hand[0]=15;a.f[0].a=5;g.apply(0,{-1,0,-1,0});assert(a.f[0].a==6);
    // Controle de informação: frente da geleia e mão oculta não alteram a escolha.
    c.mode=2;a.bot=3;a.nf=2;a.f[0]={3,2,0};a.f[1]={4,5,2};b.nf=2;
    b.f[0]={4,3,0};b.f[1]={5,2,3};
    for(int state=0;state<500;state++){
        int pick=-2;
        for(int id=18;id<=20;id++){
            b.trap=id;b.n=1;b.hand[0]=id-13;g.rng.x=89131+state;
            auto choice=g.choose(0,-1);
            int code=choice.j<0?-1:choice.src*3+choice.dst;
            if(id==18)pick=code;
            assert(code==pick);
        }
    }
    cout<<"OK: 500 cenários de sigilo. "<<cases<<" confrontos + sequência 4/5, desgaste, espinhos, bloqueio de ataque, equipes, reposição e teto.\n";
}
string batch(Config c){
    Stats s;
    auto counts=c.deck();
    const int N=c.trials;assert(c.size()<=MAX-4&&c.size()>5*c.n());
    Dice seeds{c.seed};
    for(int z=0;z<N;z++){
        uint64_t key=(uint64_t(seeds())<<32);key|=seeds();
        Dice order{key^0x832813f461921c4bULL},players{key^0xc8dda208390ae7b1ULL};
        array<int,4> bots{};
        for(int i=0;i<c.n();i++){
            if(c.policy=="misto")bots[i]="0123467"[players.pick(7)]-'0';
            else if(c.policy=="iguais")bots[i]="0123467"[z%7]-'0';
            else bots[i]=c.policy[i%c.policy.size()]-'0';
        }
        Game g{c,s,{key^0xc568b4132048d1c1ULL}};
        g.run(order,counts,bots);
    }
    assert(s.atk+s.passed==s.t&&s.cap==accumulate(s.kills,s.kills+K,0LL));
    assert(s.cap==accumulate(s.loss,s.loss+K,0LL)&&s.cap+s.tie+s.used[G]==s.atk);
    assert(fabs(accumulate(s.win,s.win+c.sides(),0.)-N)<1e-4);
    auto pct=[&](double q){int cum=0;for(int j=1;j<=MAX;j++){cum+=s.hist[j];if(cum>=q*N)return j;}return 0;};
    auto inTime=[&](int sec){double ok=0;for(int j=1;j<=MAX;j++)if(60+sec*j>=600&&60+sec*j<=1800)ok+=s.hist[j];return ok/N;};
    ostringstream o;o.precision(10);
    o<<c.name<<','<<c.mode<<','<<c.goal<<','<<c.entry<<','<<c.finish<<','<<c.rescue<<','<<c.types<<','<<c.support;
    for(int z:c.count)o<<','<<z;
    o<<','<<N<<','<<c.seed<<','<<c.policy<<','<<s.t/double(N)<<','<<pct(.10)<<','<<pct(.50)<<','<<pct(.90)<<','<<inTime(30)<<','<<inTime(45)<<','<<inTime(60);
    for(double val:{s.goals/double(N),s.multi/double(N),s.near/double(N),s.noF/(double(N)*c.n()),s.empty/double(N),s.reveal/double(N),s.atk/double(N),s.cap/double(N),s.trap/double(N),s.support/double(N),s.fruit/double(N),s.tie/double(N),s.roundzero/double(N)})o<<','<<val;
    for(int i=0;i<4;i++)o<<','<<s.win[i]/N<<','<<s.scores[i]/double(N)<<','<<s.firstAttack[i]/double(N);
    for(int i=0;i<10;i++)o<<','<<s.botsN[i]<<','<<s.botsW[i]/max(1L,long(s.botsN[i]));
    for(int j=0;j<K;j++)o<<','<<s.played[j]<<','<<s.kills[j]<<','<<s.loss[j]<<','<<s.used[j]<<','<<s.seen[j]<<','<<s.begins[j]<<','<<s.winStart[j]/max(1L,long(s.begins[j]));
    for(int j=1;j<=MAX;j++)o<<','<<s.hist[j];
    o<<','<<c.plan<<','<<c.mix<<','<<s.trade/double(N)<<','<<s.trapcap/double(N);
    return o.str();
}
int main(int argc,char**argv){
    if(argc>1&&string(argv[1])=="test"){tests();return 0;}
    string row;vector<Config> configs;
    while(getline(cin,row)){
        if(row.empty()||row[0]=='#')continue;
        Config c;istringstream r(row);
        if(!(r>>c.name>>c.mode>>c.goal>>c.entry>>c.finish>>c.rescue>>c.types>>c.support>>c.count[0]>>c.count[1]>>c.count[2]>>c.count[3]>>c.trials>>c.seed>>c.policy))return 1;
        r>>c.mix>>c.plan;
        if((c.mode!=2&&c.mode!=3&&c.mode!=4&&c.mode!=22)||c.size()>MAX-4||
           c.size()<=5*c.n()||c.types<1||c.types>12||c.support<1||c.support>3||
           *min_element(c.count,c.count+4)<0||c.goal<1||c.trials<1||!c.seed||
           c.entry<0||c.entry>10||c.rescue<0||c.rescue>3||c.mix<0||
           (c.policy!="misto"&&c.policy!="iguais"&&c.policy.find_first_not_of("0123456789")!=string::npos))
            throw runtime_error("Cenário inválido: "+row);
        configs.push_back(c);
    }
    cout<<"teste,modo,meta,entrada,fim,garantia,tiposF,tiposA,frutas,sucos,doces,geleias,n,semente,perfil,turnos,p10,p50,p90,tempo30,tempo45,tempo60,metaAtingida,empate,apertado,maoSemFruta,campoVazio,reveladas,ataques,capturas,armadilhas,apoios,entradas,igualdade,semCombate";
    for(int i=0;i<4;i++)cout<<",v"<<i<<",pts"<<i<<",atacaPrimeiro"<<i;
    for(int i=0;i<10;i++)cout<<",nBot"<<i<<",vBot"<<i;
    for(int i=0;i<K;i++)for(string key:{"jogou","ganhou","perdeu","ativou","viu","inicio","vInicio"})cout<<','<<key<<i;
    for(int i=1;i<=MAX;i++)cout<<",t"<<i;
    cout<<",plano,mix,trocas,capturaComGeleia\n";
    vector<string> output(configs.size());
    #pragma omp parallel for schedule(dynamic)
    for(int j=0;j<(int)configs.size();j++)output[j]=batch(configs[j]);
    for(auto& t:output)cout<<t<<"\n";
}
