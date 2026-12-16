/* DuO : lecture du sommeil envoyé par le Raccourci iPhone (échantillons « Analyse du sommeil » de Santé).
   Utilisé par la coquille (synchro : nuit envoyée automatiquement chaque matin) et par Data (coller à la main).
   Format attendu, une ligne par échantillon : Valeur;Date de début;Date de fin (français ou anglais). */
(()=>{
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const MOIS={janv:0,jan:0,fevr:1,févr:1,fev:1,fév:1,feb:1,mars:2,mar:2,avr:3,apr:3,mai:4,may:4,juin:5,jun:5,juil:6,jul:6,aout:7,août:7,aug:7,sept:8,sep:8,oct:9,nov:10,dec:11,déc:11};
function hDates(line){const out=[];let m;
 const rI=/(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?\s*(Z|[+-]\d{2}:?\d{2})?/g;
 while((m=rI.exec(line)))out.push([m.index,m[7]?new Date(m[0].replace(' ','T').replace(/([+-]\d{2})(\d{2})$/,'$1:$2')):new Date(+m[1],m[2]-1,+m[3],+m[4],+m[5])]);
 if(out.length)return out;
 const rF=/(\d{1,2})\s+([a-zéû]+)\.?\s+(\d{4})(?:\s*,|\s+à)?\s+(\d{1,2})\s*[:h]\s*(\d{2})/gi;
 while((m=rF.exec(line))){const k=Object.keys(MOIS).find(x=>m[2].toLowerCase().startsWith(x));if(k!=null)out.push([m.index,new Date(+m[3],MOIS[k],+m[1],+m[4],+m[5])])}
 if(out.length)return out;
 const rE=/([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})(?:\s*,|\s+at)?\s+(\d{1,2}):(\d{2})\s*([AP]M)?/gi;
 while((m=rE.exec(line))){const k=m[1].toLowerCase();if(MOIS[k]==null)continue;let h=+m[4];if(m[6]){h=h%12+(m[6].toUpperCase()==='PM'?12:0)}out.push([m.index,new Date(+m[3],MOIS[k],+m[2],h,+m[5])])}
 if(out.length)return out;
 const rS=/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s*,|\s+à)?\s+(\d{1,2})[:h](\d{2})/g;
 while((m=rS.exec(line)))out.push([m.index,new Date(+m[3],m[2]-1,+m[1],+m[4],+m[5])]);
 return out}
function hKind(t){t=t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').trim();
 if(/^[0-5]$/.test(t))return['ib','li','aw','li','de','re'][+t];
 if(/au lit|in ?bed/.test(t))return'ib';if(/eveil|awake|reveil/.test(t))return'aw';if(/profond|deep/.test(t))return'de';
 if(/paradox|\brem\b/.test(t))return're';if(/essentiel|core|leger|light/.test(t))return'li';if(/endormi|asleep|sommeil|sleep|non sp|unspec/.test(t))return'as';return null}
/* texte du Raccourci -> nuit au format DuO (minutes depuis minuit du jour du réveil) */
function parseHealth(txt){const seg=[];
 String(txt||'').split(/\r?\n|##|(?=\b(?:Au lit|In Bed|Endormi|Asleep|Éveillé|Awake|Essentiel|Core|Profond|Deep|Paradoxal|Sommeil paradoxal|REM)\s*[;|,\t])/i).forEach(l=>{const ds=hDates(l);if(ds.length<2)return;
  const k=hKind(l.slice(0,ds[0][0]).replace(/[;|,\t]+/g,' '))||hKind(l.slice(ds[1][0]).replace(/^[^;|\t]*[;|\t]/,'').replace(/[;|,\t]+/g,' '));
  const a=ds[0][1],b=ds[1][1];if(!k||isNaN(a)||isNaN(b)||b<=a)return;seg.push([+a,+b,k])});
 if(!seg.length)return null;
 seg.sort((x,y)=>x[1]-y[1]);let cs=seg[seg.length-1][0],ce=seg[seg.length-1][1];
 for(let i=seg.length-1;i>=0;i--){if(seg[i][1]>=cs-120*6e4){cs=Math.min(cs,seg[i][0])}}
 const ns=seg.filter(x=>x[1]>=cs&&x[0]<=ce),t0=Math.min(...ns.map(x=>x[0])),t1=Math.max(...ns.map(x=>x[1])),N=Math.round((t1-t0)/6e4);
 if(N<60||N>20*60)return null;
 const PRI={ib:0,as:1,li:2,re:3,de:3,aw:5},tl=new Array(N).fill(null);
 ns.forEach(([a,b,k])=>{for(let i=Math.max(0,Math.round((a-t0)/6e4));i<Math.min(N,Math.round((b-t0)/6e4));i++)if(tl[i]==null||PRI[k]>PRI[tl[i]])tl[i]=k});
 const sleep=k=>k==='as'||k==='li'||k==='de'||k==='re',f=tl.findIndex(sleep);
 const wk0=new Date(t1),day=new Date(wk0.getFullYear(),wk0.getMonth(),wk0.getDate()),bed=Math.round((t0-day)/6e4),wake=Math.round((t1-day)/6e4);
 if(f<0)return{d:iso(day),bed,wake,lat:null,wk:null,st:null,est:true,src:'sante'};
 const c={aw:0,li:0,de:0,re:0,as:0};let wk=0,run=0;
 for(let i=f;i<N;i++){const k=tl[i];if(sleep(k)){c[k]++;if(run>=5)wk++;run=0}else{c.aw++;run++}}
 const lat=f,staged=c.de+c.re>0,asl=c.li+c.de+c.re+c.as;
 const st=staged?{aw:c.aw,li:c.li+c.as,de:c.de,re:c.re}:estSt(asl+c.aw,c.aw);
 return{d:iso(day),bed,wake,lat,wk,st,est:!staged,src:'sante'}}
/* phases moyennes d'un adulte quand rien ne les mesure : profond ~17 %, paradoxal ~22 % */
function estSt(tot,aw){const a=Math.max(0,tot-aw),de=Math.round(a*.17),re=Math.round(a*.22);return{aw,li:a-de-re,de,re}}
const AWK=[3,8,15,25];
/* complète une nuit lue dans Santé : si Santé n'a que le temps au lit, endormissement et réveils sont estimés */
function complete(n,past){if(!n)return null;const p=(past||[]).slice(-14);
 if(n.lat==null)n.lat=p.length?Math.round(p.reduce((a,x)=>a+(+x.lat||0),0)/p.length):15;
 if(n.wk==null)n.wk=1;if(!n.st)n.st=estSt(n.wake-n.bed-n.lat,AWK[Math.min(3,n.wk)]);n.est=n.est!==false;return n}
/* range la nuit dans duo-sommeil (case « me ») ; une nuit corrigée à la main n'est jamais écrasée */
function store(n,obj){obj=obj||{};obj.me=obj.me||[];obj.bro=obj.bro||[];const ex=obj.me.find(x=>x.d===n.d);
 if(ex&&ex.src==='main')return false;if(ex&&JSON.stringify(ex)===JSON.stringify(n))return false;
 obj.me=obj.me.filter(x=>x.d!==n.d).concat([n]).sort((a,b)=>a.d.localeCompare(b.d)).slice(-120);return obj}
/* pas du jour envoyés par le Raccourci : p = total (texte, format du téléphone), t = heure d'envoi ISO */
function steps(p,t){const n=Math.round(parseFloat(String(p||'').replace(/[\s\u00a0\u202f]/g,'').replace(',','.')));
 const m=/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/.exec(String(t||''));if(!m||!isFinite(n)||n<0||n>150000)return null;return{d:m[1],n,h:m[2]+':'+m[3]}}
/* range les pas dans duo-pas (case « me ») : une valeur par jour, la plus récente ; jamais en dessous d'un total déjà reçu */
function storeSteps(x,obj){obj=obj||{};obj.me=obj.me||[];obj.bro=obj.bro||[];const old=obj.me.filter(e=>e[0]===x.d),best=Math.max(0,...old.map(e=>+e[1]||0));
 if(old.length===1&&old[0][1]===x.n)return false;const n=Math.max(best,x.n);
 obj.me=obj.me.filter(e=>e[0]!==x.d).concat([[x.d,n,x.h]]).sort((a,b)=>a[0].localeCompare(b[0])).slice(-400);return obj}
window.DuoSante={parse:parseHealth,estSt,complete,store,steps,storeSteps,AWK};
})();
