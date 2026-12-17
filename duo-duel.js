/* DuO : règles du duel entre les deux membres d'un duo (calcul seul, sans réseau).
   Lu par la coquille (qui fait avancer le duel et l'envoie au serveur) et par l'Accueil (affichage).
   Règles : un seul duel à la fois ; il reste ouvert jusqu'à ce que l'un des deux atteigne l'objectif ;
   le premier qui l'atteint gagne les points ; personne en 30 jours : −20 pts chacun et nouveau défi.
   Objectif calé sur votre niveau moyen des 4 dernières semaines, faisable en 2 à 3 semaines par le moins avancé. */
(()=>{
/* les deux comptes du duo de ce téléphone (duo-equipes.js) */
const E=window.DuoEquipe,DAYS=30,FAIL=-20;
const PEOPLE=new Proxy([],{get:(t,k)=>{const a=E.people();const v=a[k];return typeof v==='function'?v.bind(a):v}});
const NAME=new Proxy({},{get:(t,p)=>E.of(p)?E.name(p):undefined});
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const pd=s=>new Date(s+'T12:00');
const addD=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return iso(d)};
const today=()=>iso(new Date());
const ls=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};
const self=()=>E.self();
/* sur ce téléphone, « me » = le propriétaire, « bro » = l'autre */
const slot=p=>p===self()?'me':'bro';
const other=p=>E.other(p);

/* ---------- données par personne, jour par jour ---------- */
function stepsBy(p){const P=ls('duo-pas'),a=P&&P[slot(p)]||[],by={};a.forEach(([d,n])=>{by[d]=Math.max(by[d]||0,+n||0)});return by}
/* t0 : début exact du duel ; une séance finie avant, le jour même, ne compte pas */
function sessionsBy(p,t0){const H=ls('duo-hist'),a=H&&H[slot(p)]||[],by={};a.forEach(s=>{if(t0&&s.at&&s.at<t0)return;by[s.d]=(by[s.d]||0)+1});return by}
function weights(p){const P=ls('duo-poids'),a=P&&P[slot(p)]||[];return a.filter(x=>x[2]==='jeun'||x[2]==='toilettes').map(x=>[x[0],+x[1]]).sort((a,b)=>a[0].localeCompare(b[0]))}
const GOALS={masse:[300,2],seche:[-450,2.2],recompo:[0,2]};
function prof(p){const D=ls('duo-diet-v3');return D&&D.prof&&D.prof[slot(p)]||null}
function dir(p){const g=(prof(p)||{}).goal;return g==='seche'?-1:g==='masse'?1:0}
/* journée de macros parfaite : calories à ±10 %, protéines ≥ 95 %, glucides et lipides à ±20 % de l'objectif du jour
   (l'objectif du jour = celui affiché dans Diet, quota de la semaine compris) */
function macroTargets(pr,d,s){if(window.DuoScience){const P=window.DuoScience.plan(s||'me',{pr,date:d});return{k:P.k,p:P.p,g:P.g,l:P.l}}const bmr=10*pr.kg+6.25*pr.cm-5*pr.age+(pr.sex==='h'?5:-161),[dk,pk]=GOALS[pr.goal]||GOALS.recompo,k=Math.round((bmr*(pr.act||1.55)+dk)/50)*50,pp=Math.round(pr.kg*pk/5)*5,l=Math.round(pr.kg*.9/5)*5,g=Math.max(0,Math.round((k-pp*4-l*9)/4/5)*5);return{k,p:pp,g,l}}
function dayTot(v){const t={k:0,p:0,g:0,l:0};if(v)Object.values(v.m||{}).flat().forEach(x=>{for(const n in t)t[n]+=+x[n]||0});return t}
/* même calcul que Diet : les écarts des jours déjà passés de la semaine sont lissés sur les jours restants (±15 % au plus) */
function dayTarget(pr,days,d,sl){const T=macroTargets(pr,d,sl);if(pr.wk===false)return T;
 const s=pd(d);s.setDate(s.getDate()-(s.getDay()+6)%7);let gap=0,idx=0;
 for(let i=0;i<7;i++){const x=new Date(s);x.setDate(s.getDate()+i);const ky=iso(x);if(ky===d){idx=i;break}const t=dayTot(days[ky]);if(t.k>0)gap+=t.k-T.k}
 let adj=Math.max(-T.k*.15,Math.min(T.k*.15,-gap/(7-idx)));adj=Math.abs(adj)<50?0:Math.round(adj/10)*10;if(!adj)return T;
 const kg=T.g*4,kl=T.l*9,sh=(kg+kl)||1;return{k:T.k+adj,p:T.p,g:Math.max(0,Math.round(T.g+adj*kg/sh/4)),l:Math.max(0,Math.round(T.l+adj*kl/sh/9))}}
function perfectBy(p){const D=ls('duo-diet-v3'),s=slot(p),days=D&&D.days&&D.days[s]||{},pr=prof(p),by={};if(!pr)return by;
 for(const d in days){const t=dayTot(days[d]),T=dayTarget(pr,days,d,s);
  if(!t.k)continue;const ok=Math.abs(t.k-T.k)<=T.k*.1&&t.p>=T.p*.95&&Math.abs(t.g-T.g)<=T.g*.2+5&&Math.abs(t.l-T.l)<=T.l*.2+3;by[d]=ok?1:0}
 return by}

/* ---------- les 4 types de duel ---------- */
const KINDS={
 pas:{title:g=>`Premier à ${fmt(g)} pas`,unit:'pas',short:'pas',pts:20,
  daily:p=>stepsBy(p),has:p=>Object.keys(stepsBy(p)).some(d=>d>=addD(today(),-10))},
 seances:{title:g=>`Premier à ${g} séances`,unit:'séances',one:'séance',short:'séances',pts:25,
  daily:p=>sessionsBy(p),has:()=>true},
 macros:{title:g=>`Premier à ${g} jours de macros parfaites`,unit:'jours',one:'jour',short:'jours parfaits',pts:25,
  daily:p=>perfectBy(p),has:p=>{const b=perfectBy(p);return Object.keys(b).filter(d=>d>=addD(today(),-10)).length>=3}},
 kg:{title:g=>`Premier à ${dec(g)} kg vers son objectif`,unit:'kg',short:'kg',pts:30,
  daily:null,has:p=>dir(p)!==0&&weights(p).filter(x=>x[0]>=addD(today(),-14)).length>=2}
};
const fmt=n=>Math.round(n).toLocaleString('fr-FR').replace(/ | /g,' ');
const dec=n=>(Math.round(n*10)/10).toString().replace('.',',');

/* progression d'une personne depuis le début du duel, et le jour où l'objectif a été atteint */
function kgProgress(p,start,upTo,goal){const w=weights(p),d=dir(p);if(!d)return{v:0,at:null};
 const before=w.filter(x=>x[0]<start),base=before.length?before.slice(-3).reduce((a,x)=>a+x[1],0)/Math.min(3,before.length):(w[0]||[0,0])[1];
 if(!w.length)return{v:0,at:null};
 /* moyenne glissante des 3 dernières pesées : une seule pesée basse ne fait pas gagner */
 const after=w.filter(x=>x[0]>=start&&x[0]<=upTo);let v=0,at=null;
 after.forEach((x,i)=>{const win=after.slice(Math.max(0,i-2),i+1),m=win.reduce((a,y)=>a+y[1],0)/win.length,pv=Math.max(0,(m-base)*d);v=pv;if(at==null&&pv>=goal)at=x[0]});
 return{v:Math.round(v*10)/10,at}}
function progress(duel,p,upTo=today()){if(!duel)return{v:0,at:null};
 if(duel.kind==='kg')return kgProgress(p,duel.start,upTo,duel.goal);
 const by=duel.kind==='seances'?sessionsBy(p,duel.t0):KINDS[duel.kind].daily(p);let v=0,at=null;Object.keys(by).sort().forEach(d=>{if(d<duel.start||d>upTo)return;v+=by[d];if(at==null&&v>=duel.goal)at=d});
 return{v,at}}

/* ---------- objectif calé sur les 4 dernières semaines ---------- */
const round=(v,s)=>Math.max(s,Math.round(v/s)*s);
function calibrate(kind){const t=today(),from=addD(t,-28),per=PEOPLE.map(p=>{
  if(kind==='kg'){const w=weights(p).filter(x=>x[0]>=from);if(w.length<2)return null;return Math.max(0,(w[w.length-1][1]-w[0][1])*dir(p))/Math.max(7,(pd(w[w.length-1][0])-pd(w[0][0]))/864e5)}
  const by=KINDS[kind].daily(p),ds=Object.keys(by).filter(d=>d>=from&&d<t);if(!ds.length)return null;
  const first=ds.sort()[0],span=Math.max(7,(pd(t)-pd(first))/864e5);return ds.reduce((a,d)=>a+by[d],0)/span});
 /* quelqu'un sans historique compte pour un rythme de débutant */
 const DEF={pas:7000,seances:3/7,macros:.25,kg:.25/7},weak=Math.min(...per.map(x=>x==null?DEF[kind]:x));
 /* 2 semaines au rythme du moins avancé : faisable pour lui en 2 à 3 semaines */
 if(kind==='pas')return Math.min(250000,round(weak*14,5000));
 if(kind==='seances')return Math.min(12,Math.max(3,Math.round(weak*14)));
 if(kind==='macros')return Math.min(10,Math.max(2,Math.round(weak*14)));
 return Math.min(1.5,Math.max(.5,Math.round(Math.max(weak,.2/7)*14*2)/2))}
function pick(last){const ok=Object.keys(KINDS).filter(k=>PEOPLE.every(p=>KINDS[k].has(p)));
 const order=['seances','pas','macros','kg'],i=Math.max(-1,order.indexOf(last&&last.kind));
 for(let j=1;j<=order.length;j++){const k=order[(i+j)%order.length];if(ok.includes(k))return k}return 'seances'}
function create(last,start=today()){const kind=pick(last),goal=calibrate(kind),K=KINDS[kind];
 return{id:start+'-'+kind+'-'+Math.random().toString(36).slice(2,6),kind,goal,title:K.title(goal),pts:K.pts+(kind==='pas'&&goal>=150000?5:0),start,end:addD(start,DAYS-1),status:'on',t0:start===today()?Date.now():0}}

/* ---------- arbitrage : gagnant, ou échec au bout de 30 jours ---------- */
function judge(duel,now=today()){if(!duel||duel.status!=='on')return null;const upTo=now<duel.end?now:duel.end;
 const r=Object.fromEntries(PEOPLE.map(p=>[p,progress(duel,p,upTo)]));
 const won=PEOPLE.filter(p=>r[p].at);
 if(won.length){won.sort((a,b)=>r[a].at.localeCompare(r[b].at)||r[b].v-r[a].v);const w=won[0];
  /* même jour et même score : chacun prend les points */
  const tie=won.length===2&&r[won[0]].at===r[won[1]].at&&r[won[0]].v===r[won[1]].v;
  return{...duel,status:'won',winner:tie?'both':w,at:r[w].at,score:Object.fromEntries(PEOPLE.map(p=>[p,r[p].v]))}}
 if(now>duel.end)return{...duel,status:'expired',winner:null,at:duel.end,score:Object.fromEntries(PEOPLE.map(p=>[p,r[p].v]))};
 return null}
/* points gagnés ou perdus par une personne dans un duel terminé */
function delta(d,p){if(d.status==='expired')return FAIL;if(d.winner===p||d.winner==='both')return d.pts;return 0}
/* les duels terminés vus depuis une case (me/bro) : lu par Data pour le rank */
function ledgerFor(s){const L=ls('duo-duels')||[],p=s==='me'?self():other(self());return L.map(d=>({d:d.at||d.end,delta:delta(d,p),duel:d,won:d.winner===p||d.winner==='both'})).filter(e=>e.delta)}

window.DuoDuel={PEOPLE,NAME,KINDS,DAYS,FAIL,iso,addD,today,self,slot,other,progress,calibrate,create,judge,delta,ledgerFor,macroTargets,dayTarget,perfectBy,fmt,dec};
})();
