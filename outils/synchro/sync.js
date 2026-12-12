/* DuO : synchro entre le téléphone de Hugo et celui de Maxime (serveur commun Firebase).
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
const PEOPLE=['hugo','maxime'],NAME={hugo:'Hugo',maxime:'Maxime'};
const DOMAIN='duo-app.invalid',email=p=>`${p}@${DOMAIN}`;
const other=p=>p==='hugo'?'maxime':'hugo';
/* données synchronisées : clé du téléphone → comment retrouver la part d'une personne */
const KEYS={
 'duo-hist':{slot:1,empty:[]},'duo-pas':{slot:1,empty:[]},'duo-poids':{slot:1,empty:[]},
 'duo-sommeil':{slot:1,empty:[]},'duo-mens':{slot:1,empty:[]},'duo-open':{slot:1,empty:[]},
 'duo-diet-v3':{nested:['prof','fav','rec','days']}
};
const CH=250000;/* taille d'un morceau (un document Firestore fait 1 Mo au plus) */

const ls=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(36)+'.'+s.length};
const meta=()=>ls('duo-sync-meta')||{pushed:{},out:{}};
const setMeta=m=>lsSet('duo-sync-meta',m);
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
  if(p&&PEOPLE.includes(p)){if(me!==p){me=p;try{localStorage.setItem('duo-me',p)}catch(e){}start()}}
  else{stop();me=null;status({on:false})}});
 return true}

/* ---------- connexion ---------- */
const ERR={'auth/invalid-credential':'Code incorrect','auth/wrong-password':'Code incorrect','auth/user-not-found':'Pas encore de compte : crée-le',
 'auth/email-already-in-use':'Ce compte existe déjà : connecte-toi','auth/weak-password':'Le code doit faire au moins 6 caractères',
 'auth/network-request-failed':'Pas de réseau','auth/too-many-requests':'Trop d’essais, réessaie dans quelques minutes'};
async function login(p,code,create){if(!init())throw new Error('Synchro pas encore configurée');if(!PEOPLE.includes(p))throw new Error('Compte inconnu');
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
async function pushKey(key,force){if(!me)return;const v=part(key,ls(key),'me');if(v==null)return;
 const str=JSON.stringify(v),h=hash(str),M=meta();if(!force&&M.pushed[key]===h)return;
 const b=writeBatch(db),base=doc(db,'people',me,'data',key),n=Math.ceil(str.length/CH)||1;
 b.set(base,{h,n,t:Date.now(),v:str.slice(0,CH)});for(let i=1;i<n;i++)b.set(doc(db,'people',me,'data',key+'~'+i),{h,i,v:str.slice(i*CH,(i+1)*CH)});
 await b.commit();M.pushed[key]=h;setMeta(M);status({at:Date.now(),err:null})}
async function pushAll(){if(!me||!ownSeen)return;try{for(const k in KEYS)await pushKey(k);await sendInbox()}catch(e){status({err:String(e.message||e)})}}
function schedule(){clearTimeout(pushT);pushT=setTimeout(pushAll,1200)}

/* séances de l'autre notées sur ce téléphone (séance à deux) */
let partnerHist=null;
async function sendInbox(){const H=ls('duo-hist');if(!H||!H.bro||!partnerSeen)return;const M=meta(),known=new Map((partnerHist||[]).map(s=>[s.d+'|'+s.t,JSON.stringify(s)]));
 for(const s of H.bro){const id=s.d+'|'+s.t,j=JSON.stringify(s);if(known.get(id)===j||M.out[id]===j)continue;
  await setDoc(doc(db,'people',other(me),'inbox',id.replace(/[^\w-]/g,'_')),{s:j,from:me,t:Date.now()});M.out[id]=j;setMeta(M)}}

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
function onSante(snap){const S=window.DuoSante;let raw=null;snap.forEach(d=>{if(d.id==='sante')raw=d.data().v});
 if(!S||typeof raw!=='string'||!raw)return false;const h=hash(raw),M=meta();if(M.sante===h)return false;M.sante=h;setMeta(M);
 const cur=ls('duo-sommeil')||{},n=S.complete(S.parse(raw),cur.me);if(!n)return false;const nv=S.store(n,cur);if(!nv)return false;
 lsSet('duo-sommeil',nv);toast('Nuit reçue de Santé');return true}
function onOwn(snap){const data=assemble(snap);let changed=false;if(onSante(snap)){changed=true;schedule()}
 /* nouveau téléphone : on récupère mes données depuis le serveur */
 for(const key in KEYS){const cur=ls(key);if(data[key]!==undefined&&isEmpty(key,part(key,cur,'me'))&&!isEmpty(key,data[key])){lsSet(key,put(key,cur,'me',data[key]));const M=meta();M.pushed[key]=hash(JSON.stringify(data[key]));setMeta(M);changed=true}}
 const first=!ownSeen;ownSeen=true;if(changed)bump();if(first)pushAll()}
async function onInbox(snap){if(snap.empty)return;const H=ls('duo-hist')||{me:[],bro:[]};H.me=H.me||[];let n=0;
 for(const d of snap.docs){try{const s=JSON.parse(d.data().s);if(!H.me.some(x=>x.d===s.d&&x.t===s.t)){H.me.push(s);n++}}catch(e){}await deleteDoc(d.ref).catch(()=>{})}
 if(n){H.me.sort((a,b)=>a.d.localeCompare(b.d));lsSet('duo-hist',H);bump();schedule();toast(`${NAME[other(me)]} a noté ${n>1?n+' séances':'une séance'} pour toi`)}}

/* ---------- duel commun ---------- */
const DD=()=>window.DuoDuel;
function onDuel(s){duelDoc=s.exists()?s.data():null;lsSet('duo-duel',duelDoc);emit();referee()}
function onLedger(s){ledger=s.exists()?(s.data().list||[]):[];const old=localStorage.getItem('duo-duels'),nv=JSON.stringify(ledger);if(old!==nv){lsSet('duo-duels',ledger);bump()}}
let refT=null;function referee(){clearTimeout(refT);refT=setTimeout(judgeNow,800)}
async function judgeNow(){/* le duel démarre quand les deux sont connectés */
 if(!me||!DD()||!partnerSeen||!ownSeen||!(ls('duo-sync-st')||{}).partner)return;const D=DD(),cur=duelDoc;
 const res=cur?D.judge(cur):null;if(cur&&!res)return;
 try{await runTransaction(db,async tx=>{const dr=doc(db,'duo','duel'),lr=doc(db,'duo','ledger'),ds=await tx.get(dr),l=await tx.get(lr);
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
 unsubs.push(onSnapshot(doc(db,'duo','duel'),onDuel,()=>{}));
 unsubs.push(onSnapshot(doc(db,'duo','ledger'),onLedger,()=>{}));
 /* chaque écriture d'une page (dans les onglets) arrive ici */
 addEventListener('storage',onStorage);
 setInterval(()=>{if(!document.hidden){schedule();referee()}},45000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){schedule();referee()}})}
function onStorage(e){if(KEYS[e.key]){schedule();if(['duo-hist','duo-pas','duo-poids','duo-diet-v3'].includes(e.key))referee()}}
function stop(){unsubs.forEach(u=>{try{u()}catch(e){}});unsubs=[];started=false;removeEventListener('storage',onStorage)}
function toast(t){try{const f=document.querySelector('iframe.on'),w=f&&f.contentWindow;if(w&&w.duoToast)w.duoToast(t)}catch(e){}}

const api={
 ready:!!CFG,
 init,login,logout,pushAll,
 me:()=>me,
 state:()=>({ready:!!CFG,authKnown,me,...(ls('duo-sync-st')||{}),duel:duelDoc}),
 onChange:f=>{listeners.add(f);return()=>listeners.delete(f)},
 /* pour les tests */
 _judge:judgeNow
};
window.duoSync=api;
if(CFG)init();
