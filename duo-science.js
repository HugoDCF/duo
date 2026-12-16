/* DuO : calculs scientifiques partagés (sans réseau). Lu par la coquille, l'Accueil, Diet et Data,
   pour que tout le monde ait les mêmes objectifs.

   Objectifs du jour (Diet, duel « macros parfaites », prédictions) :
   - dépense de base : Mifflin-St Jeor, moyennée avec Katch-McArdle quand le % de gras est mesuré (mensurations) ;
   - dépense du quotidien : vrais pas (Santé, 14 derniers jours) sinon l'activité du bilan physique ;
     ≈ 0,00055 kcal par kg et par pas ; muscu ≈ 2,5 kcal/kg par heure de séance ; + 10 % de digestion (TEF) ;
   - calories qui s'ajustent toutes seules : chaque lundi, la dépense réelle des 4 semaines passées
     (apports notés dans Diet − variation de la tendance du poids × 7 700 kcal/kg) remplace peu à peu la formule ;
   - rythme selon l'objectif, l'ancienneté et le % de gras (en % du poids par semaine) ;
   - protéines sur la masse maigre (2,3 à 2,6 g/kg de masse maigre, au moins 1,6 g/kg de poids) ;
   - fibres 14 g / 1 000 kcal ; eau 35 ml/kg + 0,5 L les jours de séance.
   Le calcul ne prend que les semaines finies : il ne bouge pas en cours de semaine. */
(()=>{
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const pd=s=>new Date(s+'T12:00');
const addD=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return iso(d)};
const monday=s=>{const d=pd(s);d.setDate(d.getDate()-(d.getDay()+6)%7);return iso(d)};
const ls=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
const r5=v=>Math.round(v/5)*5,r50=v=>Math.round(v/50)*50;

const GOAL={masse:{n:'Prise de masse',pk:2.3},seche:{n:'Sèche',pk:2.6},recompo:{n:'Recompo',pk:2.5}};
/* activité du bilan physique → pas équivalents par jour */
const NEAT_STEPS=[[1.2,4000],[1.3,7000],[1.42,10000],[1.55,14000]];
const neatSteps=n=>{let b=NEAT_STEPS[0];for(const x of NEAT_STEPS)if(Math.abs(x[0]-n)<Math.abs(b[0]-n))b=x;return b[1]};

/* ---------- corps ---------- */
const navy=(m,cm)=>m&&m.taille&&m.cou&&m.taille>m.cou?495/(1.0324-.19077*Math.log10(m.taille-m.cou)+.15456*Math.log10(cm))-450:null;
/* la dernière mesure d'avant la semaine ; s'il n'y en a pas encore (premier bilan cette semaine), la toute première : Diet et le bilan donnent alors les mêmes chiffres */
function lastMens(slot,before){const M=ls('duo-mens'),all=(M&&M[slot]||[]).filter(m=>m.taille&&m.cou).sort((x,y)=>x.d.localeCompare(y.d)),a=all.filter(m=>!before||m.d<before);return a[a.length-1]||all[0]||null}
/* % de gras : mesuré (US Navy, hommes) sinon estimé par l'IMC (Deurenberg 1991) */
function bodyFat(pr,slot,before){const cm=pr.cm||178,m=(pr.sex||'h')==='h'?lastMens(slot,before):null,b=navy(m,cm);
 if(b!=null&&b>3&&b<55)return{bf:b,measured:true};
 const bmi=pr.kg/((cm/100)**2);return{bf:clamp(1.2*bmi+.23*(pr.age||25)-10.8*((pr.sex||'h')==='h'?1:0)-5.4,6,45),measured:false}}
const yearsTraining=pr=>pr.since?Math.max(0,(Date.now()-pd(pr.since))/864e5/365):(pr.ty??0);

/* ---------- données jour par jour (semaines finies seulement) ---------- */
function dailyWeights(slot){const P=ls('duo-poids'),a=(P&&P[slot]||[]),by={};a.forEach(([d,kg,t])=>{t=t||'jeun';if(t==='jeun'||t==='toilettes')by[d]=+kg});
 return Object.keys(by).sort().map(d=>[d,by[d]])}
/* tendance lissée (même lissage que Data) */
function trendTo(slot,before){let t=null;return dailyWeights(slot).filter(x=>x[0]<before).map(([d,kg])=>{t=t==null?kg:t+.15*(kg-t);return[d,t]})}
function linSlope(pts){const n=pts.length;if(n<2)return 0;const mx=avg(pts.map(p=>p[0])),my=avg(pts.map(p=>p[1]));let a=0,b=0;for(const[x,y]of pts){a+=(x-mx)*(y-my);b+=(x-mx)**2}return b?a/b:0}
function intake(slot,from,before){const D=ls('duo-diet-v3'),days=D&&D.days&&D.days[slot]||{},out=[];
 for(const d in days){if(d<from||d>=before||days[d].sick)continue;const k=Object.values(days[d].m||{}).flat().reduce((a,x)=>a+(+x.k||0),0);if(k>800)out.push([d,k])}return out}
function stepsAvg(slot,before){const P=ls('duo-pas'),by={};(P&&P[slot]||[]).forEach(([d,n])=>{if(d<before&&d>=addD(before,-14))by[d]=Math.max(by[d]||0,+n||0)});
 const v=Object.values(by).filter(n=>n>500);return v.length>=5?avg(v):null}
function sessionsPerWeek(slot,before,pr){const H=ls('duo-hist'),a=(H&&H[slot]||[]).map(s=>s.d).sort();if(!a.length||a[0]>addD(before,-14))return pr.spw||(pr.act>=1.725?6:pr.act>=1.55?4:3);
 const from=a[0]>addD(before,-28)?a[0]:addD(before,-28),wk=Math.max(1,(pd(before)-pd(from))/864e5/7);return a.filter(d=>d>=from&&d<before).length/wk}
let sessC=null;function sessionOn(slot,d){const raw=localStorage.getItem('duo-hist')||'';if(!sessC||sessC.raw!==raw){let H=null;try{H=JSON.parse(raw||'null')}catch(e){}sessC={raw,set:{me:new Set((H&&H.me||[]).map(s=>s.d)),bro:new Set((H&&H.bro||[]).map(s=>s.d))}}}return sessC.set[slot]?.has(d)||false}

/* ---------- dépense ---------- */
function formulaTDEE(pr,slot,before){const kg=pr.kg,cm=pr.cm||178,age=pr.age||25,h=(pr.sex||'h')==='h';
 const mif=10*kg+6.25*cm-5*age+(h?5:-161),bf=bodyFat(pr,slot,before),lbm=kg*(1-bf.bf/100),bmr=bf.measured?(mif+370+21.6*lbm)/2:mif;
 const st=stepsAvg(slot,before),steps=st??(pr.neat!=null?neatSteps(pr.neat):null);
 if(steps==null)return{k:bmr*(pr.act||1.55),bmr,steps:null,src:'act'};
 const spw=sessionsPerWeek(slot,before,pr),k=(bmr*1.15+.00055*kg*steps+spw*2.5*kg/7)*1.1;
 return{k,bmr,steps:Math.round(steps),realSteps:st!=null,spw,src:'formule'}}
/* dépense réelle : apports − stockage (variation de la tendance du poids) */
function observedTDEE(slot,before){const from=addD(before,-28),it=intake(slot,from,before);if(it.length<10)return null;
 const tr=trendTo(slot,before).filter(x=>x[0]>=from);if(tr.length<6||(pd(tr[tr.length-1][0])-pd(tr[0][0]))/864e5<14)return null;
 const t0=pd(from),slope=linSlope(tr.map(([d,kg])=>[(pd(d)-t0)/864e5,kg]));
 return{k:avg(it.map(x=>x[1]))-slope*7700,days:it.length,slope}}

/* ---------- rythme ---------- */
function rateOf(pr,bf,ty){const g=pr.goal||'recompo';
 if(g==='masse'){let r=ty<1?(bf<15?.5:bf<20?.35:.25):ty<3?.25:.15;if(bf>=20)r=Math.min(r,.25);return r}
 if(g==='seche')return-(bf>=25?1:bf>=18?.75:.5);return 0}

/* ---------- plan du jour ---------- */
const memo=new Map();
function plan(slot,opt={}){const d=opt.date||iso(new Date()),before=monday(d);
 let pr;if(opt.pr)pr={...opt.pr};else{const D=ls('duo-diet-v3');pr={...(D&&D.prof&&D.prof[slot]||{})}}
 if(!pr.kg)pr.kg=70;
 const key=slot+'|'+before+'|'+JSON.stringify([pr.kg,pr.cm,pr.age,pr.sex,pr.goal,pr.act,pr.neat,pr.spw,pr.since])+'|'+(opt.bf||'')+'|'+['duo-sync-v','duo-poids','duo-mens','duo-pas','duo-hist','duo-diet-v3'].map(k=>(localStorage.getItem(k)||'').length).join(',');
 let base=memo.get(key);
 if(!base){
  /* poids de référence : tendance à la fin de la semaine passée, sinon celui du profil */
  const tr=trendTo(slot,before),kg=tr.length&&tr[tr.length-1][0]>=addD(before,-14)?tr[tr.length-1][1]:pr.kg,P2={...pr,kg};
  const F=formulaTDEE(P2,slot,before),O=observedTDEE(slot,before),wt=O?clamp((O.days-7)/21,0,.85):0;
  let tdee=O?F.k*(1-wt)+clamp(O.k,F.k*.75,F.k*1.25)*wt:F.k;
  const bf=opt.bf!=null?{bf:opt.bf,measured:true}:bodyFat(P2,slot,before),ty=yearsTraining(pr),rate=rateOf(P2,bf.bf,ty),perWeek=rate/100*kg;
  let adj=perWeek*(perWeek>0?5500:7700)/7;adj=perWeek>0?Math.min(adj,500):Math.max(adj,-tdee*.25);
  const k=r50(tdee+adj),lean=kg*(1-bf.bf/100),p=r5(Math.max(lean*(GOAL[pr.goal]||GOAL.recompo).pk,kg*1.6)),l=r5(Math.max(kg*.8,k*.25/9));
  base={k,p,l,g:Math.max(0,r5((k-p*4-l*9)/4)),f:Math.round(k/1000*14),kg,tdee:Math.round(tdee/10)*10,F,O,wt,bf:bf.bf,bfMeasured:bf.measured,lean,rate,perWeek,adj:Math.round(adj),ty,week:before};
  if(memo.size>200)memo.clear();memo.set(key,base)}
 const w=Math.round((base.kg*.035+(sessionOn(slot,d)?.5:0))*4)/4;
 return{...base,w}}

/* ---------- force relative : DOTS (comparer deux personnes de poids différents) ---------- */
const DOTS={h:[-307.75076,24.0900756,-.1918759221,.0007391293,-.000001093],f:[-57.96288,13.6175032,-.1126655495,.0005158568,-.0000010706]};
function dots(bw,sex){const c=DOTS[sex==='f'?'f':'h'],b=clamp(bw,40,210);return 500/(c[0]+c[1]*b+c[2]*b*b+c[3]*b**3+c[4]*b**4)}

window.DuoScience={iso,addD,monday,GOAL,navy,bodyFat,yearsTraining,formulaTDEE,observedTDEE,rateOf,plan,dots,neatSteps};
})();
