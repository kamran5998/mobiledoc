import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname,sep} from 'node:path';
import {nodeAdapter} from './src/http.js';
const root=fileURLToPath(new URL('./public/',import.meta.url));
if((process.env.ADMIN_PASSWORD||'').length<16)throw Error('Set ADMIN_PASSWORD to at least 16 characters in .env or hosting settings.');
const mimes={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.webmanifest':'application/manifest+json'};
createServer(async(req,res)=>{try{
 const origin=(process.env.RENDER||req.socket.encrypted?'https://':'http://')+req.headers.host,path=decodeURIComponent(new URL(req.url,origin).pathname);
 if(/^\/(api|media|evidence|sellphoto)\//.test(path))return await nodeAdapter(req,res,path,origin);
 const file=resolve(root,'.'+(path==='/'?'/index.html':path));
 if(!file.startsWith(resolve(root)+sep)||!mimes[extname(file)])throw Error();
 const bytes=await readFile(file);res.writeHead(200,{'Content-Type':mimes[extname(file)],'X-Content-Type-Options':'nosniff'});res.end(bytes);
 }catch{if(!res.headersSent)res.writeHead(404);res.end('Not found')}
}).listen(Number(process.env.PORT)||3000,'0.0.0.0',()=>console.log('MobileDock is listening on port '+(process.env.PORT||3000)));
