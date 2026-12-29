import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {byId,groupFor,topicFor} from '../app/taxonomy.js';
import {channelFor,choices,visibleTags,chooseBatch} from '../app/picking.js';
import Lex from '../app/lexicon.js';

const load=f=>JSON.parse(readFileSync(new URL('../public/engine/'+f,import.meta.url)));
const labels=load('labels.json'),lex=Lex.create(labels);
test('body parts, actions, armour, accessories and hair are distinct',()=>{
  const pairs={
    hair:'white_hair hair_between_eyes hair_over_one_eye ponytail blue_hair',
    accessory:'white_hair_ornament hair_ribbon hair_bow ear_piercing thigh_strap hairclip glasses headphones_around_neck',
    traits:'fox_ears fox_tail angel_wings animal_ear_fluff demon_horns',
    body:'bare_shoulders collarbone navel',
    pose:'crossed_arms crossed_legs sitting head_tilt hand_on_own_cheek hand_in_hair hands_up standing holding_sword holding_book tying_hair against_wall on_couch',
    clothes:'breastplate shoulder_armor black_skirt white_shirt pleated_skirt knee_boots leg_warmers arm_warmers',
    gaze:'looking_back looking_at_viewer facing_away',prop:'sword_on_back sword weapon weapon_on_back school_bag book',
    trim:'floral_print print_kimono long_sleeves cherry_blossom_print',eyes:'yellow_eyes eyelashes',
    face:'blush smile parted_lips',people:'1girl solo knight'
  };
  for(const [key,names] of Object.entries(pairs))for(const n of names.split(' ')){
    assert.equal(lex.describe(n,{step:2}).topic,key,n);
    assert.equal(lex.describe(n).step,byId.get(key).step,n);
  }
});
test('background, lens, style, posted metadata and unknowns stay separate',()=>{
  for(const [id,names] of Object.entries({camera:'upper_body portrait from_below close-up head_out_of_frame feet_out_of_frame',light:'lens_flare reflection sunlight',time:'sunset night',place:'indoors outdoors building',nature:'cherry_blossoms cloud tree',objects:'bookshelf lantern',style:'pink_theme monochrome',meta:'watermark mosaic_censoring',other:'unlisted_custom_xx'})){
    for(const name of names.split(' '))assert.equal(lex.describe(name).topic,id,name);
  }
  assert.equal(lex.describe('unknown_artist',{type:1,step:2}).topic,'artist');
  assert.equal(lex.describe('unknown_character',{type:4,step:2}).topic,'identity');
  assert.equal(lex.describe('custom_sky',{type:3}).topic,'identity');
});
test('all model labels share the UI taxonomy and all existing sample labels remain addressable',()=>{
  for(const [n,t,,g,k] of labels)if(t!==9){
    const a=lex.describe(n);
    assert(byId.has(a.topic),n);
    assert.equal(a.step,groupFor(n,g,k,t),n);
    assert.equal(a.topic,topicFor(n,g,k,t),n);
  }
  for(const {phases} of Object.values(load('stages.json')))for(const t of phases.flatMap(p=>p.tags)){
    const tag=lex.describe(t.name,t);
    assert.equal(tag.topic,lex.describe(t.name).topic,t.name);
    assert.equal(tag.step,byId.get(tag.topic).step,t.name);
  }
});
test('selecting and deselecting does not move tags, change order or lose weight',()=>{
  const rows=Lex.splitTags('1.25::blue_eyes::, sitting, blue_sky, white_hair').map(t=>lex.describe(t.name,{...t,source:'manual'}));
  const overrides=new Map();
  const output=()=>choices(rows,overrides,10).map(t=>Lex.printTag(t,true)).join(', ');
  const orig=output();
  chooseBatch(rows,overrides,false);assert.equal(output(),'');
  assert.deepEqual(visibleTags(rows,new Set()),rows);
  chooseBatch([rows[3],rows[0]],overrides,true);
  assert.equal(output(),'1.25::blue eyes::, white hair');
  chooseBatch([rows[0]],overrides,false);assert.equal(output(),'white hair');
  chooseBatch(rows,overrides,true);assert.equal(output(),orig);
});
test('hidden candidates stay unchecked until picked, and new image results respect an empty selection',()=>{
  const rows=[{name:'smile',source:'image',prob:.95,step:0},{name:'blue_eyes',source:'image',prob:.08,step:0}];
  const edits=new Map();
  assert.equal(choices(rows,edits,10).length,1);
  chooseBatch(visibleTags(rows,new Set()),edits,true);assert.equal(choices(rows,edits,10).length,1);
  assert.equal(visibleTags(rows,new Set([0])).length,2);
  chooseBatch(rows,edits,false);
  rows.push({name:'sunset',source:'post',step:2});
  assert.equal(choices(rows,edits,10,true).length,0);
  chooseBatch([rows[1]],edits,true);
  assert.equal(choices(rows,edits,10,true)[0].name,'blue_eyes');
  assert.equal(visibleTags(rows,new Set()).length,3);
});
test('direct browser requests are the default, explicit alternate modes persist',()=>{
  assert.equal(channelFor(),'browser');
  assert.equal(channelFor({channel:'server'}),'browser');
  assert.equal(channelFor({channel:'index'}),'index');
  assert.equal(channelFor({channel:'server',channelVersion:1}),'server');
});
