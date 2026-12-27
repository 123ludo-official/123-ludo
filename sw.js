/* 123 Ludo: game phone mein save hoti hai, taake slow net par foran khule */
const C='ludo123-v2';
const CDN=/^(www\.gstatic\.com|fonts\.gstatic\.com|fonts\.googleapis\.com|cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net)$/;
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(C).then(c=>c.add(new Request('./',{cache:'reload'}))).catch(()=>{}));
  self.skipWaiting();
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>(x.startsWith('ludo123-')&&x!==C)||(x.startsWith('ludoassets-')&&x!==A)).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));
});
const A='ludoassets-6097616d';let zipJob=null;
/* assets.zip ek baar download hoti hai, phir tasveerein phone se aati hain */
function loadZip(){
  return zipJob||(zipJob=(async()=>{
    const res=await fetch('assets.zip?v=6097616d');if(!res.ok)throw new Error('zip');
    const b=await res.arrayBuffer(),d=new DataView(b),c=await caches.open(A),dec=new TextDecoder();
    for(let p=0;p+30<=b.byteLength&&d.getUint32(p,true)===0x04034b50;){
      const size=d.getUint32(p+18,true),nl=d.getUint16(p+26,true),start=p+30+nl+d.getUint16(p+28,true);
      const name=dec.decode(new Uint8Array(b,p+30,nl));
      await c.put('zimg/'+name,new Response(b.slice(start,start+size),{headers:{'Content-Type':'image/'+name.split('.').pop()}}));
      p=start+size;
    }
  })().catch(e=>{zipJob=null;throw e}));
}
async function asset(r){
  const c=await caches.open(A);let hit=await c.match(r);
  if(!hit){await loadZip();hit=await c.match(r)}
  return hit||new Response('',{status:404});
}
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(u.origin===location.origin&&u.pathname.includes('/zimg/'))e.respondWith(u.pathname.endsWith('/zimg/ok')?new Response('ok'):asset(e.request));
});
self.addEventListener('fetch',e=>{
  if(e.request.url.includes('/zimg/'))return;
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);
  const page=r.mode==='navigate'&&u.origin===location.origin;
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
