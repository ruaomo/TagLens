// Private loopback only, with a static file allowlist and no upstream proxy.
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
import {extname,join} from 'node:path';
const dir=fileURLToPath(new URL('./web/',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
export function assetPath(path){
  if(path==='/')return 'index.html';
  if(!/^\/(?:(?:engine|illustrations|licenses)\/)?[a-zA-Z0-9_-]+[.][a-zA-Z0-9._-]+$/.test(path)||path.includes('..'))return null;
  return path.slice(1);
}
export async function serve(req,res){
  const fail=code=>{res.writeHead(code);res.end()};
  if(!/^127\.0\.0\.1:\d+$/.test(req.headers.host||''))return fail(403);
  if(!['HEAD','GET'].includes(req.method))return fail(405);
  const file=assetPath(req.url.split('?')[0]);
  if(!file)return fail(404);
  try{
    const body=await readFile(join(dir,file));
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Content-Length':body.length,'Cache-Control':'no-cache','Referrer-Policy':'no-referrer',...(file==='TagLens-Text-3.0.html'?{'Content-Disposition':'attachment; filename="TagLens-Text-3.0.html"'}:{})});
    res.end(req.method==='HEAD'?undefined:body);
  }catch{fail(404)}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const server=http.createServer(serve);
  server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Port busy. Try: node server.mjs 8626':e.message);process.exitCode=1});
  server.listen(Number(process.argv[2]||8625),'127.0.0.1',()=>console.log('TagLens 3.0  http://127.0.0.1:'+server.address().port+'/    Ctrl+C to exit'));
}
