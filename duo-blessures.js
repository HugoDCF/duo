/* DuO : blessures et douleurs (sans réseau). Lu par Séances et l'Accueil.

   Chacun note une douleur : zone, côté, intensité de 1 à 10, note. Rangé dans le profil
   (duo-diet-v3.prof.me.bless), donc synchronisé avec l'autre comme le reste du profil ;
   seul le propriétaire du téléphone modifie les siennes.
   Format : [{id, z, c (côté : g, d, 2 ou ''), i (intensité du jour), d (début), up (dernière mise à jour),
             note, fin (date de guérison, sinon absent), h: [[date, intensité], ...]}]

   Effet sur les exercices : chaque exercice sollicite des zones, fort (2) ou un peu (1).
   La douleur ressentie compte pleinement si la zone est très sollicitée, 2 points de moins sinon.
   Règle simple, inspirée du « modèle de suivi de la douleur » (Silbernagel 2007 ; Thomeé 1997) :
   une gêne jusqu'à 2/10 pendant l'effort est acceptable ; au-dessus, on allège ; à partir de 6/10 on ne charge plus la zone.
   - 0 à 2 : rien ne change, l'exo rappelle d'écouter la douleur ;
   - 3 à 5 : allégé, charge −20 %, s'arrêter si la douleur monte pendant la série ;
   - 6 et plus : passé (ne compte pas contre la séance ni le rank), on peut le faire quand même, charge −30 %.
   Au-delà de 7/10, ou une douleur toujours là après 14 jours : conseil d'aller voir un médecin ou un kiné. */
(()=>{
const ZONES={
 epaule:{n:'Épaule',side:1},coude:{n:'Coude',side:1},poignet:{n:'Poignet',side:1},nuque:{n:'Nuque',side:0},
 hautdos:{n:'Haut du dos',side:0},basdos:{n:'Bas du dos',side:0},hanche:{n:'Hanche',side:1},
 genou:{n:'Genou',side:1},cheville:{n:'Cheville',side:1},pecs:{n:'Pectoraux',side:1},abdos:{n:'Abdos',side:0}
};
const SIDE={g:'gauche',d:'droit',2:'les deux'};
/* zones sollicitées par exercice : 2 = beaucoup, 1 = un peu */
const LOAD={
 'Développé couché haltères':{epaule:2,pecs:2,coude:1,poignet:1},
 'Écarté poulie haute':{epaule:2,pecs:2},
 'Écarté poulie basse':{epaule:2,pecs:2},
 'Dips assistés':{epaule:2,coude:2,pecs:2,poignet:1},
 'Élévations frontales':{epaule:2},
 'Élévations arrière':{epaule:1,hautdos:1},
 'Élévations latérales':{epaule:2,nuque:1},
 'Extension triceps au-dessus de la tête':{coude:2,epaule:2},
 'Extension triceps':{coude:2,poignet:1},
 'Tirage vertical':{epaule:2,coude:1,hautdos:1,poignet:1},
 'Tirage horizontal':{coude:1,epaule:1,hautdos:1,basdos:1},
 'Pull-over poulie':{epaule:2,coude:1},
 'Curl sur banc incliné':{coude:2,poignet:1,epaule:1},
 'Curl marteau':{coude:2,poignet:1},
 'Curl assis':{coude:2,poignet:1},
 'Hack squat':{genou:2,hanche:1,basdos:1,cheville:1},
 'Leg extension':{genou:2},
 'Leg curl assis':{genou:1},
 'Soulevé de terre roumain':{basdos:2,hanche:2,poignet:1},
 'Extension lombaire':{basdos:2,hanche:1},
 'Mollets à la machine':{cheville:2},
 'Crunch à la poulie':{abdos:2,basdos:1,nuque:1},
 'Squat barre':{genou:2,basdos:2,hanche:2,epaule:1,cheville:1},
 'Presse à cuisses':{genou:2,hanche:1,basdos:1},
 'Rowing assis':{coude:1,epaule:1,hautdos:1},
 'Curl barre EZ':{coude:2,poignet:2},
 'Développé couché':{epaule:2,pecs:2,coude:1,poignet:1},
 'Développé incliné':{epaule:2,pecs:2,coude:1},
 'Pec deck':{epaule:2,pecs:2}
};
const pd=s=>new Date(s+'T12:00');
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const days=(a,b)=>Math.round((pd(b)-pd(a))/864e5);

function list(pr){return(pr&&Array.isArray(pr.bless)?pr.bless:[]).filter(b=>b&&ZONES[b.z])}
function active(pr){return list(pr).filter(b=>!b.fin&&b.i>0)}
function label(b){const z=ZONES[b.z];return z.n+(z.side&&b.c?(String(b.c)==='2'?' (les deux)':', côté '+SIDE[b.c]):'')}
/* effet sur un exercice : {lvl:0|1|2, b (douleur en cause), f (facteur de charge), txt} */
function effect(name,pr){const L=LOAD[name];if(!L)return{lvl:0,f:1};let best=null,sc=0;
 for(const b of active(pr)){const l=L[b.z];if(!l)continue;const s=l===2?b.i:b.i-2;if(s>sc){sc=s;best=b}}
 if(!best||sc<=0)return{lvl:0,f:1};
 const zn=label(best);
 if(sc<=2)return{lvl:0,f:1,b:best,sc,txt:`${zn} : ${best.i}/10. Gêne légère, ça passe. Arrête si ça monte pendant la série.`};
 if(sc<=5)return{lvl:1,f:.8,b:best,sc,txt:`${zn} : ${best.i}/10. Charge allégée de 20 %. Arrête la série si la douleur monte au-dessus de 3/10.`};
 return{lvl:2,f:.7,b:best,sc,txt:`${zn} : ${best.i}/10. Exo passé pour ne pas charger la zone. Si tu le fais quand même : charge −30 %, sans douleur.`}}
/* conseil sur une douleur */
function advice(b,today){today=today||iso(new Date());const n=days(b.d,today);
 if(b.i>=8)return{warn:true,txt:'Douleur forte : vois un médecin ou un kiné avant de recharger cette zone.'};
 if(n>=14&&b.i>=3)return{warn:true,txt:`Toujours là après ${n} jours : un kiné peut trouver la cause et te donner les bons exos.`};
 if(b.i>=6)return{warn:false,txt:'Repos de la zone. Bouge-la quand même doucement, sans douleur : ça guérit mieux que l’immobilité.'};
 if(b.i>=3)return{warn:false,txt:'Continue à t’entraîner en allégeant. La douleur doit être revenue à son niveau habituel le lendemain matin.'};
 return{warn:false,txt:'Presque rien : entraîne-toi normalement et note-la guérie quand elle a disparu.'}}
/* tendance : intensité d'il y a ~7 jours comparée à aujourd'hui */
function trend(b){const h=(b.h||[]).slice().sort((x,y)=>x[0].localeCompare(y[0]));if(h.length<2)return 0;const a=h[0][1],z=h[h.length-1][1];return z<a?-1:z>a?1:0}
function zonesOf(name){return Object.keys(LOAD[name]||{})}

window.DuoBless={ZONES,SIDE,LOAD,list,active,label,effect,advice,trend,zonesOf,iso,days};
})();
