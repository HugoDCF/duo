/* DuO : synchro entre les deux téléphones d'un duo (serveur commun Firebase).
   Plusieurs duos peuvent utiliser l'app (duo-equipes.js) : chacun ne voit que son pote et son propre duel.
   Construit en un seul fichier ../../duo-sync.js (voir README.md de ce dossier).

   Principe :
   - chaque page garde ses données dans le téléphone (localStorage), rangées en deux cases :
     « me » = le propriétaire du téléphone, « bro » = l'autre ;
   - la coquille de l'app (index.html) charge ce fichier : il envoie la case « me » sur le serveur
     dès qu'elle change, et remplit la case « bro » avec ce que l'autre a envoyé ;
   - chacun n'écrit que ses propres données ; une séance notée pour l'autre (séance à deux)
     part dans sa « boîte aux lettres » et c'est son téléphone qui l'ajoute à son historique ;
   - le duel (un seul à la fois) et la liste des duels finis sont communs aux deux. */
import {initializeApp} from 'firebase/app';
import {initializeAuth,indexedDBLocalPersistence,browserLocalPersistence,signInWithEmailAndPassword,createUserWithEmailAndPassword,onAuthStateChanged,signOut,connectAuthEmulator} from 'firebase/auth';
import {initializeFirestore,memoryLocalCache,doc,collection,onSnapshot,writeBatch,runTransaction,deleteDoc,setDoc,connectFirestoreEmulator} from 'firebase/firestore';

const CFG=window.DUO_FIREBASE||null;
const E=window.DuoEquipe;
const known=p=>!!(E&&E.of(p)),NAME=new Proxy({},{get:(t,p)=>E.name(p)});
const DOMAIN='duo-app.invalid',email=p=>`${p}@${DOMAIN}`;
const other=p=>E.other(p);
/* documents du duel commun de mon duo : duo/duel et duo/ledger pour Hugo et Maxime, duo/<duo>-duel… pour les autres */
const DOC=k=>doc(db,'duo',E.docs(me)[k]);
/* données synchronisées : clé du téléphone → comment retrouver la part d'une personne */
const KEYS={
 'duo-hist':{slot:1,empty:[]},'duo-pas':{slot:1,empty:[]},'duo-poids':{slot:1,empty:[]},
 'duo-sommeil':{slot:1,empty:[]},'duo-mens':{slot:1,empty:[]},'duo-open':{slot:1,empty:[]},
 'duo-diet-v3':{nested:['prof','fav','rec','days']}
};
const CH=250000;
/* ---------- départ officiel : tout ce qui est daté d'avant est des données de test ----------
   Effacé sur le téléphone à chaque ouverture, filtré à la réception et retiré du serveur.
   Le bilan physique fait avant cette date est aussi oublié (il se rouvre). Comptes et codes : gardés. */
const FROM='2026-12-12',FROM_T=new Date(FROM+'T00:00').getTime();
const CUT={'duo-hist':x=>x&&x.d>=FROM,'duo-sommeil':x=>x&&x.d>=FROM,'duo-mens':x=>x&&x.d>=FROM,
 'duo-pas':x=>Array.isArray(x)&&x[0]>=FROM,'duo-poids':x=>Array.isArray(x)&&x[0]>=FROM,'duo-open':x=>typeof x==='string'&&x>=FROM};
function cutProf(p){if(!p||typeof p!=='object'||!p.bilan||p.bilan>=FROM)return p;const q={...p};delete q.bilan;delete q.since;return q}
function cutDays(d){if(!d||typeof d!=='object')return d;const o={};for(const k in d)if(k>=FROM)o[k]=d[k];return o}
/* la part d'une personne (comme sur le serveur) */
function cut(key,v){if(v==null)return v;
 if(CUT[key])return Array.isArray(v)?v.filter(CUT[key]):v;
 if(key==='duo-diet-v3'){const o={...v};if('days'in o)o.days=cutDays(o.days);if('prof'in o)o.prof=cutProf(o.prof);return o}
 return v}
function cutLocal(){
 for(const key in CUT){const o=ls(key);if(!o||typeof o!=='object')continue;let ch=false;
  for(const s of ['me','bro'])if(Array.isArray(o[s])){const n=o[s].filter(CUT[key]);if(n.length!==o[s].length){o[s]=n;ch=true}}
  if(ch)lsSet(key,o)}
 const D=ls('duo-diet-v3');if(D&&typeof D==='object'){const before=JSON.stringify(D);
  if(D.days)for(const s of ['me','bro'])if(D.days[s])D.days[s]=cutDays(D.days[s]);
  if(D.prof)for(const s of ['me','bro'])if(D.prof[s])D.prof[s]=cutProf(D.prof[s]);
  if(JSON.stringify(D)!==before)lsSet('duo-diet-v3',D)}
 /* une seule fois : résumés, duels et séance en cours de la période de test */
 if(localStorage.getItem('duo-reset')!==FROM){
  ['duo-sum','duo-sum-diet','duo-duel','duo-duels','duo-duel-demo','duo-sync-meta','duo-rec','duo-rest-last','duo-cmd','duo-go'].forEach(k=>{try{localStorage.removeItem(k)}catch(e){}});
  ['duo-live','duo-run'].forEach(k=>{const v=ls(k);if(v&&!(v.t0>=FROM_T))try{localStorage.removeItem(k)}catch(e){}});
  try{localStorage.setItem('duo-reset',FROM);localStorage.setItem('duo-sync-v',String(Date.now()))}catch(e){}}}
/* taille d'un morceau (un document Firestore fait 1 Mo au plus) */

const ls=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(36)+'.'+s.length};
const meta=()=>ls('duo-sync-meta')||{pushed:{},out:{}};
const setMeta=m=>lsSet('duo-sync-meta',m);
try{cutLocal()}catch(e){}
const status=o=>{const s={...(ls('duo-sync-st')||{}),...o};lsSet('duo-sync-st',s);emit()};
const listeners=new Set();const emit=()=>listeners.forEach(f=>{try{f(api.state())}catch(e){}});

function part(key,obj,s){const K=KEYS[key];if(!obj)return null;
 if(K.slot)return obj[s]??null;
 const o={};let any=false;for(const f of K.nested){if(obj[f]&&obj[f][s]!==undefined){o[f]=obj[f][s];any=true}}return any?o:null}
function isEmpty(key,v){if(v==null)return true;if(Array.isArray(v))return!v.length;if(KEYS[key].nested)return!v.days||!Object.keys(v.days).length;return false}
function put(key,obj,s,v){const K=KEYS[key];obj=obj||{};
 if(K.slot){obj[s]=v??structuredClone(K.empty);if(!obj[s==='me'?'bro':'me'])obj[s==='me'?'bro':'me']=structuredClone(K.empty);return obj}
 for(const f of K.nested){obj[f]=obj[f]||{};if(v&&v[f]!==undefined)obj[f][s]=v[f];else if(f==='days')obj[f][s]={};else if(f==='rec')obj[f][s]=[]}
 return obj}

let authKnown=false,app,auth,db,me=null,unsubs=[],started=false,pushT=null,partnerSeen=false,ownSeen=false,duelDoc=null,ledger=[];

function init(){if(app||!CFG)return!!app;
 app=initializeApp(CFG.firebase);
 auth=initializeAuth(app,{persistence:[indexedDBLocalPersistence,browserLocalPersistence]});
 db=initializeFirestore(app,{localCache:memoryLocalCache(),ignoreUndefinedProperties:true});
 if(CFG.emulator){connectAuthEmulator(auth,'http://'+CFG.emulator+':9099',{disableWarnings:true});connectFirestoreEmulator(db,CFG.emulator,8080)}
onAuthStateChanged(auth,u=>{authKnown=true;const p=u&&u.email?u.email.split('@')[0]:null;
  if(p&&known(p)){if(me!==p){me=p;try{localStorage.setItem('duo-me',p)}catch(e){}start()}}
  else{stop();me=null;status({on:false})}});
 return true}

/* ---------- connexion ---------- */
const ERR={'auth/invalid-credential':'Code incorrect','auth/wrong-password':'Code incorrect','auth/user-not-found':'Pas encore de compte : crée-le',
 'auth/email-already-in-use':'Ce compte existe déjà : connecte-toi','auth/weak-password':'Le code doit faire au moins 6 caractères',
 'auth/network-request-failed':'Pas de réseau','auth/too-many-requests':'Trop d’essais, réessaie dans quelques minutes'};
async function login(p,code,create){if(!init())throw new Error('Synchro pas encore configurée');if(!known(p))throw new Error('Compte inconnu');
 const prev=localStorage.getItem('duo-me');
 try{create?await createUserWithEmailAndPassword(auth,email(p),code):await signInWithEmailAndPassword(auth,email(p),code)}
 catch(e){throw new Error(ERR[e.code]||e.message)}
 /* le propriétaire change sur ce téléphone : on repart de zéro pour ne rien mélanger */
 if(prev&&prev!==p){Object.keys(KEYS).concat(['duo-duel','duo-duels','duo-sum','duo-sum-diet','duo-sync-meta','duo-live']).forEach(k=>{try{localStorage.removeItem(k)}catch(e){}})}
 try{localStorage.setItem('duo-me',p);localStorage.setItem('duo-who','me')}catch(e){}
 /* les profils de la Diet portent le bon prénom sur ce téléphone */
 const D=ls('duo-diet-v3');if(D&&D.prof){if(D.prof.me)D.prof.me.name=NAME[p];if(D.prof.bro)D.prof.bro.name=NAME[other(p)];lsSet('duo-diet-v3',D)}
 return p}
async function logout(){stop();try{await signOut(auth)}catch(e){}try{localStorage.removeItem('duo-sync-st')}catch(e){}}

/* ---------- envoi de mes données ---------- */
async function writeKey(key,v){const str=JSON.stringify(v),h=hash(str);
 const b=writeBatch(db),base=doc(db,'people',me,'data',key),n=Math.ceil(str.length/CH)||1;
 b.set(base,{h,n,t:Date.now(),v:str.slice(0,CH)});for(let i=1;i<n;i++)b.set(doc(db,'people',me,'data',key+'~'+i),{h,i,v:str.slice(i*CH,(i+1)*CH)});
 await b.commit();return h}
async function pushKey(key,force){if(!me)return;const v=part(key,ls(key),'me');if(v==null)return;
 const str=JSON.stringify(v),h=hash(str),M=meta();if(!force&&M.pushed[key]===h)return;
 await writeKey(key,v);M.pushed[key]=h;setMeta(M);status({at:Date.now(),err:null})}
async function pushAll(){if(!me||!ownSeen)return;try{for(const k in KEYS)await pushKey(k);await sendInbox()}catch(e){status({err:String(e.message||e)})}}
function schedule(){clearTimeout(pushT);pushT=setTimeout(pushAll,1200)}

/* séances de l'autre notées sur ce téléphone (séance à deux) */
let partnerHist=null;
async function sendInbox(){const H=ls('duo-hist');if(!H||!H.bro||!partnerSeen)return;const M=meta(),known=new Map((partnerHist||[]).map(s=>[s.d+'|'+s.t,JSON.stringify(s)]));
 for(const s of H.bro){const id=s.d+'|'+s.t,j=JSON.stringify(s);if(known.get(id)===j||M.out[id]===j)continue;
  await setDoc(doc(db,'people',other(me),'inbox',id.replace(/[^\w-]/g,'_')),{s:j,from:me,t:Date.now()});M.out[id]=j;setMeta(M)}}


/* ---------- réinitialiser mon compte : mes données repartent de zéro, ici et sur le serveur ----------
   Gardés : le compte et son code, la couleur, les réglages du timer, les aliments favoris et le profil
   (sauf le bilan physique, qui se rouvre). Les données de l'autre ne sont pas touchées.
   duels:true efface aussi le duel en cours et la liste des duels (communs aux deux). */
const RESET_LOCAL=['duo-sum','duo-sum-diet','duo-rec','duo-rest-last','duo-cmd','duo-go','duo-live','duo-run','duo-live-fold'];
async function resetMe(opt={}){
 const out={};
 for(const key in KEYS){const cur=ls(key);let v;
  if(KEYS[key].slot)v=[];
  else{const p=part(key,cur,'me')||{},prof=p.prof&&typeof p.prof==='object'?{...p.prof}:p.prof;if(prof){delete prof.bilan;delete prof.since}
   v={days:{},rec:[]};if(prof!==undefined)v.prof=prof;if(p.fav!==undefined)v.fav=p.fav}
  lsSet(key,put(key,cur,'me',v));out[key]=v}
 RESET_LOCAL.forEach(k=>{try{localStorage.removeItem(k)}catch(e){}});
 if(opt.duels)['duo-duel','duo-duels','duo-duel-demo'].forEach(k=>{try{localStorage.removeItem(k)}catch(e){}});
 let server=false;
 if(me&&db){const M=meta();
  for(const key in out){M.pushed[key]=await writeKey(key,out[key])}
  M.out={};setMeta(M);
  if(opt.duels){await deleteDoc(DOC('duel')).catch(()=>{});await setDoc(DOC('ledger'),{list:[]}).catch(()=>{});duelDoc=null;ledger=[]}
  server=true;status({at:Date.now(),err:null})}
 bump();return{server}}

/* ---------- réception ---------- */
function assemble(snap){const docs={};snap.forEach(d=>docs[d.id]=d.data());const out={};
 for(const id in docs){if(id.includes('~'))continue;const m=docs[id];let s=m.v||'';
  for(let i=1;i<(m.n||1);i++){const c=docs[id+'~'+i];if(!c||c.h!==m.h){s=null;break}s+=c.v}
  if(s!=null){try{out[id]=JSON.parse(s)}catch(e){}}}
 return out}
function bump(){try{localStorage.setItem('duo-sync-v',String(Date.now()))}catch(e){}
 /* Data recalcule les ranks et le résumé de l'Accueil avec les nouvelles données */
 try{window.duoWarm&&window.duoWarm('data')}catch(e){}emit()}
function onPartner(snap){const data=assemble(snap),M=meta(),first=!partnerSeen;let changed=false;
 for(const key in KEYS)if(data[key]!==undefined)data[key]=cut(key,data[key]);
 for(const key in KEYS){let v=data[key];
  if(key==='duo-hist'&&(v!==undefined||first)){partnerHist=v||[];
   /* séances que j'ai notées pour lui et qu'il n'a pas encore reçues : on les garde affichées */
   const have=new Set(partnerHist.map(s=>s.d+'|'+s.t)),extra=[];
   for(const id in M.out){if(have.has(id))delete M.out[id];else{try{extra.push(JSON.parse(M.out[id]))}catch(e){}}}
   setMeta(M);v=partnerHist.concat(extra);if(!v.length&&data[key]===undefined)v=undefined}
  const raw=localStorage.getItem(key);
  /* à la première réception, ce qui n'existe pas chez lui est vidé (fini les données d'exemple),
     sauf si la page n'a encore rien enregistré : elle garde alors son mode exemple */
  if(v===undefined){if(!first||raw==null)continue;v=null}
  const cur=ls(key);if(JSON.stringify(part(key,cur,'bro')??null)===JSON.stringify(v))continue;
  lsSet(key,put(key,cur,'bro',v));changed=true}
 partnerSeen=true;status({partnerAt:Date.now(),partner:!snap.empty});if(changed)bump();if(first){schedule();referee()}}
/* nuit envoyée par le Raccourci iPhone (people/<moi>/data/sante, champ v = texte de Santé) : rangée dans mes nuits */
function onSante(snap){const S=window.DuoSante;let doc=null;snap.forEach(d=>{if(d.id==='sante')doc=d.data()});
 if(!S||!doc)return false;let changed=false;const M=meta();
 /* pas du jour (p) avec l'heure d'envoi (t) */
 const x=S.steps&&S.steps(doc.p,doc.t);
 if(x){const h=hash(x.k||x.d+'|'+x.n);if(M.santeP!==h){M.santeP=h;setMeta(M);const nv=S.storeSteps(x,ls('duo-pas'));if(nv){lsSet('duo-pas',nv);changed=true}}}
 /* nuit (v) */
 const raw=doc.v;if(typeof raw==='string'&&raw){const h=hash(raw);if(M.sante!==h){M.sante=h;setMeta(M);
  const cur=ls('duo-sommeil')||{},n=S.complete(S.parse(raw),cur.me),nv=n&&S.store(n,cur);
  if(nv){lsSet('duo-sommeil',nv);toast('Nuit reçue de Santé');changed=true}}}
 return changed}
function onOwn(snap){const data=assemble(snap);let changed=false;if(onSante(snap)){changed=true;schedule()}
 /* données de test encore sur le serveur : retirées (ce téléphone renverra les siennes, déjà nettoyées) */
 for(const key in KEYS){if(data[key]===undefined)continue;const c=cut(key,data[key]);if(JSON.stringify(c)===JSON.stringify(data[key]))continue;
  data[key]=c;if(me&&!isEmpty(key,part(key,ls(key),'me'))){const M=meta();delete M.pushed[key];setMeta(M);schedule()}
  else writeKey(key,c).catch(e=>status({err:String(e.message||e)}))}
 /* nouveau téléphone : on récupère mes données depuis le serveur */
 for(const key in KEYS){const cur=ls(key);if(data[key]!==undefined&&isEmpty(key,part(key,cur,'me'))&&!isEmpty(key,data[key])){lsSet(key,put(key,cur,'me',data[key]));const M=meta();M.pushed[key]=hash(JSON.stringify(data[key]));setMeta(M);changed=true}}
 const first=!ownSeen;ownSeen=true;if(changed)bump();if(first)pushAll()}
async function onInbox(snap){if(snap.empty)return;const H=ls('duo-hist')||{me:[],bro:[]};H.me=H.me||[];let n=0;
 for(const d of snap.docs){try{const s=JSON.parse(d.data().s);if(!H.me.some(x=>x.d===s.d&&x.t===s.t)){H.me.push(s);n++}}catch(e){}await deleteDoc(d.ref).catch(()=>{})}
 if(n){H.me.sort((a,b)=>a.d.localeCompare(b.d));lsSet('duo-hist',H);bump();schedule();toast(`${NAME[other(me)]} a noté ${n>1?n+' séances':'une séance'} pour toi`)}}

/* ---------- duel commun ---------- */
const DD=()=>window.DuoDuel;
function onDuel(s){duelDoc=s.exists()?s.data():null;
 if(duelDoc&&!(duelDoc.start>=FROM)){deleteDoc(DOC('duel')).catch(()=>{});duelDoc=null}lsSet('duo-duel',duelDoc);emit();referee()}
function onLedger(s){ledger=s.exists()?(s.data().list||[]):[];
 {const k=ledger.filter(d=>d&&(d.start||d.at||d.end||'')>=FROM);if(k.length!==ledger.length){ledger=k;setDoc(DOC('ledger'),{list:k}).catch(()=>{})}}const old=localStorage.getItem('duo-duels'),nv=JSON.stringify(ledger);if(old!==nv){lsSet('duo-duels',ledger);bump()}}
let refT=null;function referee(){clearTimeout(refT);refT=setTimeout(judgeNow,800)}
async function judgeNow(){/* le duel démarre quand les deux sont connectés */
 if(!me||!DD()||!partnerSeen||!ownSeen||!(ls('duo-sync-st')||{}).partner)return;const D=DD(),cur=duelDoc;
 const res=cur?D.judge(cur):null;if(cur&&!res)return;
 try{await runTransaction(db,async tx=>{const dr=DOC('duel'),lr=DOC('ledger'),ds=await tx.get(dr),l=await tx.get(lr);
  const live=ds.exists()?ds.data():null,list=l.exists()?(l.data().list||[]):[];
  if(live&&cur&&live.id!==cur.id)return;/* l'autre téléphone a déjà tranché */
  if(live&&!cur)return;
  if(live){const r=D.judge(live);if(!r)return;list.push(r);tx.set(lr,{list:list.slice(-200)});tx.set(dr,{...D.create(r,D.addD(D.today(),1)),prev:r.id})}
  else tx.set(dr,D.create(list[list.length-1]||null))});
  if(res)toast(res.status==='expired'?`Duel raté par vous deux : ${D.FAIL} pts chacun. Nouveau défi !`:res.winner==='both'?`Égalité parfaite : +${res.pts} pts chacun`:res.winner===me?`Duel gagné : +${res.pts} pts !`:`${NAME[res.winner]} gagne le duel. Nouveau défi !`)}
 catch(e){status({err:String(e.message||e)})}}

/* ---------- démarrage ---------- */
function start(){if(started||!me)return;started=true;partnerSeen=false;ownSeen=false;status({on:true,me,err:null});
 /* l'ancien duel de démo n'est pas un vrai duel */
 {const d=ls('duo-duel');if(d&&!d.id)try{localStorage.removeItem('duo-duel')}catch(e){}}
 unsubs.push(onSnapshot(collection(db,'people',me,'data'),onOwn,e=>status({err:e.code||e.message})));
 unsubs.push(onSnapshot(collection(db,'people',other(me),'data'),onPartner,e=>status({err:e.code||e.message})));
 unsubs.push(onSnapshot(collection(db,'people',me,'inbox'),onInbox,()=>{}));
 unsubs.push(onSnapshot(DOC('duel'),onDuel,()=>{}));
 unsubs.push(onSnapshot(DOC('ledger'),onLedger,()=>{}));
 /* chaque écriture d'une page (dans les onglets) arrive ici */
 addEventListener('storage',onStorage);
 setInterval(()=>{if(!document.hidden){schedule();referee()}},45000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){schedule();referee()}})}
function onStorage(e){if(KEYS[e.key]){schedule();if(['duo-hist','duo-pas','duo-poids','duo-diet-v3'].includes(e.key))referee()}}
function stop(){unsubs.forEach(u=>{try{u()}catch(e){}});unsubs=[];started=false;removeEventListener('storage',onStorage)}
function toast(t){try{const f=document.querySelector('iframe.on'),w=f&&f.contentWindow;if(w&&w.duoToast)w.duoToast(t)}catch(e){}}

const api={
 ready:!!CFG,
 init,login,logout,pushAll,resetMe,
 me:()=>me,
 state:()=>({ready:!!CFG,authKnown,me,...(ls('duo-sync-st')||{}),duel:duelDoc}),
 onChange:f=>{listeners.add(f);return()=>listeners.delete(f)},
 /* pour les tests */
 _judge:judgeNow
};
window.duoSync=api;
if(CFG)init();
