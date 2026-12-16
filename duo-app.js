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
/* Glisser vers le bas une fenêtre qui s'ouvre du bas (celles qui ont une poignée) pour la fermer, comme sur iPhone. */
(()=>{let sh=null,y0=0,dy=0,t0=0,on=false;
const sheetOf=t=>{for(let e=t;e&&e!==document.body;e=e.parentElement){if([...e.children].some(c=>c.classList.contains('grab')))return e}return null};
const shut=s=>{const sc=document.getElementById('scrim');let ok=false;
  if(sc&&getComputedStyle(sc).pointerEvents!=='none'){sc.click();ok=true}
  else{const b=s.querySelector('[aria-label="Fermer"],.x,#close');if(b){b.click();ok=true}}
  /* filet : si la page n'a pas fermé cette fenêtre-là, on la ferme nous-mêmes */
  if(ok&&s.classList.contains('on')){s.classList.remove('on');if(sc&&!document.querySelector('.on.sheet,.on.pad,.on[class*=sheet]'))sc.classList.remove('on')}
  return ok};
addEventListener('touchstart',e=>{sh=null;const s=sheetOf(e.target);if(!s)return;
  /* une liste qui défile dans la fenêtre : on la laisse défiler tant qu'elle n'est pas en haut */
  for(let x=e.target;x&&x!==s.parentElement;x=x.parentElement)if(x.scrollTop>0)return;
  sh=s;y0=e.touches[0].clientY;dy=0;t0=Date.now();on=false},{passive:true});
addEventListener('touchmove',e=>{if(!sh)return;dy=e.touches[0].clientY-y0;
  if(!on){if(dy>8){on=true;sh.style.transition='none'}else{if(dy<-4)sh=null;return}}
  if(e.cancelable)e.preventDefault();sh.style.transform=`translateY(${Math.max(0,dy)}px)`},{passive:false});
const end=()=>{if(!sh)return;const s=sh;sh=null;if(!on)return;const v=dy/Math.max(1,Date.now()-t0);
  s.style.transition='transform .25s ease';
  if((dy>110||(v>.5&&dy>40))&&shut(s)){s.style.transform='translateY(110%)';setTimeout(()=>{s.style.transition='none';s.style.transform='';requestAnimationFrame(()=>{s.style.transition=''})},300)}
  else{s.style.transform='';setTimeout(()=>{s.style.transition=''},260)}};
addEventListener('touchend',end);addEventListener('touchcancel',end);
})();
