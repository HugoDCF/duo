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
