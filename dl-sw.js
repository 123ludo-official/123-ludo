const C='123ludo-dl-v1',P=new URL('download.html',self.location).href;
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.add(new Request(P,{cache:'reload'}))))});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
/* pehle net se taza page; net na ho ya error aaye to mehfooz page */
self.addEventListener('fetch',e=>{
  if(e.request.mode!=='navigate')return;
  e.respondWith(fetch(e.request).then(r=>{
    if(!r.ok)throw 0;
    const x=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(P,x)));return r;
  }).catch(()=>caches.match(P).then(m=>m||Response.error())));
});
