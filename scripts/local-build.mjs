// Produce a text-only single HTML and, optionally, a self-hosted loopback build.
import {build} from 'esbuild';
import fs from 'node:fs';
import {join,resolve} from 'node:path';
const read=f=>fs.readFileSync(f),txt=f=>read(f).toString();
const file='TagLens-Text-3.0.html';
const destination=process.argv[1]?.endsWith("local-build.mjs")&&process.argv[2]?resolve(process.argv[2]):null;
const styles=['globals','mobile','selection','upgrade'].map(n=>txt('app/'+n+'.css')).join('\n');
async function bundle(portable){
  const result=await build({stdin:{contents:`import {createRoot} from "react-dom/client";import Home from "./app/page.tsx";createRoot(document.getElementById('app')).render(<Home/>);`,loader:'tsx',resolveDir:process.cwd()},
    define:{'process.env.NODE_ENV':'"production"'},jsx:'automatic',minify:true,bundle:true,format:'iife',write:false,
    plugins:[{name:'edition',setup(build){
      build.onLoad({filter:/app\/page\.tsx$/},({path})=>{
        let contents=txt(path);
        if(portable)contents=contents.replace('图片与文字转','本地文字转').replace('提取角色、穿搭和背景细节，生成提示词和中英文描述。','离线识别文字、设置权重、反推词条并生成中英文描述。').replace('WD EVA02 Large v3','离线文字版')
          .replace('href="/"','href="#"').replace('src="/favicon.svg"','src="data:image/svg+xml;base64,'+read('public/favicon.svg').toString('base64')+'"')
          .replace('src="/illustrations/cover.webp"','src="data:image/webp;base64,'+read('public/illustrations/cover.webp').toString('base64')+'"');
        return {loader:'tsx',contents};
      });
    }}]});
  const code=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
  const extras=portable?['labels.json','characters.gzp'].map(f=>'<script type="application/octet-stream" id="bundle-'+f+'">'+read('public/engine/'+f).toString('base64')+'</script>').join(''):'';
  const notices=['storyaura.txt','outfit.txt'].map(f=>txt('public/licenses/'+f)).concat(['react','react-dom','scheduler','lucide-react'].map(n=>txt('node_modules/'+n+'/LICENSE'))).join('\n');
  const style=portable?styles.replace('url(/outfit.woff2)','url(data:font/woff2;base64,'+read('public/outfit.woff2').toString('base64')+')')+' .image,.mobile-tabs [data-pane="image"],#verify,#artistOpen{display:none!important}.modules{grid-template-columns:1fr}.art span{display:none}':styles;
  return '<!doctype html><html lang="zh-CN" data-edition="'+(portable?'text':'local')+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TagLens 3.0 · '+(portable?'离线文字转换':'本机工作台')+'</title><style>'+style+'</style></head><body><div id="app"></div><pre hidden>'+notices.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</pre>'+extras+'<script>'+code+'</script></body></html>';
}
const html=await bundle(true);
if(!fs.existsSync('public/'+file)||txt('public/'+file)!==html)fs.writeFileSync('public/'+file,html);
if(destination){
  if(!fs.existsSync('public/engine/eva32s.js'))await import('./pack-eva.mjs');
  const web=join(destination,'web');
  fs.mkdirSync(web,{recursive:true});
  fs.cpSync('scripts/local',destination,{recursive:true});
  fs.cpSync('public',web,{recursive:true});
  fs.writeFileSync(join(destination,file),html);
  fs.writeFileSync(join(web,'index.html'),await bundle(false));
  fs.mkdirSync(join(destination,'app'),{recursive:true});
  for(const n of ['lexicon','language','taxonomy','narrative'])fs.copyFileSync('app/'+n+'.js',join(destination,'app',n+'.js'));
  fs.writeFileSync(join(destination,'package.json'),'{"type":"module","private":true}');
}
