/* Toute l'app est copiée dans le téléphone à l'installation : elle s'ouvre sans réseau.
   Les nouveautés se téléchargent en arrière-plan et s'appliquent à l'ouverture suivante. */
const C='duo-seances-fin-force-v1';
const FILES=["./", "accueil/", "bilan/", "compte/", "duo-config.js", "duo-science.js", "duo-duel.js", "duo-sync.js", "duo-sante.js", "duo-programme.js", "data/", "diet/", "duo-app.js", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "img/0c524daabce0.png", "img/187b93f1d4dc.png", "img/2fc256d75d24.png", "img/4c9fdec921ce.jpg", "img/516ab805c567.png", "img/628f2cbd6f6f.png", "img/6c7e96a82c46.png", "img/7e81872a94e9.jpg", "img/807ba70d2712.png", "img/aee87738d948.jpg", "img/b07fe47b7f5b.png", "img/bab847264c2a.png", "img/bd8c4c66b611.png", "img/d8feb4ff89c7.png", "img/dbb3663ecbf5.png", "img/fd283fa05781.png", "login/", "login/duo-logo-mascotte.png", "login/foret-bleue.jpg", "login/foret-cyan.jpg", "login/foret-jaune.jpg", "login/foret-lime.jpg", "login/foret-orange.jpg", "login/foret-rose.jpg", "login/foret-rouge.jpg", "login/foret-violet.jpg", "login/gag-01.png", "login/mascotte-p1.png", "login/mascotte-p2.png", "login/mascotte-p3.png", "login/mascotte-p4.png", "login/salle-bleue.jpg", "login/salle-cyan.jpg", "login/salle-jaune.jpg", "login/salle-lime.jpg", "login/salle-orange.jpg", "login/salle-rose.jpg", "login/salle-rouge.jpg", "login/salle-violet.jpg", "login/salle.jpg", "manifest.webmanifest", "mascotte-dodo.png", "seances/", "timer/", "img/rangs/rang-01-bois.png", "img/rangs/rang-02-pierre.png", "img/rangs/rang-03-fer.png", "img/rangs/rang-04-bronze.png", "img/rangs/rang-05-argent.png", "img/rangs/rang-06-or.png", "img/rangs/rang-07-platine.png", "img/rangs/rang-08-emeraude.png", "img/rangs/rang-09-diamant.png", "img/rangs/rang-10-meteorite.png"];
const FONTS='duo-fonts';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C&&k!==FONTS).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
 if(r.method!=='GET')return;
 if(/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){
   e.respondWith(caches.open(FONTS).then(async c=>{const hit=await c.match(r);if(hit)return hit;const res=await fetch(r);if(res.ok||res.type==='opaque')c.put(r,res.clone());return res}));return}
 if(u.origin!==location.origin)return;
 /* depuis le téléphone d'abord : instantané, et marche sans réseau */
 e.respondWith(caches.open(C).then(async c=>(await c.match(r,{ignoreSearch:true}))||fetch(r).then(res=>{if(res.ok)c.put(r,res.clone());return res})));
});
