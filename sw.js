// cache do jogo: arquivos e catálogo ficam guardados no aparelho; rede primeiro para não ficar desatualizado
const CACHE="name-it-v1";
self.addEventListener("install",e=>{self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(chaves=>Promise.all(chaves.filter(c=>c!==CACHE).map(c=>caches.delete(c)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
if(e.request.method!=="GET"||!e.request.url.startsWith(self.location.origin))return;
e.respondWith(fetch(e.request).then(resposta=>{
const copia=resposta.clone();caches.open(CACHE).then(c=>c.put(e.request,copia));return resposta;
}).catch(()=>caches.match(e.request)))});
