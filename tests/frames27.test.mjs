import {test} from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import Lex from '../app/lexicon.js';
import {grid,dragBox,detect,frameTags} from '../app/frames.js';
import {mix,measure,compare,artistChain} from '../app/similarity.js';
test('grid keeps odd pixels and reverse-direction crops clip correctly',()=>{
  const boxes=grid(991,451,3,1);
  assert.equal(boxes.reduce((a,b)=>a+b.w,0),991);
  assert.deepEqual(dragBox({x:100,y:90},'draw',-110,-65,500,500),{x:0,y:25,w:100,h:65});
  assert.deepEqual(dragBox(boxes[0],'move',-10,300,991,451),boxes[0]);
  assert.equal(dragBox(boxes[0],'nw',800,800,991,451).w,16);
});
test('white gutters split a real 4-panel illustration in reading order',async()=>{
  const names=['aqua','sakura','fox','sunset'];
  const data=await sharp({create:{width:1256,height:1256,channels:4,background:'#fff'}})
   .composite(names.map((n,i)=>({input:'public/illustrations/'+n+'.webp',left:636*(i%2),top:636*Math.floor(i/2)}))).raw().toBuffer();
  assert.deepEqual(detect({data,width:1256,height:1256}),names.map((_,i)=>({x:636*(i%2),y:636*Math.floor(i/2),w:620,h:620})));
});
test('nested black dividers split a wide top panel and two lower views',()=>{
  const width=248,height=200,data=new Uint8Array(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(x+y*width)*4;
    data.fill((y>=95&&y<105)||(y>=105&&x>=120&&x<128)?0:50+((x*19+y*23)%152),i,i+3);data[i+3]=255;
  }
  assert.deepEqual(detect({width,height,data}).map(v=>v.w),[248,120,120]);
});
test('panel recommendations and overrides do not change sibling views',()=>{
 const make=()=>frameTags({tags:[{name:'black_hair',prob:.99},{name:'red_eyes',prob:.04}],chars:[]},Lex.create([]),{detail:10});
 const a=make(),b=make();a[0].chosen=false;a[0].weight=2;
 assert.equal(b[0].chosen,true);assert.equal(b[0].weight,undefined);assert.equal(b[1].listed,false);
});
test('no blank style attribution and same-image local references take precedence',async()=>{
 assert.equal(measure({width:40,height:40,data:new Uint8Array(6400).fill(255)}),null);
 const data=await sharp('public/illustrations/fox.webp').resize(384).ensureAlpha().raw().toBuffer();
 const v=measure({data,width:384,height:384}),list=compare(v,{example:[v]});
 assert.equal(list[0].gap,0);assert.equal(artistChain(mix(v,list)),'artist:example');
 assert.equal(artistChain([{name:'a',weight:1},{name:'b',weight:.55}]),'artist:a, 0.55::artist:b::');
 assert.equal(compare(v,{example:[v]},true).length,1);
});
