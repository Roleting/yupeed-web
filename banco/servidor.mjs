import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
const raiz=path.resolve(process.argv[2]??'.'),puerto=+(process.argv[3]??4400);
const tipos={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.glb':'model/gltf-binary','.bin':'application/octet-stream','.webp':'image/webp','.woff2':'font/woff2','.mp4':'video/mp4'};
http.createServer((q,s)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
 for(const b of [raiz,path.join(raiz,'public')]){const f=path.join(b,u);if(f.startsWith(raiz)&&fs.existsSync(f)&&fs.statSync(f).isFile()){s.writeHead(200,{'content-type':tipos[path.extname(f)]??'application/octet-stream','cache-control':'no-store'});return fs.createReadStream(f).pipe(s)}}
 s.writeHead(404);s.end('no')}).listen(puerto,()=>console.log('http://localhost:'+puerto));
