/* DuO : les duos qui utilisent l'app. Chaque duo est un monde à part : ses deux comptes,
   ses données, son duel et ses ranks. Un duo ne voit jamais l'autre (règles du serveur : firestore.rules).

   Pour ajouter un duo : une ligne ici + ses deux comptes dans firestore.rules (fonction duos()).
   - id      : court, sans espace (préfixe des comptes et des documents du duel)
   - code    : le code du duo, tapé une fois à la création du compte (pas un secret : c'est le code
               personnel de chacun qui protège le compte)
   - membres : [identifiant du compte, prénom affiché] ; l'identifiant est unique dans toute l'app,
               d'où « nm-maxime » pour ne pas confondre avec le Maxime de Hugo.
   Le duo de Hugo et Maxime garde ses comptes et ses documents d'origine (rien n'est déplacé). */
(()=>{
const DUOS=[
 {id:'hm',code:'HUGOMAX',membres:[['hugo','Hugo'],['maxime','Maxime']],duel:'duel',ledger:'ledger'},
 {id:'nm',code:'NOEMAX',membres:[['nm-noe','Noé'],['nm-maxime','Maxime']]}
];
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const of=p=>DUOS.find(d=>d.membres.some(m=>m[0]===p))||null;
const byCode=c=>{const n=norm(c);return n?DUOS.find(d=>norm(d.code)===n)||null:null};
const me=()=>{try{const p=localStorage.getItem('duo-me');return of(p)?p:null}catch(e){return null}};
/* sans compte (mode exemple) : le duo de Hugo et Maxime, comme avant */
const duo=(p=me())=>of(p)||DUOS[0];
const people=(p=me())=>duo(p).membres.map(m=>m[0]);
const other=(p=me())=>{const d=duo(p),i=d.membres.findIndex(m=>m[0]===p);return d.membres[i===1?0:1][0]};
const self=()=>me()||DUOS[0].membres[0][0];
const name=p=>{const d=of(p);return d?d.membres.find(m=>m[0]===p)[1]:p};
/* sur ce téléphone, « me » = le propriétaire, « bro » = l'autre */
const nameOf=s=>name(s==='bro'?other(self()):self());
/* le propriétaire est-il le 2e du duo (Maxime chez Hugo et Maxime) ? */
const second=()=>{const p=self();return duo(p).membres[1][0]===p};
/* documents du duel commun de ce duo (dans la collection « duo ») */
const docs=(p=me())=>{const d=duo(p);return{duel:d.duel||d.id+'-duel',ledger:d.ledger||d.id+'-ledger'}};
window.DuoEquipe={DUOS,norm,of,byCode,me,duo,people,other,self,name,nameOf,second,docs};
})();
