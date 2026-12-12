/* DuO : programme d'entraînement (sans réseau). Lu par Séances.

   Construit avec Hugo à partir de ses exercices, sur les machines d'ON AIR (Hammer Strength, Life Fitness, poulies).
   Épaules sensibles chez Hugo : seulement haltères légers et poulies, pas de développé au-dessus de la tête. Pas de soulevé de terre.
   3 séries par exercice (choix de Hugo) : 9 séries par muscle et par séance, le plafond utile ; le volume de la semaine monte avec le nombre de séances.
   Principes scientifiques retenus :
   - 10 à 20 séries dures par muscle et par semaine (Schoenfeld 2017) ; au-delà de 6 à 8 séries pour un muscle
     dans la même séance, les séries en plus rapportent peu : 3 exercices max sur un muscle, 2 à 3 séries chacun ;
   - chaque muscle 2 fois par semaine fait mieux qu'une fois (Schoenfeld 2016) : Pecs / Dos / Jambes en rotation,
     la séance proposée est toujours la suivante ; 2 séances par semaine = minimum, 3 = l'idéal fixé, 4 à 6 = encore mieux ;
   - séries finies à 1 à 3 reps de l'échec, double progression (quand toutes les séries touchent le haut de la fourchette,
     la charge monte d'un cran : calculé par Séances dans « Objectif ») ;
   - exercices qui étirent le muscle sous charge : écarté à la poulie, extension triceps au-dessus de la tête, curl sur banc incliné,
     leg curl assis (Maeo 2021, 2023 ; Pedrosa 2022) ;
   - blocs de 6 semaines : 2 semaines d'apprentissage (premier bloc seulement), montée des charges, semaine légère à la fin ;
   - objectif du bilan physique : en sèche on garde les charges lourdes et on enlève une série d'isolation (récupération
     plus faible en déficit), + 10 min de marche inclinée ; en prise de masse, une série de plus sur l'isolation en fin de bloc.
   Le nombre de séances visé par semaine est rangé dans le profil (duo-diet-v3.prof.me.prog = {f, start}), synchronisé. */
(()=>{
const START='2026-12-12';/* départ officiel des deux comptes */
const DEFAULT_F=3;
const pd=s=>new Date(s+'T12:00');
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const monday=d=>{const x=new Date(d);x.setHours(12,0,0,0);x.setDate(x.getDate()-(x.getDay()+6)%7);return iso(x)};

/* catalogue : g = zone (comme Data), c = mouvement de base, std = paliers de force (charge max estimée / poids du corps),
   st0 = charge de départ en part du poids du corps quand il n'y a pas encore d'historique */
const CAT={
 /* poussée */
 'Développé couché haltères':{m:'Banc plat, haltères, par main',inc:2,g:'pecs',c:1,std:[0,.17,.25,.33,.42,.5,.6],st0:.2},
 'Écarté poulie haute':{m:'Vis-à-vis, de haut en bas (bas des pecs)',inc:2.5,g:'pecs',st0:.1},
 'Écarté poulie basse':{m:'Vis-à-vis, de bas en haut (haut des pecs)',inc:2.5,g:'pecs',st0:.08},
 'Dips assistés':{m:'Machine dips, contrepoids (buste penché)',inc:5,g:'pecs',c:1},
 'Élévations frontales':{m:'Poulie ou haltères légers, sans douleur',inc:1.25,g:'pecs',st0:.05},
 'Élévations arrière':{m:'Buste penché, poulie ou haltères légers (arrière d’épaules)',inc:1.25,g:'pecs',st0:.04},
 'Élévations latérales':{m:'Sur le côté, poulie ou haltères légers, sans douleur',inc:1.25,g:'pecs',st0:.05},
 'Extension triceps au-dessus de la tête':{m:'Poulie, corde, dos à la poulie',inc:2.5,g:'pecs',st0:.25},
 'Extension triceps':{m:'Poulie haute, le long du corps',inc:2.5,g:'pecs'},
 /* tirage */
 'Tirage vertical':{m:'Poulie haute ou tractions',inc:5,g:'dos',c:1},
 'Tirage horizontal':{m:'Poulie basse ou machine Hammer',inc:5,g:'dos',c:1},
 'Pull-over poulie':{m:'Poulie haute, bras tendus, barre vers le bassin',inc:2.5,g:'dos',st0:.3},
 'Curl sur banc incliné':{m:'Debout face au dossier incliné, haltères, par main',inc:2,g:'dos',st0:.1},
 'Curl marteau':{m:'Haltères debout, par main',inc:2,g:'dos'},
 'Curl assis':{m:'Assis dos au dossier, bras de chaque côté, balancier sans triche',inc:5,g:'dos',st0:.25},
 /* jambes */
 'Hack squat':{m:'Ou pendulum, ou presse : garde la même machine sur tout le bloc',inc:10,g:'jambes',c:1,st0:.6},
 'Leg extension':{m:'Machine quadriceps',inc:5,g:'jambes'},
 'Leg curl assis':{m:'Machine ischios, assis',inc:5,g:'jambes'},
 'Soulevé de terre roumain':{m:'Barre ou haltères, jambes presque tendues',inc:2.5,g:'jambes',c:1,std:[0,.6,.85,1.1,1.4,1.7,2],st0:.5},
 'Extension lombaire':{m:'Banc 45°, fessiers et ischios serrés, sans cambrer',inc:5,g:'jambes',st0:0},
 'Mollets à la machine':{m:'Machine mollets, pause en bas',inc:5,g:'jambes',st0:.6},
 'Crunch à la poulie':{m:'Poulie haute, à genoux',inc:5,g:'jambes'},
 /* anciens exercices : gardés pour l'historique et le rank */
 'Squat barre':{m:'Cage à squat',inc:2.5,g:'jambes',c:1},
 'Presse à cuisses':{m:'Presse 45°',inc:10,g:'jambes',c:1},
 'Rowing assis':{m:'Machine rowing',inc:5,g:'dos',c:1},
 'Curl barre EZ':{m:'Barre EZ',inc:2.5,g:'dos'},
 'Développé couché':{m:'Banc plat, barre',inc:2.5,g:'pecs',c:1},
 'Développé incliné':{m:'Haltères, par main',inc:2,g:'pecs',c:1},
 'Pec deck':{m:'Machine écarté',inc:5,g:'pecs'}
};

/* séances : [exercice, séries, [reps min, max]] dans l'ordre conseillé (gros mouvements d'abord) */
const SES={
 pecs:{name:'Pecs / épaules / triceps',ex:[['Développé couché haltères',3,[6,10]],['Écarté poulie haute',3,[10,15]],['Écarté poulie basse',3,[10,15]],['Dips assistés',3,[6,12]],['Extension triceps au-dessus de la tête',3,[10,15]],['Extension triceps',3,[10,15]],['Élévations frontales',2,[12,15]],['Élévations arrière',2,[12,20]],['Élévations latérales',3,[12,20]]]},
 dos:{name:'Dos / biceps',ex:[['Tirage vertical',3,[8,12]],['Tirage horizontal',3,[8,12]],['Pull-over poulie',3,[10,15]],['Curl sur banc incliné',3,[8,12]],['Curl marteau',3,[10,12]],['Curl assis',3,[10,12]]]},
 jambes:{name:'Jambes / abdos',ex:[['Hack squat',3,[6,10]],['Leg curl assis',3,[10,15]],['Leg extension',3,[10,15]],['Extension lombaire',3,[10,15]],['Mollets à la machine',3,[10,15]],['Crunch à la poulie',3,[10,15]]]}
};

const TPL={k:'ppl',n:'Pecs · Dos · Jambes',seq:['pecs','dos','jambes'],why:'Une zone par séance, toujours dans le même ordre : l’app te propose la suivante. Plus tu viens souvent, plus chaque muscle revient vite : à 3 séances il bosse 1 fois par semaine, à 6 séances 2 fois.'};
const FREQ={2:'Le minimum : chaque muscle tous les 10 jours environ',3:'L’idéal fixé : chaque muscle 1 fois par semaine',4:'Mieux : chaque muscle 1,3 fois par semaine',5:'Encore mieux : chaque muscle 1,7 fois par semaine',6:'Le max : chaque muscle 2 fois par semaine'};
const DAYS={2:['Lun','Jeu'],3:['Lun','Mer','Ven'],4:['Lun','Mar','Jeu','Ven'],5:['Lun','Mar','Mer','Ven','Sam'],6:['Lun','Mar','Mer','Jeu','Ven','Sam']};
const GOALS={masse:'Prise de masse',seche:'Sèche',recompo:'Recompo'};

function freqOf(pr){const f=pr&&pr.prog&&+pr.prog.f;return f>=2&&f<=6?f:DEFAULT_F}
function weekOf(pr,today){const s=(pr&&pr.prog&&pr.prog.start)||START,d=Math.floor((pd(iso(today||new Date()))-pd(s))/864e5);return Math.max(1,Math.floor(d/7)+1)}
/* blocs de 6 semaines ; l'apprentissage n'a lieu qu'au premier bloc */
function phaseOf(week){const c=Math.floor((week-1)/6),w=(week-1)%6+1;
 if(w===6)return{k:'deload',n:'Semaine légère',rir:3,c:c+1,w,txt:'Moitié des séries, charges −10 %. Le corps encaisse les progrès du bloc, tu repars plus fort la semaine d’après.'};
 if(w<=2&&c===0)return{k:'learn',n:'Apprentissage',rir:3,c:c+1,w,txt:'On apprend les mouvements : charges confortables, garde 3 reps en réserve, technique parfaite.'};
 if(w<=3)return{k:'prog',n:'Progression',rir:2,c:c+1,w,txt:'On monte les charges dès que toutes les séries touchent le haut de la fourchette. Garde 2 reps en réserve.'};
 return{k:'over',n:'Surcharge',rir:1,c:c+1,w,txt:'On pousse : 1 rep en réserve, la dernière série peut aller à l’échec sur les machines et les poulies.'}}

/* séries et reps pour une personne, selon son objectif et la phase */
function presc(t,pr,week){const ph=phaseOf(week),goal=(pr&&pr.goal)||'masse';
 return SES[t].ex.map(([n,s,r])=>{const iso1=!CAT[n].c;let x=s;
  if(ph.k==='learn')x=Math.max(2,s-1);
  else if(ph.k==='deload')x=Math.max(1,Math.ceil(s/2));
  else{if(goal==='seche'&&iso1)x=Math.max(2,s-1);if(ph.k==='over'&&goal==='masse'&&iso1&&s<3)x=s+1}
  return{n,s:x,r:r.slice(),rir:ph.rir}})}

function tips(pr){const g=(pr&&pr.goal)||'masse';
 if(g==='seche')return{fin:'Finisher : 10 min de marche inclinée (pente 10 %, 5 km/h)',list:['Garde des charges lourdes : c’est ce qui dit à ton corps de garder (et même gagner) du muscle pendant la sèche.','Après chaque séance : 10 min de marche inclinée sur le tapis.','Vise 10 000 pas par jour, c’est le cardio le plus facile à tenir.','Perds 0,5 à 1 % de ton poids par semaine, pas plus : au-delà tu perds du muscle. La Diet est réglée là-dessus.']};
 if(g==='recompo')return{fin:'',list:['Calories à l’équilibre et protéines hautes (voir Diet) : tu prends du muscle en perdant un peu de gras.','Vise 8 000 à 10 000 pas par jour.','La progression des charges est ton meilleur indicateur.']};
 return{fin:'',list:['Petit surplus (environ +200 à +300 kcal, voir Diet) : assez pour construire, pas assez pour prendre du gras.','Vise 8 000 pas par jour pour rester sec pendant la prise.','Dors 8 h : c’est la nuit que le muscle se construit.']}}

/* plan d'une personne : semaine, phase, prochaine séance, séances faites cette semaine */
function plan(pr,hist,today){today=today||new Date();const f=freqOf(pr),week=weekOf(pr,today),ph=phaseOf(week);
 const h=(hist||[]).filter(s=>s&&s.d&&s.t).slice().sort((a,b)=>a.d.localeCompare(b.d));
 const last=h.filter(s=>TPL.seq.includes(s.t)).pop(),next=last?TPL.seq[(TPL.seq.indexOf(last.t)+1)%TPL.seq.length]:TPL.seq[0];
 const mon=monday(today),wk=new Set(h.filter(s=>s.d>=mon).map(s=>s.d)).size;
 return{f,tpl:{...TPL,f,days:DAYS[f]},week,phase:ph,next,doneWeek:wk,goal:(pr&&pr.goal)||'masse',goalN:GOALS[(pr&&pr.goal)||'masse'],tips:tips(pr),explicit:!!(pr&&pr.prog&&pr.prog.f)}}

window.DuoProg={CAT,SES,TPL,FREQ,DAYS,GOALS,START,DEFAULT_F,freqOf,weekOf,phaseOf,presc,plan,tips};
})();
