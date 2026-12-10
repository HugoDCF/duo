/* Les pages sont servies depuis le téléphone (instantané), et mises à jour en arrière-plan pour la prochaine ouverture */
const C='duo-v2';
const CORE=['./','seances/','timer/','diet/','accueil/','data/','login/','duo-app.js','manifest.webmanifest'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(CORE)).catch(()=>{}))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
 if(r.method!=='GET')return;
 if(u.origin!==location.origin&&!/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))return;
 e.respondWith(caches.open(C).then(async c=>{
   const hit=await c.match(r,{ignoreSearch:true});
   const net=fetch(r).then(res=>{if(res.ok||res.type==='opaque')c.put(r,res.clone());return res}).catch(()=>hit);
   if(hit){e.waitUntil(net.catch(()=>{}));return hit}
   return net;
 }));
});
