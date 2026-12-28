/* يحفظ التطبيق نفسه في الهاتف ليفتح فوراً ولو دون إنترنت */
const CACHE='worklog-shell-v1';
const FB='https://www.gstatic.com/firebasejs/10.12.2/firebase-';
const LIBS=['app','auth','firestore'].map(n=>FB+n+'-compat.js');
const usable=r=>r&&(r.ok||r.type==='opaque');
const save=async(req,res)=>{if(usable(res))await (await caches.open(CACHE)).put(req,res.clone());return res};

self.addEventListener('install',e=>{
  self.skipWaiting();
  e.waitUntil((async()=>{
    const pages=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const urls=[...pages.map(p=>p.url.split(/[?#]/)[0]).filter(u=>u.startsWith(self.registration.scope)),...LIBS];
    await Promise.all(urls.map(u=>fetch(u,u.startsWith(FB)?{mode:'no-cors'}:{}).then(r=>save(u,r)).catch(()=>{})));
  })());
});
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('worklog-shell-')&&k!==CACHE)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  const req=e.request,url=new URL(req.url);
  if(req.method!=='GET')return;
  const page=req.mode==='navigate'&&url.origin===location.origin;
  const asset=req.url.startsWith(FB)||url.hostname==='fonts.googleapis.com'||url.hostname==='fonts.gstatic.com';
  if(!page&&!asset)return;
  const key=page?url.origin+url.pathname:req;
  const hit=caches.open(CACHE).then(c=>c.match(key));
  const net=()=>fetch(req).then(r=>save(key,r));
  /* الصفحة: من الهاتف فوراً، وتُحدَّث في الخلفية للمرة القادمة */
  if(page){
    const fresh=net();
    e.waitUntil(fresh.catch(()=>{}));
    e.respondWith(hit.then(h=>h||fresh));
  }else e.respondWith(hit.then(h=>h||net()));
});
