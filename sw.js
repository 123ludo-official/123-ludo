/* 123 Ludo: game phone mein save hoti hai, taake slow net par foran khule */
const C='ludo123-v1';
const CDN=/^(www\.gstatic\.com|fonts\.gstatic\.com|fonts\.googleapis\.com|cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net)$/;
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(C).then(c=>c.add(new Request('./',{cache:'reload'}))).catch(()=>{}));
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
    if(old&&!page)return old;
    /* page: saved copy foran dikhao, nayi copy peeche download karo */
    const net=fetch(page?new Request(u.href,{cache:'no-cache',credentials:'same-origin'}):r).then(async res=>{
      if(res.ok||res.type==='opaque')await c.put(key,res.clone()).catch(()=>{});
      return res;
    });
    if(old){e.waitUntil(net.catch(()=>{}));return old}
    return net;
  })());
});
