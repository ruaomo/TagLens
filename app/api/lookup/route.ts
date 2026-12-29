// Send tag spellings or file fingerprints only, never an uploaded image.
import Danbooru from '../../../lib/danbooru.js';

const lookup = Danbooru.createClient({ server:true });
const respond = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
const tagIndex = "https://raw.githubusercontent.com/DominikDoom/a1111-sd-webui-tagcomplete/main/tags/danbooru.csv";
// This second, independent online source is a Danbooru tag snapshot. It is
// labelled separately and is never treated as a direct hit on the original.
let snapshot: { text: string; expires: number } | undefined;
async function indexText() {
  if (snapshot && snapshot.expires > Date.now()) return snapshot.text;
  const res = await fetch(tagIndex, {signal: AbortSignal.timeout(3400),redirect:"error"});
  if (!res.ok) throw new Error("Index unavailable");
  const text = "\n" + await res.text();
  if (!/^.{1,160},[0-9]+,[0-9]+,/m.test(text)) throw new Error("Invalid index");
  // Reuse only completed public data, never a visitor's query or file fingerprint.
  snapshot = { text, expires: Date.now() + 30 * 60 * 1000 };
  return text;
}

type IndexTag = {name:string,type:number,count:number,indexed:true,alias?:string};

// The public snapshot is ordered by popularity. Look up the exact spelling
// independently of the first 30 substring hits and keep categories separate.
function readRow(text:string,start:number):IndexTag|undefined {
  const lineEnd = text.indexOf("\n",start);
  const [name,kind,total] = text.slice(start,lineEnd<0?undefined:lineEnd).split(",",3);
  const type=Number(kind),count=Number(total);
  if (!name || name.length>160 || /[\s,]/.test(name) || count<=0 || !Number.isSafeInteger(count) ||
      ![0,1,3,4,5].includes(type)) return;
  return {name,type,count,indexed:true};
}
function exactRow(text:string,name:string) {
  const pos=text.indexOf("\n"+name+",");
  if(pos>=0)return readRow(text,pos+1);
}
async function indexLookup(query:{mode:string,term?:string,category?:number,names?:string[]}) {
  const text=await indexText();
  if(query.mode!=="search"){
    const names=query.mode==="ping"?["1girl"]:query.names!;
    return [...new Set(names)].flatMap(name=>exactRow(text,name) || []);
  }
  const term=query.term!.toLowerCase();
  const out:IndexTag[]=[];
  const match=(row:IndexTag)=>query.category==null||query.category===row.type;
  const exact=exactRow(text,term);
  if(exact&&match(exact))out.push(exact);
  let from=1;
  while(from<text.length && out.length<30){
    const hit=text.indexOf(term,from);
    if(hit<0)break;
    const start=text.lastIndexOf("\n",hit)+1;
    const end=text.indexOf("\n",hit);
    const comma=text.indexOf(",",start);
    if(comma>hit && (end<0||comma<end)){
      const row=readRow(text,start);
      if(row&&row.name!==term&&match(row))out.push(row);
    } else if(!exact && comma>=start && hit>comma) {
      const line=text.slice(start,end<0?undefined:end);
      const aliases=line.split(",").slice(3).map(v=>v.trim().replace(/^"|"$/g,""));
      if(aliases.includes(term)){
        const row=readRow(text,start);
        if(row&&match(row)) out.unshift({...row,alias:term});
      }
    }
    if(end<0)break;
    from=end+1;
  }
  return out;
}

// The smaller tag index doesn't include every artist. Use public metadata
// only, never relay a visitor's search or image to the CSV host.
const artistsURL='https://huggingface.co/datasets/StoryAura/Danbooru-Dataset-csv/resolve/main/danbooru_artist_tags.csv';
let artistData:{text:string,expires:number}|undefined;
async function artistLookup(term:string) {
  if(!artistData||artistData.expires<Date.now()){
    const res=await fetch(artistsURL,{signal:AbortSignal.timeout(7000),credentials:'omit'});
    if(!res.ok || Number(res.headers.get('content-length'))>20000000)throw Error('Artist dataset unavailable');
    const text=(await res.text()).replace(/^\uFEFF/,'');
    if(!/^"?画师"?,"?译名"?,"?数据量"?/u.test(text))throw Error('Unexpected artist dataset');
    artistData={text,expires:Date.now()+60*60*1000};
  }
  const {text}=artistData;
  const results:(IndexTag&{cn?:string})[]=[];
  const seen=new Set<string>();
  let start=0;
  const exact=text.indexOf('\n'+term+',');
  const consider=(line:string)=>{
    const cells=line.trim().match(/^(?:"([^"]+)"|([^,"]+)),(?:"([^"]*)"|([^,"]*)),"?(\d+)"?$/);
    if(!cells)return;
    const name=cells[1]||cells[2], cn=cells[3]||cells[4]||'',count=Number(cells[5]);
    if(!name||/[\s,]/.test(name)||name.length>160||seen.has(name)||count<=0||(!name.includes(term)&&!cn.includes(term)))return;
    seen.add(name);results.push({name,type:1,indexed:true,count,cn:cn.slice(0,120)});
  };
  if(exact>=0)consider(text.slice(exact+1).split('\n',1)[0]);
  while(results.length<30&&start<text.length){
    const hit=text.indexOf(term,start);
    if(hit<0)break;
    const end=text.indexOf('\n',hit);
    consider(text.slice(text.lastIndexOf('\n',hit)+1,end<0?undefined:end));
    if(end<0)break;
    start=end+1;
  }
  return results;
}

// A transient block of one endpoint must not prevent other tag lookups.
// Do not repeatedly contact a service that has already refused requests.
// Keep no personal inputs in this state.
const backoff = new Map<string,{until:number,error:string}>();
export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
    return respond({ok:false,error:"input"},415);
  if (Number(request.headers.get("content-length")) > 8192)
    return respond({ok:false,error:"input"},413);
  let query;
  try {
    const reader = request.body?.getReader();
    if (!reader) throw Error("missing");
    const decoder = new TextDecoder();
    let size=0, body="";
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      if ((size+=value.byteLength)>8192) {
        await reader.cancel();
        return respond({ok:false,error:"input"},413);
      }
      body+=decoder.decode(value,{stream:true});
    }
    query=JSON.parse(body+decoder.decode());
  } catch { return respond({ok:false,error:"input"},400); }
  if (!Danbooru.validate(query)) return respond({ok:false,error:"input"},400);
  const canIndex=["search","verify","ping"].includes(query.mode);
  const key=canIndex?"tags":"posts";
  const paused=backoff.get(key);
  const skip=paused && paused.until>Date.now() && query.mode!=="ping";
  const result=query.indexOnly===true ? {ok:false,via:"index",error:"indexOnly"} :
    skip ? {ok:false,via:"server",error:paused.error} : await lookup(query);
  if (result.ok) backoff.delete(key);
  else if (!skip && "error" in result && ["http403","http401","rate"].includes(result.error)) {
    backoff.set(key,{until:Date.now()+60000,error:result.error});
  }
  const emptyArtist=query.mode==='search'&&query.category===1&&result.ok&&'items' in result&&!result.items?.length;
  if ((!result.ok || emptyArtist) && canIndex) {
    try {
      let fallback;
      if(query.mode==='search'&&query.category===1){
        // Keep source failures independent. Apply the same category filter on both paths.
        const standard=await indexLookup(query).catch(()=>null);
        const term=query.term.toLowerCase();
        const extended=!standard?.length||/[\u3040-\u9fff]/.test(term)||!standard.some(r=>r.name===term)
          ?await artistLookup(term).catch(()=>null):null;
        if(!standard&&!extended)return respond(result);
        const merged=new Map<string,IndexTag>();
        for(const row of [...(standard||[]),...(extended||[])])if(row.type===1)merged.set(row.name,row);
        fallback=[...merged.values()].sort((a,b)=>Number(b.name===term)-Number(a.name===term)||b.count-a.count).slice(0,30);
      } else fallback=await indexLookup(query);
      if(emptyArtist)return fallback.length?respond({ok:false,via:'index',error:'indexOnly',snapshot:fallback}):respond(result);
      if (query.mode!=="ping" || fallback.length) return respond({...result,snapshot:fallback});
    } catch { /* The browser retains its own vocabulary as the last fallback. */ }
  }
  return respond(result);
}
