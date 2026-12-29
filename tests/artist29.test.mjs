import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {match} from '../public/engine/artist-match32.mjs';
import {detailFit} from '../app/artist-index.js';
import {direct} from '../app/artist-browser.js';
import {sourceURL} from '../lib/gallery.js';
const memory=new Map();
function load(name){
 if(!memory.has(name)){
  const b=fs.readFileSync('public/engine/'+name);
  memory.set(name,name.endsWith('.json')?JSON.parse(b):name.includes('names')?gunzipSync(b).toString().trimEnd().split('\n'):gunzipSync(b));
 }
 return memory.get(name);
}
test('scan complete data and recompute clusters with a different style',async()=>{
 const find=names=>match({tags:names.map(name=>({name,prob:.9}))},()=>{},load);
 const ink=await find(['monochrome','greyscale','sketch','lineart','comic','chibi']);
 const sky=await find(['sunset','sky','scenery','cloud','sunlight','outdoors','silhouette']);
 assert.equal(ink.total,578228);assert.equal(ink.valid,556096);assert.equal(ink.items.length,120);
 assert.notEqual(ink.items[0].name,sky.items[0].name);
 for(const r of [ink,sky]){
   const fit=detailFit(r,4);
   assert(fit.parts.length>0&&fit.parts.length<=4);assert(fit.gap<=fit.single);
   console.log(r.items[0].name,fit.trials,fit.single,fit.gap);
 }
 const menu=await match({term:'wlop'},()=>{},load);
 assert.equal(menu.hits[0].name,'wlop');
});
test('browser-only requests omit credentials and reject private profiles or tokens',async t=>{
 const calls=[];
 t.mock.method(globalThis,'fetch',async(url,opts)=>{calls.push({url,opts});return Response.json([])});
 const signal=new AbortController().signal;
 await direct(sourceURL('wlop',1),signal);
 const {url,opts}=calls[0];
 assert.equal(new URL(url).hostname,'danbooru.donmai.us');
 assert.equal(opts.redirect,'error');
 assert.equal(opts.cache,'no-store');
 assert.equal(opts.credentials,'omit');
 assert.equal(opts.mode,'cors');
 assert.equal(opts.referrerPolicy,'no-referrer');
 assert.deepEqual(opts.headers,{Accept:'application/json'});
 await assert.rejects(direct('https://cdn.donmai.us/posts.json',signal));
 await assert.rejects(direct('https://danbooru.donmai.us/profile.json',signal));
 await assert.rejects(direct(sourceURL('wlop',2)+'&api_key=blocked',signal));
 assert.equal(calls.length,1);
});
