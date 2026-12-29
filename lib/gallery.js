// Only request public, general-rated, single-artist previews. A name alone is
// not visual evidence. Validate returned posts before loading any thumbnail.
export const isTag=s=>typeof s==='string'&&s.length<=100&&/^[\p{L}\p{M}\p{N}_!+.()@'~-]+$/u.test(s)&&!/^[-~]/.test(s)&&!Object.hasOwn(Object.prototype,s);
export const isPreview=s=>{
 try{
   const u=new URL(s);
   return u.origin==='https://cdn.donmai.us'&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/(?:180x180|360x360|preview)\/[0-9a-f]{2}\/[0-9a-f]{2}\/[0-9a-f]{32}\.(?:webp|jpg|png)$/i.test(u.pathname);
 }catch{return false}
};
export function sourceURL(tag,page){
 if(!isTag(tag)||!Number.isInteger(page)||page<1||page>1000)throw Error('标签或页码无效');
 return 'https://danbooru.donmai.us/posts.json?'+new URLSearchParams({tags:'rating:g '+tag,page:String(page),limit:'16',only:'id,rating,is_banned,is_deleted,tag_string_general,tag_string_artist,tag_string_meta,preview_file_url'});
}
export function galleryRows(posts,tag,artist){
 if(!Array.isArray(posts))return [];
 const seen=new Set(),out=[];
 for(const row of posts){
   const name=row?.tag_string_artist;
   if(row?.rating!=='g'||row.is_banned||row.is_deleted||!Number.isSafeInteger(row.id)||row.id<=0||!isTag(name))continue;
   if(!isPreview(row.preview_file_url)||seen.has(row.id))continue;
   const tags=(row.tag_string_general+' '+row.tag_string_meta).split(' ');
   if(artist?name!==tag:!tags.includes(tag))continue;
   if(tags.some(t=>/^(ai_generated|ai_assisted|collaboration|sample|comic|translation_request|multiple_views|artist_request|third-party_edit|photoshop|photo|animated|video|revision|duplicate)$/.test(t)))continue;
   seen.add(row.id);
   out.push({id:row.id,name,url:row.preview_file_url});
   if(out.length===8)break;
 }
 return out;
}
export async function preview(url,signal){
 if(!isPreview(url))throw Error('无效预览');
 const res=await fetch(url,{mode:'cors',signal,redirect:'error',credentials:'omit',referrerPolicy:'no-referrer'});
 if(!res.ok)throw Object.assign(Error('图片读取失败'),{code:[421,429].includes(res.status)?'rate':'http'+res.status});
 const mime=(res.headers.get('content-type')||'').split(';')[0];
 if(!/^image\/(webp|png|jpeg)$/.test(mime)||Number(res.headers.get('content-length'))>350000)throw Error('无效图片');
 const data=await res.blob();
 if(!data.size||data.size>350000)throw Error('预览过大');
 return data;
}
export function queries(v){
 const [lum,chroma,contrast,warm,edge,flat,ink,variety]=v;
 return [...new Set([
   ...(chroma<12?['monochrome','greyscale','ink_(medium)','lineart']:[]),
   ...(lum>68&&chroma<42?['pastel_colors','high-key']:[]),
   ...(chroma>48||variety>65?['colorful','vivid_colors']:[]),
   ...(lum<49||ink>43?['dark','dramatic_lighting','backlighting']:[]),
   ...(edge>53?['detailed','traditional_media']:[]),
   ...(flat>55?['flat_color','cel_shading','simple_background']:['painterly','watercolor_(medium)']),
   ...(contrast>68?['high_contrast']:[]),
   warm<38?'blue_theme':warm>60?'warm_colors':'limited_palette',
   'illustration','portrait','scenery','solo','original'
 ])];
}
