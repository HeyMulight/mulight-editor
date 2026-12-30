// Scoped to the local workspace. Only navigations are intercepted. Never cache audio or private projects.
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 if(e.request.mode!=='navigate'||!e.request.url.startsWith(self.registration.scope))return
 e.respondWith(fetch(e.request).catch(()=>new Response('<!doctype html><meta charset="utf-8"><title>沐光 · 正在重连</title><style>body{background:#101114;color:#f9f7f4;font:16px system-ui;padding-top:32vh;text-align:center}small{color:#aaa}button{margin:16px;padding:9px 18px;background:#ffa36c;border:none;border-radius:8px}</style><p>正在重新连接沐光剪辑台…</p><small>如果已关闭服务，双击桌面「沐光剪辑台」或工作区 outputs 里的启动器。</small><br><button onclick="location.reload()">重试</button><script>setInterval(async()=>{try{let r=await fetch("'+new URL("health",self.registration.scope).href+'",{cache:"no-store"});if(r.ok&&(await r.json()).instance)location.reload()}catch{}},2000)</script>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})))
})
