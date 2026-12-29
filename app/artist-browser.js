// Artist searches, checks and sample lists bypass the general site's proxy.
// Public requests use the browser's CORS rules and never send account data.
import Danbooru from '../lib/danbooru.js';
import {isTag} from '../lib/gallery.js';
import {artistTerm} from './artists.js';

const origin='https://danbooru.donmai.us';
const endpoints=new Set(['/posts.json','/tags.json','/artists.json','/tag_aliases.json']);
export const browsable=prefs=>!!prefs.online&&prefs.channel!=='index';
export const sensitive=value=>/dbru_|pst-|sk-[a-z0-9]{10}|api_key=|authorization[:=]/i.test(value);

export function searchTerm(input){
 const term=artistTerm(input);
 if(!term||sensitive(term)||/[,\\*%<>:?&#=\x00-\x1f]/.test(term)||term.length>80)return '';
 return term;
}
export function directoryLink(input){
 const name=searchTerm(input);
 return name?origin+'/artists?'+new URLSearchParams({'search[any_name_matches]':'*'+name+'*'}):null;
}
export function worksLink(tag){
 return isTag(tag)&&!sensitive(tag)?origin+'/posts?'+new URLSearchParams({tags:'rating:g '+tag}):null;
}
export async function direct(url,signal){
 const u=new URL(url);
 if(u.origin!==origin||u.username||u.password||!endpoints.has(u.pathname)||
    [...u.searchParams].some(([k,v])=>/login|api_key|token/i.test(k)||sensitive(v)))throw Error('不允许的画师查询');
 signal?.throwIfAborted();
 return fetch(u.href,{mode:'cors',credentials:'omit',redirect:'error',cache:'no-store',
   referrerPolicy:'no-referrer',headers:{Accept:'application/json'},signal});
}
const client=Danbooru.createClient({request:(url,opts)=>direct(url,opts.signal)});
export async function lookupArtists(prefs,q){
 if(!browsable(prefs))return {ok:false,error:'disabled'};
 if(globalThis.navigator?.onLine===false)return {ok:false,error:'offline'};
 if(q.mode==='search'&&q.category===1&&searchTerm(q.term)===q.term)return client(q);
 if(q.mode==='verify'&&q.names.every(n=>!sensitive(n)))return client(q);
 return {ok:false,error:'input'};
}
export function connectionNote(code){
 switch(code){
   case 'http401':case 'http403':return 'D 站拒绝了本次访问（'+code.slice(4)+'）';
   case 'rate':return 'D 站限制了请求频率，请稍后再试';
   case 'timeout':return '浏览器直连超时';
   case 'offline':return '设备当前离线';
   case 'disabled':return '当前仅查本机名录';
   case 'format':case 'mismatch':return 'D 站未返回可用的查询结果';
   case 'input':return '请检查画师名';
   case 'preview':return '已读取作品列表，但浏览器未能读取缩略图';
   default:return /^http\d{3}$/.test(code)?'D 站暂时不可用（'+code.slice(4)+'）':'浏览器未能读取 D 站数据，可能受网络或跨域限制';
 }
}
export function mergeArtists(term,local,live){
 const hits=new Map((local?.hits||[]).map(h=>[h.name,h]));
 if(live?.ok)for(const r of live.items||[])if(r.type===1)hits.set(r.name,{...r,live:true});
 return [...hits.values()].sort((a,b)=>Number(b.name===term)-Number(a.name===term)||Number(!!b.live)-Number(!!a.live)||(b.count||0)-(a.count||0)).slice(0,24);
}
