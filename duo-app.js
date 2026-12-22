/* flamme du jour : on note chaque jour où l'app est ouverte */
try{const k='duo-open',o=JSON.parse(localStorage.getItem(k)||'{}'),d=new Date(),t=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;o.me=o.me||[];if(!o.me.includes(t)){o.me.push(t);o.me=o.me.slice(-400);localStorage.setItem(k,JSON.stringify(o))}}catch(e){}
/* DuO : barre du bas. Dans l'app (coquille), on change d'onglet sans recharger. */
(()=>{
const root=new URL('.',document.currentScript.src);
const TABS=['accueil','seances','timer','data','diet'];
let shell=null;try{if(parent!==window&&parent.duoShow)shell=parent}catch(e){}
if(shell){
  window.duoGo=(name,reload)=>shell.duoShow(name,reload);
  window.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('nav.nav a');if(!a)return;
    const i=[...a.parentNode.querySelectorAll('a')].indexOf(a);if(i<0||!TABS[i])return;
    e.preventDefault();e.stopImmediatePropagation();shell.duoShow(TABS[i])},true);
}else{
  document.querySelectorAll('nav.nav a').forEach((a,i)=>{if(TABS[i]&&a.getAttribute('href')==='#')a.setAttribute('href',new URL(TABS[i]+'/',root).href)});
  if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))navigator.serviceWorker.register(new URL('sw.js',root).href,{scope:root.href}).catch(()=>{});
}
})();
/* Gestes de retour, comme sur iPhone (en app installée, iOS n'en donne aucun : on les fait nous-mêmes).
   1. Glisser vers le bas une fenêtre qui s'ouvre du bas (celles qui ont une poignée) : elle se ferme.
   2. Glisser depuis le bord gauche de l'écran : on revient en arrière (fenêtre ouverte, sous-page, puis onglet d'avant). */
(()=>{
let shell=null;try{if(parent!==window&&parent.duoShow)shell=parent}catch(e){}
const tab=(()=>{try{return frameElement&&frameElement.title}catch(e){return null}})();
/* style : pas de rebond dans les fenêtres (sinon iOS fait défiler au lieu de nous laisser fermer), poignée plus facile à attraper */
const st=document.createElement('style');
st.textContent=`.duo-sh{overscroll-behavior:none}.duo-sh .grab{position:relative;touch-action:none}.duo-sh .grab::before{content:"";position:absolute;left:-60px;right:-60px;top:-14px;bottom:-14px}
#duo-edge{position:fixed;left:0;top:50%;z-index:9999;width:44px;height:44px;margin-top:-22px;border-radius:50%;display:grid;place-items:center;background:rgba(40,40,44,.92);color:#fff;box-shadow:0 4px 18px rgba(0,0,0,.5);pointer-events:none;opacity:0;transform:translateX(-50px)}
#duo-edge svg{width:22px;height:22px}#duo-edge.go{background:var(--a,#fff);color:var(--ink,#000)}`;
(document.head||document.documentElement).appendChild(st);
const vis=e=>{if(!e||!e.isConnected||e.hidden||e.disabled)return false;const r=e.getBoundingClientRect();if(!r.width||!r.height||r.right<=0||r.left>=innerWidth||r.top>=innerHeight-2||r.bottom<=0)return false;
  for(let x=e;x&&x.nodeType===1;x=x.parentElement){const c=getComputedStyle(x);if(c.visibility==='hidden'||c.display==='none'||+c.opacity===0||c.pointerEvents==='none')return false}return true};
/* fenêtres du bas : tout bloc qui contient une poignée .grab */
const sheets=()=>[...document.querySelectorAll('.grab')].map(g=>g.parentElement).filter(Boolean);
sheets().forEach(s=>s.classList.add('duo-sh'));
new MutationObserver(()=>sheets().forEach(s=>s.classList.contains('duo-sh')||s.classList.add('duo-sh'))).observe(document.documentElement,{childList:true,subtree:true});
const openSheet=()=>{const o=sheets().filter(s=>{const r=s.getBoundingClientRect();return r.height>0&&r.top<innerHeight-40&&getComputedStyle(s).visibility!=='hidden'});
  o.sort((a,b)=>(+getComputedStyle(b).zIndex||0)-(+getComputedStyle(a).zIndex||0));return o[0]||null};
const sheetOf=t=>{for(let e=t;e&&e!==document.body;e=e.parentElement){if(e.classList&&e.classList.contains('duo-sh'))return e}return null};
const shut=s=>{const sc=document.getElementById('scrim');let ok=false;
  if(sc&&getComputedStyle(sc).pointerEvents!=='none'){sc.click();ok=true}
  else{const b=[...s.querySelectorAll('[aria-label="Fermer"],.x,#close')].find(vis);if(b){b.click();ok=true}}
  /* filet : si la page n'a pas fermé cette fenêtre-là, on la ferme nous-mêmes */
  if(ok&&s.classList.contains('on')){s.classList.remove('on');if(sc&&!document.querySelector('.duo-sh.on'))sc.classList.remove('on')}
  return ok};
/* bouton « retour » visible : d'abord dans la fenêtre ouverte, sinon dans la page */
const BACK='#rBack,#bk,#back,.bk,.back,[aria-label="Retour"],[data-back],#toS';
const backBtn=root=>[...(root||document).querySelectorAll(BACK)].find(vis)||null;
/* que fait un retour maintenant ? (null = rien à faire, on laisse le geste à la page) */
function backAction(){const s=openSheet();
  if(s){const b=backBtn(s);return{el:s,run:()=>b?(b.isConnected&&b.click()):shut(s)}}
  const b=backBtn(document);if(b)return{el:document.querySelector('.pane.on'),run:()=>{if(b.isConnected&&vis(b))b.click()}};
  if(shell&&shell.duoBack&&tab&&shell.duoCanBack&&shell.duoCanBack(tab))return{el:null,run:()=>shell.duoBack()};
  return null}
window.duoBackAction=backAction;
const edge=document.createElement('div');edge.id='duo-edge';edge.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
let g=null;/* geste en cours */
addEventListener('touchstart',e=>{g=null;if(e.touches.length>1)return;const t=e.touches[0],x=t.clientX,y=t.clientY;
  /* bord gauche : retour */
  if(x<=26){const a=backAction();if(a){g={k:'edge',a,x0:x,y0:y,dx:0,t0:Date.now(),on:false};return}}
  const s=sheetOf(e.target);if(!s)return;
  /* une liste qui défile dans la fenêtre : on la laisse défiler tant qu'elle n'est pas en haut */
  for(let el=e.target;el&&el!==s.parentElement;el=el.parentElement)if(el.scrollTop>0)return;
  g={k:'sheet',s,x0:x,y0:y,dy:0,t0:Date.now(),on:false}},{passive:true,capture:true});
addEventListener('touchmove',e=>{if(!g)return;const t=e.touches[0],dx=t.clientX-g.x0,dy=t.clientY-g.y0;
  if(g.k==='sheet'){
    if(!g.on){
      /* dès le 1er mouvement on décide : vers le bas = on prend la main tout de suite (sinon iOS commence à défiler et ne nous rend plus le geste) */
      if(dy<0||Math.abs(dx)>Math.abs(dy)){if(Math.abs(dx)+Math.abs(dy)>3)g=null;return}
      if(e.cancelable)e.preventDefault();
      if(dy>6){g.on=true;g.s.style.transition='none'}else return}
    if(e.cancelable)e.preventDefault();g.dy=dy;g.s.style.transform=`translateY(${Math.max(0,dy)}px)`;return}
  /* bord gauche */
  if(!g.on){if(Math.abs(dy)>Math.abs(dx)||dx<0){if(Math.abs(dx)+Math.abs(dy)>6)g=null;return}
    if(e.cancelable)e.preventDefault();if(dx<8)return;g.on=true;document.body.appendChild(edge);if(g.a.el)g.a.el.style.transition='none'}
  if(e.cancelable)e.preventDefault();g.dx=dx;const p=Math.min(1,dx/110);
  edge.style.opacity=p;edge.style.transform=`translateX(${-50+Math.min(dx,130)*.55}px)`;edge.classList.toggle('go',dx>90);
  if(g.a.el)g.a.el.style.transform=`translateX(${Math.max(0,dx)*.45}px)`},{passive:false,capture:true});
const end=e=>{if(!g)return;const G=g;g=null;if(!G.on)return;const cancel=e.type==='touchcancel',ms=Math.max(1,Date.now()-G.t0);
  if(G.k==='sheet'){const s=G.s,dy=G.dy,v=dy/ms;s.style.transition='transform .25s ease';
    if(!cancel&&(dy>110||(v>.5&&dy>40))&&shut(s)){s.style.transform='translateY(110%)';setTimeout(()=>{s.style.transition='none';s.style.transform='';requestAnimationFrame(()=>{s.style.transition=''})},300)}
    else{s.style.transform='';setTimeout(()=>{s.style.transition=''},260)}
    return}
  const dx=G.dx,v=dx/ms,ok=!cancel&&(dx>90||(v>.45&&dx>40)),el=G.a.el;
  edge.style.transition='opacity .2s,transform .2s';edge.style.opacity=0;edge.style.transform='translateX(-50px)';setTimeout(()=>{edge.style.transition='';edge.remove()},220);
  if(el){el.style.transition='transform .22s ease';el.style.transform='';setTimeout(()=>{el.style.transition=''},240)}
  if(ok)G.a.run()};
addEventListener('touchend',end);addEventListener('touchcancel',end);
})();
/* Barre du bas : creux et bulle sous l'onglet actif. Chaque page a sa barre ; quand on change d'onglet, celle qui s'affiche
   part de la position de l'onglet d'avant, et la bulle saute jusqu'à la sienne. */
(()=>{
const nav=document.querySelector('nav.nav');if(!nav)return;
const box=nav.querySelector('.in'),links=[...box.querySelectorAll('a')],me=links.findIndex(a=>a.hasAttribute('aria-current'));if(me<0)return;
const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg'),path=document.createElementNS(NS,'path'),ball=document.createElement('i');
svg.setAttribute('class','nbar');svg.setAttribute('aria-hidden','true');svg.appendChild(path);ball.className='nball';nav.insertBefore(svg,box);nav.insertBefore(ball,box);
const HALF=50,DEEP=30,REST=2,JUMP=46,MS=520;
const at=i=>nav.clientWidth*(i+.5)/links.length;
/* bord haut de la barre, avec un creux centré en c, k = profondeur de 0 à 1 */
const draw=(c,k)=>{const w=nav.clientWidth,h=nav.clientHeight,d=DEEP*k;
  path.setAttribute('d',`M-80 0H${c-HALF}C${c-HALF+24} 0 ${c-HALF+22} ${d} ${c} ${d}S${c+HALF-24} 0 ${c+HALF} 0H${w+80}V${h}H-80Z`)};
const put=(x,y)=>{ball.style.transform=`translate(${x}px,${y}px)`};
const rest=()=>{draw(at(me),1);put(at(me),REST)};
let raf=0;
const calm=matchMedia('(prefers-reduced-motion:reduce)');
function from(i){cancelAnimationFrame(raf);if(i===me||!links[i]||calm.matches||!nav.clientWidth){rest();return}
  const icon=j=>links[j].querySelector('svg');
  icon(i).animate([{transform:'translateY(-23px)',opacity:0},{transform:'none',opacity:1}],{duration:260,easing:'ease-out'});
  icon(me).animate([{transform:'none',opacity:0},{transform:'none',opacity:0,offset:.5},{transform:'translateY(-23px)',opacity:1}],{duration:MS,easing:'ease-out'});
  const t0=performance.now(),a=at(i),b=at(me);
  const step=t=>{const p=Math.min(1,Math.max(0,(t-t0)/MS)),e=p<.5?2*p*p:1-2*(1-p)*(1-p);
    put(a+(b-a)*e,REST-JUMP*Math.sin(Math.PI*p));
    /* le creux de départ se referme, puis celui d'arrivée s'ouvre avec un léger rebond */
    if(p<.45)draw(a,1-p/.45);else{const q=(p-.45)/.55;draw(b,1+2.2*Math.pow(q-1,3)+1.2*Math.pow(q-1,2))}
    if(p<1)raf=requestAnimationFrame(step);else rest()};
  step(t0);raf=requestAnimationFrame(step)}
new ResizeObserver(()=>{cancelAnimationFrame(raf);rest()}).observe(nav);
rest();window.duoNavFrom=from;
})();
