/* 123 Ludo: game phone mein save hoti hai, taake slow net par foran khule.
   Nayi version khud nahi lagti: loading screen par user "Haan" dabaye tab index.html use save karta hai. */
const C='ludo123-v1';
const CDN=/^(www\.gstatic\.com|fonts\.gstatic\.com|fonts\.googleapis\.com|cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net)$/;
self.addEventListener('install',e=>{
  /* sirf pehli baar save karein, pehle se saved game ko na badlein.
     force-cache: page abhi abhi download hua hai, use dobara download na karein */
  e.waitUntil(caches.open(C).then(async c=>{if(!await c.match('./'))await c.add(new Request('./',{cache:'force-cache'}))}).catch(()=>{}));
  self.skipWaiting();
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('ludo123-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);
  const page=r.mode==='navigate'&&u.origin===location.origin&&!u.pathname.endsWith('/download.html');
  if(!page&&!CDN.test(u.hostname))return;
  e.respondWith((async()=>{
    const c=await caches.open(C),key=page?'./':r;
    const old=await c.match(key);
    if(old)return old;
    const res=await fetch(page?new Request(u.href,{cache:'no-cache',credentials:'same-origin'}):r);
    if(res.ok||res.type==='opaque')await c.put(key,res.clone()).catch(()=>{});
    return res;
  })());
});
