/* DuO : liens de la barre du bas + mode hors ligne */
(()=>{
const root=new URL('.',document.currentScript.src);
const PATHS=['accueil/','seances/','timer/','data/','diet/'];
document.querySelectorAll('nav.nav a').forEach((a,i)=>{if(PATHS[i]&&a.getAttribute('href')==='#')a.setAttribute('href',new URL(PATHS[i],root).href)});
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register(new URL('sw.js',root).href,{scope:root.href}).catch(()=>{});
})();
