import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bounds,drawMask} from '../app/mask.js';
import {signature,compare,solve,artistChain} from '../app/similarity.js';
import {isPreview,sourceURL,galleryRows} from '../lib/gallery.js';
const stroke={tool:'paint',points:[120,40,220,60],width:12};
test('additive strokes are clipped to the page, eraser never expands bounds',()=>{
 const clear={...stroke,tool:'erase',points:[0,0,999,999]};
 assert.equal(bounds([clear],1024,768),null);
 assert.deepEqual(bounds([stroke,clear],200,90),{x:114,y:34,w:86,h:32});
 assert.deepEqual(bounds([{tool:'loop',width:50,points:[22,22,70,60,50,120]}],250,110),{x:22,y:22,w:48,h:88});
});
test('masked crops replay brush, eraser and lasso in original order',()=>{
 const actions=[],ctx={save(){},restore(){},clearRect(){},scale(){},translate(){},beginPath(){},closePath(){},moveTo(){},lineTo(){},stroke(){actions.push(this.globalCompositeOperation)},fill(x){actions.push(x)}};
 drawMask({width:50,height:60,getContext:()=>ctx},{x:0,y:0,w:100,h:120},[stroke,{...stroke,tool:'erase'},{...stroke,tool:'loop'}]);
 assert.deepEqual(actions,['source-over','destination-out','evenodd']);
});
test('changing the invisible pixels outside an irregular mask cannot change style',()=>{
 const data=new Uint8Array(32*32*4);
 for(let i=0;i<1024;i++)data.set([i%255,i%127,33,i%5===0?0:255],4*i);
 const img={width:32,height:32,data};
 const first=signature(img,img);
 for(let k=0;k<data.length;k+=4)if(data[k+3]===0)data.fill(254,k,k+3);
 assert.equal(first.length,79);assert.deepEqual(signature(img,img),first);
});
test('joint optimizer can recover a weighted combination and respects user cap',()=>{
 const a=Array(79).fill(37),b=Array(79).fill(57),v=Array(79).fill(42);
 const rows=compare(v,{aa:[a,a],bb:[b,b]},true);
 const best=solve(v,rows);assert(best.gap<.0001);assert(best.single>4);
 assert.equal(artistChain(best.parts),'artist:aa, 0.33::artist:bb::');
 assert.equal(solve(v,rows,{limit:1}).parts.length,1);
});
test('rated single artist samples only, with allowed thumbnail host and safe tag',()=>{
 const url='https://cdn.donmai.us/180x180/ab/ff/'+'a'.repeat(32)+'.jpg';
 const p={id:1,rating:'g',preview_file_url:url,tag_string_artist:'first_artist',tag_string_general:'portrait'};
 assert(!isPreview(url.replace('cdn.donmai.us','cdn.donmai.us.invalid')));
 assert.throws(()=>sourceURL('artist rating:q',2));assert.throws(()=>sourceURL('http://localhost',2));
 assert.equal(new URL(sourceURL('first_artist',3)).searchParams.get('tags'),'rating:g first_artist');
 const data=[p,p,{...p,id:2,rating:'q'},{...p,id:3,is_banned:true},{...p,id:4,tag_string_artist:'one two'},{...p,id:5,tag_string_meta:'ai_generated'}];
 assert.deepEqual(galleryRows(data,'portrait',false),[{id:1,name:'first_artist',url}]);
 assert.equal(galleryRows(data,'second_artist',true).length,0);
});
test('legacy references never reduce detailed automatic fits to eight channels',()=>{
 const v=Array(79).fill(30),old=v.slice(0,8),full=Array(79).fill(31);
 const rows=compare(v,{old:[old],full:[full]},true);
 assert.deepEqual(solve(v,rows).parts,[{name:'full',weight:1}]);
 assert.deepEqual(solve(v,rows.filter(r=>r.name==='old')).parts,[{name:'old',weight:1}]);
});
import studies from '../app/studies.json' with {type:'json'};
import {isTag} from '../lib/gallery.js';
test('bundled visual references are attributed, full resolution features only',()=>{
 const data={};let n=0;
 for(const [name,examples] of Object.entries(studies)){
   assert(isTag(name)&&examples.length>0);
   data[name]=examples.map(row=>{
     assert.deepEqual(Object.keys(row),['vector','url']);assert.equal(new URL(row.url).protocol,'https:');
     assert(row.vector.length===79&&row.vector.every(v=>Number.isFinite(v)&&v>=0&&v<=100));n++;
     return row.vector;
   });
 }
 assert(n>=90);
 for(const source of Object.values(data)){
   const v=source[0],fit=solve(v,compare(v,data,true));
   assert(fit.gap<=fit.single+1e-6);assert(fit.parts.length>=1);
 }
});
