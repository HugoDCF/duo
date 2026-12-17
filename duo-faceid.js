/* DuO : Face ID (WebAuthn, l'authentificateur du téléphone).
   Rien ne part sur un serveur : le téléphone garde une clé (passkey) protégée par Face ID,
   et l'app vérifie juste que c'est bien toi qui regardes l'écran.
   Le code du compte reste le secours (vérifié sur le téléphone, ou en ligne la première fois). */
(()=>{
const NAME=new Proxy({},{get:(t,p)=>window.DuoEquipe&&DuoEquipe.of(p)?DuoEquipe.name(p):undefined}),FID='duo-fid',PIN='duo-pin',LATER='duo-fid-later';
const ls=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};
const set=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const me=()=>{try{const p=localStorage.getItem('duo-me');return NAME[p]?p:null}catch(e){return null}};
const rnd=n=>crypto.getRandomValues(new Uint8Array(n));
const b64=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const supported=()=>!!(window.PublicKeyCredential&&navigator.credentials&&window.isSecureContext&&window.crypto&&crypto.subtle);
let avail=null;
/* Face ID / Touch ID disponible sur cet appareil ? */
function available(){if(avail)return avail;if(!supported()||!PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable)return avail=Promise.resolve(false);
  return avail=PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(()=>false)}
const enabled=()=>{const f=ls(FID),p=me();return!!(f&&p&&f.p===p&&f.id)};
/* à appeler pendant un toucher (Safari l'exige) */
async function enable(){const p=me();if(!p)throw new Error('Connecte-toi d’abord à ton compte');
  const cred=await navigator.credentials.create({publicKey:{rp:{name:'DuO'},user:{id:rnd(16),name:NAME[p]+' · DuO',displayName:NAME[p]},
    challenge:rnd(32),pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
    authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'preferred'},timeout:60000,attestation:'none'}});
  if(!cred)throw new Error('Face ID non activé');
  set(FID,{p,id:b64(cred.rawId),t:Date.now()});set(LATER,null);return true}
async function check(){const f=ls(FID);if(!enabled())throw new Error('Face ID pas activé');
  const ch=rnd(32);
  const a=await navigator.credentials.get({publicKey:{challenge:ch,allowCredentials:[{type:'public-key',id:unb64(f.id),transports:['internal']}],userVerification:'required',timeout:60000}});
  if(!a)throw new Error('Face ID annulé');
  const cd=JSON.parse(new TextDecoder().decode(a.response.clientDataJSON)),ad=new Uint8Array(a.response.authenticatorData);
  if(cd.type!=='webauthn.get'||cd.challenge!==b64(ch)||!(ad[32]&4))throw new Error('Face ID non reconnu');
  return true}
function disable(){set(FID,null)}
/* code de secours : gardé sur le téléphone sous forme d'empreinte (jamais en clair) */
async function digest(code,salt){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(code),'PBKDF2',false,['deriveBits']);
  return b64(await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:150000,hash:'SHA-256'},k,256))}
async function savePin(code){const p=me();if(!p||!code||!supported())return;const s=rnd(16);set(PIN,{p,s:b64(s),h:await digest(code,s)})}
async function checkPin(code,sync){const p=me(),P=ls(PIN);
  if(P&&P.p===p){if(await digest(code,unb64(P.s))===P.h)return true;throw new Error('Code incorrect')}
  /* pas encore d'empreinte sur ce téléphone : on vérifie auprès du compte (il faut du réseau) */
  if(!sync||!sync.ready)throw new Error('Code impossible à vérifier ici');
  await sync.login(p,code,false);await savePin(code);return true}
const later=()=>set(LATER,Date.now());
const askLater=()=>{const t=ls(LATER);return!!(t&&Date.now()-t<7*864e5)};
window.duoFaceId={NAME,me,available,enabled,enable,check,disable,savePin,checkPin,later,askLater};
})();
