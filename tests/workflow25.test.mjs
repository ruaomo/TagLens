import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import Lex from '../app/lexicon.js';
import {compareViews,weightChanges,reviseChain,textReview} from '../app/refinement.js';
import {narrate} from '../app/narrative.js';
import {assetPath} from '../scripts/local/server.mjs';
const lex=Lex.create(JSON.parse(readFileSync('public/engine/labels.json')));
const names=s=>lex.parse(s).tags.map(t=>t.name);
const items=s=>Lex.splitTags(s).map(t=>lex.describe(t.name,t));
const has=(arr,ns)=>{for(const n of ns.split(' '))assert(arr.includes(n),n)};
test('postposed attributes, different irises and complex clothing modifiers',()=>{
  const tags=names('头发是粉色，瞳孔呈蓝色，穿黑色宽松长袖衬衫，手中握着一把红色雨伞，路面倒映霓虹灯光');
  has(tags,'pink_hair blue_eyes black_shirt long_sleeves oversized_clothes holding_umbrella red_umbrella reflection neon_lights');
  has(names('左眼蓝色，右眼金色'),'heterochromia blue_eyes yellow_eyes');
  has(names('白色短款运动上衣，黑色运动短裤'),'white_shirt crop_top sportswear black_shorts');
});
test('negation continues through coordinated lists and ends at contrast',()=>{
  const r=lex.parse('白发金瞳，不戴帽子、眼镜和耳环，但要红色蝴蝶结');
  assert.deepEqual(r.excluded,['帽子','眼镜','耳环']);
  assert.deepEqual(r.tags.map(t=>t.name),['white_hair','yellow_eyes','red_bow','bow']);
  assert(!r.evidence.flatMap(e=>e[1]).includes('glasses'));
  assert(names('黑色百褶裙，不穿红色裙子').includes('black_skirt'));
  has(names('没有人物，只有海面和落日'),'no_humans ocean sunset');
});
test('English description binds colors to clothes and excludes both objects',()=>{
  const r=lex.parse('A blue-eyed girl with waist-length silver hair wearing a white long-sleeved shirt and a black pleated skirt, without glasses or hat, holding a red umbrella.');
  has(r.tags.map(t=>t.name),'1girl blue_eyes long_hair grey_hair white_shirt long_sleeves black_skirt pleated_skirt holding_umbrella red_umbrella');
  assert.deepEqual(r.excluded,['glasses','hat']);
});
test('custom weights preserve ordering, negatives, neutral weights and non-targets',()=>{
  const old=items('white hair, 1.15::blue eyes::, smile, -1::hat::');
  const next=weightChanges(old,new Set(['blue_eyes']),'add',.15);
  assert.equal(next.map(t=>Lex.printTag(t)).join(', '),'white hair, 1.3::blue eyes::, smile, -1::hat::');
  assert.equal(old[1].weight,1.15);assert.doesNotMatch(narrate(next,'en'),/hat/);
  assert.equal(Lex.printTag(weightChanges(next,new Set(['blue_eyes']),'set',1)[1]),'blue eyes');
  assert.throws(()=>weightChanges(old,new Set(),'set',NaN));
  assert.equal(lex.parse('白发、1.3::blue eyes::、black skirt').tags.find(t=>t.name==='blue_eyes').weight,1.3);
});
test('word review offers only selected corrections, keeps original weight and order',()=>{
  const all=items('1.3::whiet hair::, fox ears, blak skirt');
  const edits=textReview(all.slice(0,2),all,lex,{});
  assert(edits.some(t=>t.name==='animal_ears'));assert(!edits.some(t=>t.from==='blak_skirt'));
  const chosen=edits.filter(t=>t.name==='white_hair');
  assert.equal(reviseChain(all,chosen).map(t=>Lex.printTag(t)).join(', '),'1.3::white hair::, fox ears, blak skirt');
  assert.equal(reviseChain(all,[]).length,3);
  assert(!textReview(items('skirt'),[],lex,{denied:['pleated_skirt']}).some(t=>t.name==='pleated_skirt'));
});
test('second visual pass only proposes in-scope, absent, non-excluded tags',()=>{
  const selected=items('skirt, smile');
  const result=compareViews([selected[0]],selected,lex,{denied:['miniskirt']},[.5,.74].map(prob=>({label:'test',hits:['skirt','miniskirt','pleated_skirt','white_hair','smile'].map(name=>({name,prob}))})));
  assert.deepEqual(result.suggestions.map(t=>t.name),['pleated_skirt']);
  assert.equal(result.evidence.get('skirt').views,2);
  assert.equal(result.evidence.get('skirt').best,.74);
});
test('loopback package accepts only public static paths',()=>{
  assert.equal(assetPath('/'),'index.html');assert.equal(assetPath('/engine/eva32s-01.gzp'),'engine/eva32s-01.gzp');
  for(const path of ['/../secret','/engine/../secret','/api/lookup','/%2e%2e/.env','/../server.mjs','//secret'])assert.equal(assetPath(path),null);
});
test('descriptions bind sides and colored props only with explicit evidence',()=>{
  const input=lex.parse('白发女孩，左眼蓝色，右眼金色，手里举着一把红色雨伞，穿黑色宽松长袖衬衫，雨后的街道').tags;
  const text=narrate(input);
  assert.match(text,/左眼是蓝色，右眼是黄色/);assert.match(text,/撑着一把红色雨伞/);
  assert.match(text,/宽松剪裁/);assert.match(text,/雨后的街道/);
  assert.doesNotMatch(narrate(items('1girl,heterochromia,blue_eyes,yellow_eyes')),/左眼/);
  assert.doesNotMatch(narrate(input.filter(t=>t.name!=='red_umbrella')),/红色/);
});
