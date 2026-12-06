const CACHE='mylife-premium-v16';
const BASE='/mypersnlapp/';
const FILES=[BASE,BASE+'index.html',BASE+'styles.css',BASE+'app.js',BASE+'manifest.webmanifest',BASE+'icons/icon-192.png',BASE+'icons/icon-512.png'];
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(FILES);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith('mylife-premium-')&&key!==CACHE).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  const isAppFile=url.origin===self.location.origin&&(
    request.mode==='navigate'||url.pathname.endsWith('/index.html')||
    url.pathname.endsWith('/app.js')||url.pathname.endsWith('/styles.css')||
    url.pathname.endsWith('/manifest.webmanifest')||url.pathname.endsWith('/sw.js')
  );
  if(isAppFile){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      try{
        const fresh=await fetch(request,{cache:'no-store'});
        if(fresh&&fresh.ok)await cache.put(request,fresh.clone());
        return fresh;
      }catch(error){
        const cached=await cache.match(request);
        if(cached)return cached;
        throw error;
      }
    })());
  }else{
    event.respondWith(caches.match(request).then(cached=>cached||fetch(request)));
  }
});