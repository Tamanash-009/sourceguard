/* Generated shell listing at build time. Same-origin assets only. */
const CACHE = "sourceguard-build";
const SHELL = /* BUILD_SHELL */ [];
self.addEventListener("install",(event)=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener("activate",(event)=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("sourceguard-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",(event)=>{
  const request=event.request;
  const url=new URL(request.url);
  if(request.method!=="GET"||url.origin!==self.location.origin)return;
  if(request.mode==="navigate"){
    event.respondWith(fetch(request).then(response=>response.ok?response:caches.match(url.pathname).then(cached=>cached||response)).catch(()=>caches.match(url.pathname).then(cached=>cached||Response.error())));return;
  }
  event.respondWith(caches.match(request).then(cached=>cached||caches.match(url.pathname)).then(cached=>cached||fetch(request)));
});
