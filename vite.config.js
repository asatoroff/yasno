import { defineConfig } from 'vite';
import { readdirSync, writeFileSync, existsSync, copyFileSync, createReadStream, statSync } from 'node:fs';
import { join } from 'node:path';
export default defineConfig({server:{allowedHosts:true},preview:{allowedHosts:true},plugins:[{name:'apk-download',configureServer(server){
  server.middlewares.use((req,res,next)=>{
    if (req.url?.split('?')[0] !== '/yasno.apk' || !['GET','HEAD'].includes(req.method) || !existsSync('yasno.apk')) return next();
    res.setHeader('Content-Type','application/vnd.android.package-archive');
    res.setHeader('Content-Disposition','attachment; filename="yasno.apk"');
    res.setHeader('Content-Length',statSync('yasno.apk').size);
    if (req.method === 'HEAD') return res.end();
    createReadStream('yasno.apk').pipe(res);
  });
},closeBundle(){if(existsSync('yasno.apk')) copyFileSync('yasno.apk','dist/yasno.apk');}},{name:'offline-cache',closeBundle(){
  const walk=(dir)=>readdirSync(dir,{withFileTypes:true}).flatMap(d=>d.isDirectory()?walk(join(dir,d.name)):[join(dir,d.name)]);
  const files=walk('dist').filter(f=>!f.endsWith('/yasno.apk')).map(f=>'/'+f.slice(5));
  writeFileSync('dist/sw.js',`const CACHE='yasno-v1';const FILES=${JSON.stringify(files)};self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;e.respondWith(caches.match(e.request).then(r=>r||(e.request.mode==='navigate'?caches.match('/index.html'):null)||fetch(e.request)));});`);
}}]});
