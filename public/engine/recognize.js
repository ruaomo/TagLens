/* TagLens: dedicated web worker. Use a single, reusable model per tab. */
importScripts("spark-md5.min.js");
const engine = self.location.origin + "/engine/";
let catalog, dictionary, vocabulary, profiles, session, last;
const path = (file) => engine+file;
const send = (type, body={}) => postMessage({ type, ...body });
const stage = (text, progress, detail="") => send("stage",{text,progress,detail});
const unique = (list) => Array.from(new Set(list.filter(Boolean)));
const present = (tag) => typeof tag==="string" && tag && tag.length<=160 && !/[\s,]/.test(tag);
const pause = (ms) => new Promise(r=>setTimeout(r,ms));

// Use verified-size, complete files across visits. A retry within the same
// download also resumes from the last received byte if the host supports Range.
const assetStore=(async()=>{try{await caches.delete("taglens-wd3-int8-1").catch(()=>{});return await caches.open("taglens-eva32s-1")}catch{return null}})();
async function asset(file,size,progress=()=>{}) {
  const cache=await assetStore, url=path(file);
  if(cache)try{
    const saved=await cache.match(url);
    if(saved){
      const buffer=await saved.arrayBuffer();
      if(buffer.byteLength===size){progress(size);return buffer}
      await cache.delete(url);
    }
  }catch{}
  const bytes=new Uint8Array(size);
  let offset=0;
  for(let attempt=0;attempt<3;attempt++){
    let timer;
    const ctrl=new AbortController();
    const reset=()=>{clearTimeout(timer);timer=setTimeout(()=>ctrl.abort(),size>1000000?26000:11000)};
    try{
      reset();
      const resp=await fetch(url,{signal:ctrl.signal,headers:offset?{Range:"bytes="+offset+"-"}:{},
        cache:attempt?"reload":"default"});
      if(resp.status===206){
        const range=resp.headers.get("Content-Range");
        if(range!=="bytes "+offset+"-"+(size-1)+"/"+size){offset=0;throw Error("range")}
      }else if(resp.status===200){offset=0}
      else{offset=0;throw Error("network")}
      const take=chunk=>{
        if(offset+chunk.length>size){offset=0;throw Error("bad size")}
        bytes.set(chunk,offset);offset+=chunk.length;progress(offset,attempt);
      };
      if(resp.body?.getReader){
        const reader=resp.body.getReader();
        while(true){
          const {done,value}=await reader.read();
          if(done)break;
          reset();take(value);
        }
      }else take(new Uint8Array(await resp.arrayBuffer()));
      if(offset!==size)throw Error("incomplete");
      clearTimeout(timer);
      if(cache)try{await cache.put(url,new Response(bytes))}catch{}
      return bytes.buffer;
    }catch{
      ctrl.abort();clearTimeout(timer);
      if(attempt===2 || self.navigator?.onLine===false)
        throw Error("暂时无法加载识别资源。请检查网络后点“重新识别”，已缓存的分片可以继续使用。");
      if(offset===size)offset=0;
      await pause(480*(attempt+1));
    }
  }
}

async function prepare() {
  if (!vocabulary) {
    vocabulary=JSON.parse(new TextDecoder().decode(await asset("labels.json",533204)));
    dictionary=new Map(vocabulary.map(row=>[row[0],row]));
  }
  if (!catalog) {
    try {
      const data=await asset("characters.gzp",2704795);
      const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip"));
      catalog=await new Response(stream).json();
      profiles=new Map(catalog.map(row=>[row[0],row]));
    } catch {
      // The model and the live lookup are still usable on older browsers.
      profiles=new Map();
    }
  }
}

// Keep the 8-bit weights compressed in memory. Constant folding can expand
// all 169 dense matrices to float32 before the first inference.
const length=322466377, block=12500000, wasmLength=11210254;
async function loadModel() {
  if(session)return session;
  stage("正在准备 EVA02 Large v3",12,"首次约 218 MB，建议使用 Wi-Fi，完整分片可缓存");
  importScripts("eva32s.js");
  importScripts("ort.wasm.min.js");
  ort.env.wasm.numThreads=1;
  ort.env.wasm.initTimeout=45000;
  ort.env.wasm.proxy=false;
  ort.env.wasm.wasmPaths=engine;
  const model=new Uint8Array(length), parts=Math.ceil(length/block);
  const total=self.evaParts.reduce((s,[n])=>s+n,wasmLength), sizes=Array(parts+1).fill(0);
  let next=0,shown=0;
  const track=i=>(n,retry)=>{
    sizes[i]=n;
    const loaded=sizes.reduce((a,b)=>a+b,0);
    if(loaded<total && Date.now()-shown<180)return;
    shown=Date.now();
    stage("正在加载 EVA02 Large v3",12+Math.round(loaded/total*42),
      (loaded/1000000).toFixed(1)+" / "+(total/1000000).toFixed(1)+" MB · "+
      (retry?"连接中断，正在重试":"可复用完整分片"));
  };
  async function fill(){
    while(next<=parts){
      const i=next++;
      if(i===0){
        const wasm=await asset("ort-wasm-simd-threaded.wasm",wasmLength,track(i));
        ort.env.wasm.wasmBinary=new Uint8Array(wasm);
      }else{
        const offset=(i-1)*block;
        const file="eva32s-"+String(i-1).padStart(2,"0")+".gzp";
        const [compressed,raw,expected]=self.evaParts[i-1];
        const bytes=await asset(file,compressed,track(i));
        try{
          // Expand in place so that even a small device only needs one model buffer.
          if(raw!==Math.min(block,length-offset))throw Error('size');
          const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
          const data=model.subarray(offset,offset+raw);
          let written=0;
          for(;;){
            const {done,value}=await reader.read();
            if(done)break;
            if(written+value.byteLength>raw){await reader.cancel();throw Error('size')}
            data.set(value,written);written+=value.byteLength;
          }
          if(written!==raw)throw Error('size');
          if(self.crypto?.subtle){
            const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
            if(Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('')!==expected)throw Error('integrity');
          }
        }catch{
          const cache=await assetStore;
          if(cache)await cache.delete(path(file)).catch(()=>{});
          throw Error('EVA02 分片读取失败，请用新版浏览器重新识别。');
        }
      }
    }
  }
  const smallDevice=(self.navigator?.deviceMemory??4)<=4 || /android|iphone|ipad/i.test(self.navigator?.userAgent||'');
  if(smallDevice)await fill();
  else await Promise.all([fill(),fill()]);
  await pause(30);

  stage("正在启动 EVA02 Large v3",56,"在你的设备上运行，无需上传原图");
  try {
    session=await ort.InferenceSession.create(model,{executionProviders:["wasm"],graphOptimizationLevel:"disabled",enableCpuMemArena:false,enableMemPattern:false});
  } catch (err) {
    console.warn("Model initialization failed",err);
    throw Error("无法启动模型。请关闭占用内存的页面，或使用新版 Chrome、Edge、Safari 重试。");
  }
  ort.env.wasm.wasmBinary=undefined;
  return session;
}

async function infer(pixels) {
  const s=await loadModel();

  const data=new Float32Array(448*448*3);
  for(let i=0,j=0;i<pixels.length;i+=4){
    data[j++]=pixels[i+2];data[j++]=pixels[i+1];data[j++]=pixels[i];
  }
  const tensor=new ort.Tensor("float32",data,[1,448,448,3]);
  const result=await s.run({[s.inputNames[0]]:tensor});
  const output=result[s.outputNames[0]],scores=output.data.slice();
  tensor.dispose();output.dispose();
  if(scores.length!==vocabulary.length||!scores.every(Number.isFinite))throw Error("EVA02 模型输出与词库不匹配，请刷新重试。");
  return scores;
}

// The appearance index also covers characters released after WD-v3 training.
// Appearance scores only rank suggestions. They are not identity probabilities.
const identity = /^(发色|瞳色|发型|发长|耳朵|发饰|头饰|帽子|尾巴|兽耳|角|辫子|眼镜|眼罩|领带|服装风格)$/;
function weight(row) {
  if (!row || row[1]!==0) return 0;
  const [n,, ,group,kind,count]=row;
  if (/^(1girl|1boy|solo|male_focus|long_hair|short_hair|hair_between_eyes|hair_ornament|jewelry|bangs|sidelocks)$/.test(n))return 0;
  if(!identity.test(kind) && !/^(头发|眼睛|服装|饰品)$/.test(group) &&
    !/(_ears|_tail|_wings|_horns|_tattoo|_mark|_mask|_scarf|_glasses|^horns|^wings|^halo|^tail|^earrings|headphones|^headset|^dark_skin|^pointy_ears)$/.test(n))return 0;
  const idf=Math.max(.4,Math.min(2.7,Math.log(4200000/count)/2.7));
  return idf*(kind==="发色"||kind==="瞳色"?1.75:identity.test(kind)?1.3:1);
}
const dress=(name,values={})=>{
  const [_,series="",cn="",count=0]=profiles.get(name)||[];
  return {name,series,cn,count,similar:[],prob:0, ...values};
};
function candidates(pairs) {
  const potential=new Map(), evidence=new Map(), gender=new Set(), colors=new Map();
  const featureList=[];
  for (const [i,p] of pairs) {
    const row=vocabulary[i], [n,c,,,kind]=row;
    if(c===4){
      if(p>=.04)potential.set(n,dress(n,{prob:p,rank:p*80+10}));
      continue;
    }
    if (p>.72 && (n==="1girl" || n==="1boy")) gender.add(i);
    if(p<.23)continue;
    const w=weight(row);
    if(!w)continue;
    if(p>.60 && (kind==="发色"||kind==="瞳色")) !colors.has(kind)&&colors.set(kind,i);
    const value=w*Math.sqrt(p);
    evidence.set(i,value);
    if (p>.40 && /^[a-z0-9_]+$/.test(n)) featureList.push([n,value,kind]);
  }
  featureList.sort((a,b)=>b[1]-a[1]);
  const two=[];
  for (const [name,,kind] of featureList) {
    if(two.length&&kind===two[0][1]&&["发色","瞳色"].includes(kind))continue;
    two.push([name,kind]);if(two.length===2)break;
  }
  if (catalog&&evidence.size>=2) {
    const scores=[];
    for(const [name,,,count,traits] of catalog){
      if(traits.length<2||!present(name))continue;
      if(gender.size===1 && (traits.includes(4)||traits.includes(25)) &&
        !traits.some(i=>gender.has(i)) && traits.some(i=>vocabulary[i][0]==="1boy"||vocabulary[i][0]==="1girl"))continue;
      let overlap=0, value=0;
      for(const i of traits)if(evidence.has(i)){overlap++;value+=evidence.get(i)}
      if(overlap<2||value<2.1)continue;
      const similar=traits.filter(i=>evidence.has(i));
      let conflicts=0;
      for(const [kind] of colors)if(!similar.some(i=>vocabulary[i][4]===kind)&&traits.some(i=>vocabulary[i][4]===kind))conflicts++;
      const rank=(value+overlap*.4)*(1+Math.min(5,Math.log10(1+count))*.085)/(1+traits.length*.019)-conflicts*2;
      if(rank>3.3)scores.push({name,rank,similar:similar.map(i=>vocabulary[i][0])});
    }
    for (const item of scores.sort((a,b)=>b.rank-a.rank).slice(0,12)) {
      const prev=potential.get(item.name);
      potential.set(item.name,dress(item.name,{...item,prob:prev?.prob||0,rank:item.rank+(prev?.rank||0)}));
    }
  }
  return {chars:[...potential.values()].sort((a,b)=>b.rank-a.rank).slice(0,10),features:two.map(r=>r[0])};
}

// Full image and context crops are scored separately. Avoid treating a crop as
// evidence for the character count or original framing.
const frameOnly=/^(solo|multiple_|[1-9](girl|boy)|no_humans|full_body|upper_body|lower_body|cowboy_shot|out_of_frame|portrait|close-up|cropped_|from_|perspective|simple_background|.*_background$|faceless|head_out_of_frame|male_focus|monochrome|border|chibi|.*_focus$)/;
async function analyze({pixels,width:w,height:h,bytes,groups,topics,deep=true}){
  const hash=bytes?SparkMD5.ArrayBuffer.hash(bytes):'';
  if(bytes)send('fingerprint',{hash});
  stage('正在读取标签词库',6);
  await prepare();
  if(!topics||topics.length!==vocabulary.length||!groups||groups.length!==vocabulary.length)throw Error("词库未完整加载，请刷新后重试。");
  const pairs=(scores)=>Array.from(scores,(p,i)=>[i,p]).filter(([i,p])=>vocabulary[i][1]!==9&&p>=(vocabulary[i][1]===4?.001:deep?.032:.045)).sort((a,b)=>b[1]-a[1]);
  const evidence=new Map();
  const tags=(scores,phase,full=scores)=>pairs(scores).filter(([i])=>groups[i]===phase&&vocabulary[i][1]===0)
    .map(([i,p])=>({name:vocabulary[i][0],prob:+p.toFixed(4),crop:p>full[i]+.02,step:phase,...(evidence.get(i)||{})}));
  const view=(x,y,cw,ch)=>{
    const out=new Uint8ClampedArray(448*448*4).fill(255),ratio=Math.max(cw,ch)/448;
    const width=Math.min(448,Math.round(cw/ratio)),height=Math.min(448,Math.round(ch/ratio));
    const x0=(448-width)>>1,y0=(448-height)>>1;
    for(let dy=0;dy<height;dy++){
      const fy=Math.min(h-1,Math.max(0,y+(dy+.5)*ratio-.5)),ya=Math.floor(fy),yb=Math.min(h-1,ya+1),wy=fy-ya;
      for(let dx=0;dx<width;dx++){
        const fx=Math.min(w-1,Math.max(0,x+(dx+.5)*ratio-.5)),xa=Math.floor(fx),xb=Math.min(w-1,xa+1),wx=fx-xa;
        let o=((dy+y0)*448+dx+x0)*4;
        let u=(ya*w+xa)*4,v=(ya*w+xb)*4,j=(yb*w+xa)*4,k=(yb*w+xb)*4;
        for(let c=0;c<3;c++)out[o+c]=((1-wx)*pixels[u+c]+wx*pixels[v+c])*(1-wy)+((1-wx)*pixels[j+c]+wx*pixels[k+c])*wy;
      }
    }
    return out;
  };
  await loadModel();
  stage('01 · 角色与身体特征',58,'从全图识别人物、外貌和表情');
  const full=await infer(view(0,0,w,h));
  const base=pairs(full);
  const hasPerson=base.some(([i,p])=>p>.28&&/^(?:[1-9](?:girl|boy)|multiple_girls|multiple_boys|solo|face|eyes|.*hair$)/.test(vocabulary[i][0]));
  const isPortrait=base.some(([i,p])=>p>.52&&/^(portrait|upper_body|close-up)$/.test(vocabulary[i][0]));
  // Estimate the horizontal focus from edge energy in the upper image.
  let total=0,centre=0;
  for(let y=1;y<h*.59;y+=5)for(let x=1;x<w;x+=5){
    const i=(y*w+x)*4;
    const diff=Math.min(80,Math.abs(pixels[i+1]-pixels[i-3])+Math.abs(pixels[i+1]-pixels[i+1-4*w]));
    const weight=diff*(1-.65*Math.abs(x/w-.5));
    centre+=weight*x;total+=weight;
  }
  const cx=Math.max(.28,Math.min(.72,total?centre/total/w:.5))*w;
  function square(frac,cy){
    const size=Math.min(w,h,Math.max(w,h)*frac);
    const position=(dim,c)=>Math.min(dim-size,Math.max(0,c-size/2));
    return view(position(w,cx),position(h,h*cy),size,size);
  }
  const combined=full.slice();
  const best=full.slice(),second=full.slice(),source=new Map();
  // Keep identity, framing, text and style tied to the full scene. Detail
  // crops may only contribute to relevant parts of the vocabulary.
  function observe(scores,region,allowed){
    const kinds=new Set(allowed);
    for(let i=4;i<scores.length;i++){
      const [name,type]=vocabulary[i];
      if(type!==0||frameOnly.test(name)||!kinds.has(topics[i]))continue;
      const p=scores[i];
      if(p<.07||p<=full[i])continue;
      if(p>best[i]){second[i]=best[i];best[i]=p;source.set(i,region)}
      else if(p>second[i])second[i]=p;
    }
  }
  function merge(step){
    for(const [i,region] of source){
      if(groups[i]!==step)continue;
      const f=full[i],p=best[i],support=second[i];
      const same=support>=.16&&support>f+.035;
      // Evidence from a single crop with almost no full-view support
      // belongs in review, not in the default prompt.
      const weak=f<.025&&!same;
      const w=same?.55:step===2?.42:.40;
      const ceiling=weak?.165:f<.065&&!same?.29:1;
      combined[i]=Math.max(f,Math.min(ceiling,f+w*(p-f)));
      if(combined[i]>f+.02)evidence.set(i,{region,base:+f.toFixed(3),local:+p.toFixed(3),corroborated:same,weak});
    }
  }
  const inspect=async(frame,caption,kinds)=>observe(await infer(frame),caption,kinds);
  if(hasPerson&&deep){
    stage('01 · 角色与身体特征',62,'复核脸部、发丝、耳饰和头部配件');
    await inspect(square(isPortrait?.72:.52,isPortrait?.38:.26),'头部近景',['hair','eyes','face','traits','accessory','trim']);
    stage('01 · 角色与身体特征',68,'结合上半身核对体型、五官与配件');
    await inspect(square(isPortrait?.91:.74,isPortrait?.51:.39),'上半身',['hair','eyes','face','traits','body','accessory','trim','clothes','prop']);
    merge(0);
  }
  const {chars,features}=candidates(pairs(combined));
  send('phase',{step:0,tags:tags(combined,0,full),chars,features});
  stage('02 · 衣物与动作',72,'检查衣物纹理、袖口、手势和道具');
  if(hasPerson&&deep){
    await inspect(square(isPortrait?.68:.70,isPortrait?.72:.55),'衣物与手部',['clothes','trim','accessory','pose','prop']);
    if(!isPortrait&&h>w*.84){
      stage('02 · 衣物与动作',78,'复核下装、鞋袜和下方道具');
      await inspect(square(.59,.81),'下装与鞋袜',['clothes','trim','accessory','prop']);
    }
    merge(1);
  }
  send('phase',{step:1,tags:tags(combined,1,full)});
  stage('03 · 背景与画面细节',82,'检查远景、建筑和周边物件');
  if(deep){
    const scene=['nature','place','objects','time','light'];
    // Cover all four edges for tall portraits and wide landscapes.
    const wide=w>=h,sw=wide?w*.62:w*.82,sh=wide?h*.88:h*.61;
    await inspect(view(0,0,sw,sh),wide?'左上环境':'上方环境',scene);
    stage('03 · 背景与画面细节',89,'复核近景、光源与空间层次');
    await inspect(view(w-sw,h-sh,sw,sh),wide?'右下环境':'下方环境',scene);
    if(Math.min(w,h)>=400){
      stage('03 · 背景与画面细节',95,'交叉检查画面边缘与细小背景');
      const left=cx>=w/2;
      const cw=wide?w*.48:w*.56,ch=wide?h*.78:h*.51;
      await inspect(view(left?0:w-cw,left?h-ch:0,cw,ch),left?'左下环境':'右上环境',scene);
    }
    merge(2);
  }
  send('phase',{step:2,tags:tags(combined,2,full)});
  send('done',{hash});
}
self.onmessage=async({data})=>{
  if(data.type==='review'){
    try{
      await prepare();
      const views=[];
      for(const [index,frame] of data.frames.entries()){
        stage('正在二次反推',60+index*8,frame.label+' · '+(index+1)+' / '+data.frames.length);
        const scores=await infer(frame.pixels);
        const hits=[];
        for(let i=4;i<scores.length;i++){
          if(!data.groups[i]||!(data.groups[i]&frame.mask))continue;
          const [name,type]=vocabulary[i];
          if(type!==0||(!frame.full&&frameOnly.test(name)))continue;
          hits.push({name,prob:+scores[i].toFixed(4)});
        }
        views.push({label:frame.label,hits});
      }
      send('review',{views});
    }catch(e){send('review',{error:'本机复核失败，请检查模型资源和可用内存。可切换到词库反推。'})}
    return;
  }
  if(data.type==='region'){
    try{
      await prepare();
      const scores=await infer(data.pixels);
      const hits=[];
      for(let i=4;i<scores.length;i++){
        const [name,type]=vocabulary[i];
        if(type!==0||scores[i]<.09||frameOnly.test(name)||!data.allow[i])continue;
        hits.push({name,prob:+scores[i].toFixed(4)});
      }
      send('region',{hits:hits.sort((a,b)=>b.prob-a.prob).slice(0,48)});
    }catch(e){send('region',{error:'无法完成局部识别，请检查网络和可用内存后重试。'})}
    return;
  }
  if(data.type!=='analyze')return;
  try{await analyze(data)}
  catch(e){
    console.warn(e);
    send('problem',{text:/[\u4e00-\u9fff]/.test(e.message)?e.message:'识别未完成。请刷新后重试，或更换支持 WebAssembly 的新版浏览器。'});
  }
};
