/* DuO : programmes d'entraînement (sans réseau). Lu par Séances.

   Principes (débutants, ~1 semaine de muscu) :
   - chaque muscle travaillé au moins 1,5 à 2 fois par semaine : le rythme choisit le découpage
       3 séances → Pecs-épaules-triceps / Dos-biceps / Jambes (choix de Hugo), une fois chacune
       4 séances → Haut du corps / Bas du corps, deux fois chacun
       5-6 séances → Pecs / Dos / Jambes, deux fois par semaine
   - double progression : on reste dans la fourchette de reps ; quand toutes les séries touchent le haut,
     la charge monte d'un cran (déjà calculé par Séances dans « Objectif ») ;
   - cycles de 12 semaines : apprentissage (2 sem., 3 reps en réserve), progression (2 en réserve),
     surcharge (1 en réserve, une série de plus sur l'isolation en prise de masse), décharge (moitié des séries, −10 %) ;
   - l'objectif du bilan physique module le volume et les conseils : en sèche on garde les charges lourdes
     (c'est ce qui protège le muscle) et on enlève une série d'isolation, on ajoute de la marche inclinée.
   Le choix du rythme est rangé dans le profil (duo-diet-v3.prof.me.prog = {f, start}), synchronisé avec l'autre téléphone. */
(()=>{
const START='2026-12-12';/* départ officiel des deux comptes */
const DEFAULT_F=3;/* rythme par défaut, choisi par Hugo pour les deux : 3 séances pecs / dos / jambes */
const pd=s=>new Date(s+'T12:00');
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const monday=d=>{const x=new Date(d);x.setHours(12,0,0,0);x.setDate(x.getDate()-(x.getDay()+6)%7);return iso(x)};

/* catalogue : g = zone (comme Data : pecs = poussée, dos = tirage, jambes), st0 = charge de départ en part du poids du corps */
const CAT={
 'Squat barre':{m:'Cage à squat',inc:2.5,g:'jambes',c:1},
 'Presse à cuisses':{m:'Presse 45°',inc:10,g:'jambes',c:1},
 'Soulevé de terre roumain':{m:'Barre, jambes presque tendues',inc:2.5,g:'jambes',c:1,std:[0,.6,.85,1.1,1.4,1.7,2],st0:.5},
 'Leg curl assis':{m:'Machine ischios',inc:5,g:'jambes'},
 'Leg extension':{m:'Machine quadriceps',inc:5,g:'jambes'},
 'Mollets à la machine':{m:'Machine mollets debout',inc:5,g:'jambes',st0:.6},
 'Crunch à la poulie':{m:'Poulie haute',inc:5,g:'jambes'},
 'Tirage vertical':{m:'Poulie haute, prise large',inc:5,g:'dos',c:1},
 'Rowing assis':{m:'Machine rowing',inc:5,g:'dos',c:1},
 'Tirage horizontal':{m:'Poulie basse, triangle',inc:5,g:'dos',c:1},
 'Curl barre EZ':{m:'Barre EZ',inc:2.5,g:'dos'},
 'Curl marteau':{m:'Haltères, par main',inc:2,g:'dos'},
 'Développé couché':{m:'Banc plat, barre',inc:2.5,g:'pecs',c:1},
 'Développé incliné':{m:'Haltères, par main',inc:2,g:'pecs',c:1},
 'Développé militaire':{m:'Haltères assis, par main',inc:2,g:'pecs',c:1,std:[0,.12,.18,.25,.32,.4,.48],st0:.12},
 'Élévations latérales':{m:'Haltères, par main',inc:1,g:'pecs',st0:.07},
 'Pec deck':{m:'Machine écarté',inc:5,g:'pecs'},
 'Extension triceps':{m:'Poulie haute, corde',inc:2.5,g:'pecs'},
 'Dips assistés':{m:'Machine dips, contrepoids',inc:5,g:'pecs',c:1}
};

/* séances : [exercice, séries, [reps min, max]] dans l'ordre conseillé (gros mouvements d'abord) */
const SES={
 hautA:{name:'Haut du corps A',ex:[['Développé couché',4,[6,8]],['Rowing assis',4,[8,10]],['Développé militaire',3,[8,10]],['Tirage vertical',3,[8,10]],['Curl barre EZ',2,[10,12]],['Extension triceps',2,[10,12]]]},
 basA:{name:'Bas du corps A',ex:[['Squat barre',4,[6,8]],['Soulevé de terre roumain',3,[8,10]],['Leg extension',3,[10,12]],['Leg curl assis',3,[10,12]],['Mollets à la machine',3,[10,15]],['Crunch à la poulie',3,[12,15]]]},
 hautB:{name:'Haut du corps B',ex:[['Développé incliné',3,[8,10]],['Tirage vertical',3,[8,10]],['Tirage horizontal',3,[10,12]],['Pec deck',3,[10,12]],['Élévations latérales',3,[12,15]],['Curl marteau',2,[10,12]],['Dips assistés',2,[8,10]]]},
 basB:{name:'Bas du corps B',ex:[['Presse à cuisses',4,[10,12]],['Soulevé de terre roumain',3,[8,10]],['Leg curl assis',3,[10,12]],['Leg extension',3,[10,12]],['Mollets à la machine',3,[10,15]],['Crunch à la poulie',3,[12,15]]]},
 pecs:{name:'Pecs / épaules / triceps',ex:[['Développé couché',4,[6,8]],['Développé militaire',3,[8,10]],['Développé incliné',4,[8,10]],['Élévations latérales',3,[12,15]],['Extension triceps',3,[10,12]],['Dips assistés',2,[8,10]]]},
 dos:{name:'Dos / biceps',ex:[['Tirage vertical',4,[8,10]],['Rowing assis',4,[8,10]],['Tirage horizontal',3,[10,12]],['Curl barre EZ',3,[8,10]],['Curl marteau',3,[10,12]]]},
 jambes:{name:'Jambes / abdos',ex:[['Squat barre',4,[6,8]],['Soulevé de terre roumain',3,[8,10]],['Presse à cuisses',3,[10,12]],['Leg curl assis',3,[10,12]],['Leg extension',3,[10,12]],['Mollets à la machine',3,[10,15]],['Crunch à la poulie',3,[12,15]]]}
};

const TPL={
 3:{k:'ppl3',n:'Pecs · Dos · Jambes',f:3,seq:['pecs','dos','jambes'],days:['Lun','Mer','Ven'],why:'Une zone par séance avec un jour de repos entre deux : pecs, épaules et triceps, puis dos et biceps, puis jambes. Chaque muscle a une semaine pour récupérer, donc on met du volume à chaque séance.'},
 4:{k:'ul',n:'Haut / Bas',f:4,seq:['hautA','basA','hautB','basB'],days:['Lun','Mar','Jeu','Ven'],why:'Haut du corps puis bas du corps, deux fois chacun : chaque muscle bosse 2 fois par semaine, et deux jours d’affilée restent possibles.'},
 6:{k:'ppl6',n:'Pecs · Dos · Jambes ×2',f:6,seq:['pecs','dos','jambes'],days:['Lun','Mar','Mer','Jeu','Ven','Sam'],why:'Une zone par séance, deux tours par semaine : beaucoup de volume par muscle, pour ceux qui viennent presque tous les jours.'}
};
const GOALS={masse:'Prise de masse',seche:'Sèche',recompo:'Recompo'};

function freqOf(pr){const f=pr&&pr.prog&&+pr.prog.f;if(f===3||f===4||f===6)return f;return DEFAULT_F}
function weekOf(pr,today){const s=(pr&&pr.prog&&pr.prog.start)||START,d=Math.floor((pd(iso(today||new Date()))-pd(s))/864e5);return Math.max(1,Math.floor(d/7)+1)}
/* phase dans le cycle de 12 semaines ; l'apprentissage n'a lieu qu'au premier cycle */
function phaseOf(week){const c=Math.floor((week-1)/12),w=(week-1)%12+1;
 if(w===12)return{k:'deload',n:'Décharge',rir:3,c:c+1,w,txt:'Semaine légère : moitié des séries, charges −10 %. Le corps encaisse les progrès du cycle.'};
 if(w<=2&&c===0)return{k:'learn',n:'Apprentissage',rir:3,c:c+1,w,txt:'On apprend les mouvements : charges confortables, garde 3 reps en réserve, technique parfaite.'};
 if(w<=6)return{k:'prog',n:'Progression',rir:2,c:c+1,w,txt:'On monte les charges dès que toutes les séries touchent le haut de la fourchette. Garde 2 reps en réserve.'};
 return{k:'over',n:'Surcharge',rir:1,c:c+1,w,txt:'On pousse : garde 1 rep en réserve sur chaque série, la dernière série peut aller à l’échec sur les machines.'}}

/* séries et reps pour une personne, selon son objectif et la phase */
function presc(t,pr,week){const ph=phaseOf(week),goal=(pr&&pr.goal)||'masse';
 return SES[t].ex.map(([n,s,r])=>{const iso1=!CAT[n].c;let x=s;
  if(ph.k==='learn')x=Math.max(2,s-1);
  else if(ph.k==='deload')x=Math.max(1,Math.ceil(s/2));
  else{if(goal==='seche'&&iso1)x=Math.max(2,s-1);if(ph.k==='over'&&goal!=='seche'&&iso1)x=s+1}
  return{n,s:x,r:r.slice(),rir:ph.rir}})}

function tips(pr){const g=(pr&&pr.goal)||'masse';
 if(g==='seche')return{fin:'Finisher : 10 min de marche inclinée (pente 10 %, 5 km/h)',list:['Garde des charges lourdes : c’est ce qui dit à ton corps de garder le muscle pendant la sèche.','Après chaque séance : 10 min de marche inclinée sur le tapis.','Vise 10 000 pas par jour, c’est le cardio le plus facile à tenir.','Calories et protéines : suis la Diet, elle est réglée sur ta sèche.']};
 if(g==='recompo')return{fin:'',list:['Calories à l’équilibre et protéines hautes (voir Diet) : tu prends du muscle en perdant un peu de gras.','Vise 8 000 à 10 000 pas par jour.','La progression des charges est ton meilleur indicateur : vise un cran de plus chaque semaine sur les gros mouvements.']};
 return{fin:'',list:['Mange en léger surplus (environ +300 kcal, voir Diet) : sans surplus, pas de prise de muscle.','Dors 8 h : c’est la nuit que le muscle se construit.','Cardio facultatif : 2 × 20 min de marche par semaine suffisent pour le cœur.']}}

/* plan d'une personne : découpage, semaine, phase, prochaine séance, séances faites cette semaine */
function plan(pr,hist,today){today=today||new Date();const f=freqOf(pr),tpl=TPL[f],week=weekOf(pr,today),ph=phaseOf(week);
 const h=(hist||[]).filter(s=>s&&s.d&&s.t).slice().sort((a,b)=>a.d.localeCompare(b.d));
 const last=h.filter(s=>tpl.seq.includes(s.t)).pop(),next=last?tpl.seq[(tpl.seq.indexOf(last.t)+1)%tpl.seq.length]:tpl.seq[0];
 const mon=monday(today),wk=new Set(h.filter(s=>s.d>=mon).map(s=>s.d)).size;
 return{f,tpl,week,phase:ph,next,doneWeek:wk,goal:(pr&&pr.goal)||'masse',goalN:GOALS[(pr&&pr.goal)||'masse'],tips:tips(pr),explicit:!!(pr&&pr.prog&&pr.prog.f)}}

window.DuoProg={CAT,SES,TPL,GOALS,START,DEFAULT_F,freqOf,weekOf,phaseOf,presc,plan,tips};
})();
