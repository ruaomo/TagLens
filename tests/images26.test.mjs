import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import sharp from 'sharp';
import {encodePNG,cleanJPEG,stripPNG} from '../public/engine/output.mjs';
import {doubleImage,classes,taps} from '../public/engine/scale.mjs';
import {snapshot} from '../app/archive.js';
const model=new Float32Array(Uint8Array.from(readFileSync('public/engine/illustration-x2.bin')).buffer);
const bytes=async blob=>Buffer.from(await blob.arrayBuffer());
const chunks=b=>{
  const out=[];
  for(let p=8;p+12<=b.length;p+=12+b.readUInt32BE(p))out.push(b.toString('ascii',p+4,p+8));
  return out;
};
test('learned filters preserve solid fills and never bleed transparent RGB',()=>{
  assert.equal(model.length,classes*4*taps);
  for(let i=0;i<model.length;i+=taps)assert(Math.abs(1-model.slice(i,i+taps).reduce((a,b)=>a+b,0))<1e-5);
  for(const tone of [[44,90,221,255],[35,120,241,134],[0,0,0,0]]){
    const input=new Uint8ClampedArray(tone);
    const next=doubleImage(input,1,1,model);
    assert.deepEqual([...next],Array(4).fill(tone).flat());
  }
  const result=doubleImage(new Uint8ClampedArray([255,0,0,0,0,255,0,255]),2,1,model);
  assert(!result.some((v,i)=>i%4===0&&v!==0));
});
test('2x and 4x reproduce correct sizes with details beyond pixel replication',async()=>{
  const input=await sharp('public/illustrations/sakura.webp').resize(65,78).ensureAlpha().raw().toBuffer();
  const first=doubleImage(input,65,78,model);
  const second=doubleImage(first,130,156,model);
  assert.equal(first.length,130*156*4);assert.equal(second.length,260*312*4);
  assert(second.some((v,i)=>i%8===0&&Math.abs(v-second[i+4])>4));
  const png=await bytes(await encodePNG(second,260,312));
  const meta=await sharp(png).metadata();assert.deepEqual([meta.width,meta.height],[260,312]);
});
test('PNG exports round-trip exact RGBA and remove EXIF, XMP, PNG text and trailing payloads',async()=>{
  const rgba=Buffer.alloc(19*53*4);
  for(let i=0;i<rgba.length;i++)rgba[i]=i%239;
  const raw={width:19,height:53,channels:4};
  const original=await sharp(rgba,{raw}).withExif({IFD0:{Artist:'SAMPLE-METADATA'}}).withXmp('<x:xmpmeta xmlns:x="adobe:ns:meta/">SAMPLE-SECRET</x:xmpmeta>').png().toBuffer();
  const text=Buffer.from('parameters\0PRIVATE-PROMPT');
  const extra=Buffer.alloc(text.length+12);extra.writeUInt32BE(text.length);extra.write('tEXt',4);text.copy(extra,8);
  const full=Buffer.concat([original.subarray(0,-12),extra,original.subarray(-12),Buffer.from('TRAILING')]);
  assert(chunks(full).includes('tEXt')&&chunks(full).includes('eXIf'));
  const pixels=await sharp(original).ensureAlpha().raw().toBuffer();
  for(const blob of [stripPNG(full),await encodePNG(pixels,19,53)]){
    const clean=await bytes(blob);
    assert.deepEqual([...new Set(chunks(clean))],['IHDR','IDAT','IEND']);
    for(const word of ['PRIVATE-PROMPT','SAMPLE-METADATA','SAMPLE-SECRET','TRAILING'])assert(!clean.includes(word));
    assert.deepEqual(await sharp(clean).ensureAlpha().raw().toBuffer(),rgba);
  }
});
test('JPEG removes APP metadata, comments and bytes after EOI, including progressive scans',async()=>{
  for(const progressive of [false,true]){
    const jpeg=await sharp('public/illustrations/fox.webp').resize(146).withMetadata({orientation:6})
      .withExifMerge({IFD0:{Artist:'PRIVATE-ARTIST'}}).withXmp('<x:xmpmeta xmlns:x="adobe:ns:meta/">PRIVATE-XMP</x:xmpmeta>').jpeg({progressive}).toBuffer();
    const original=Buffer.concat([jpeg.subarray(0,2),Buffer.from([255,254,0,6]),Buffer.from('NOTE'),jpeg.subarray(2),Buffer.from('PRIVATE-TAIL')]);
    assert((await sharp(original).metadata()).exif);
    const clean=await bytes(cleanJPEG(original));
    const info=await sharp(clean).metadata();
    for(const k of ['icc','xmp','exif','iptc','orientation'])assert.equal(info[k],undefined);
    assert(!clean.includes('PRIVATE-')&&!clean.includes('NOTE'));
    assert.deepEqual(await sharp(clean).raw().toBuffer(),await sharp(original).raw().toBuffer());
  }
});
test('history captures independent results without network prefs, unrelated lookups or extra uploads',()=>{
  const src={img:{tags:[{name:'white_hair',prob:.81}],completed:[0,1,2],chars:[{name:'c'}]},manual:[],order:['white_hair'],customGroup:new Map([['white_hair','hair']]),more:new Set([1]),manualOnly:false,
    rows:[{name:'white_hair'}],weights:new Map([['white_hair',1.35]]),overrides:new Map([['white_hair',false]]),verified:new Map([['c',{}],['unrelated',{}]]),indexed:new Map(),prefs:{detail:10,online:true,channel:'server',spaces:false},description:'白发',textParsed:{tags:[]},display:{language:'zh'}};
  const saved=snapshot(src);src.img.tags.length=0;src.rows[0].name='changed';src.overrides.clear();src.weights.clear();
  assert.equal(saved.rows[0].name,'white_hair');assert.equal(saved.img.tags[0].prob,.81);assert.deepEqual(saved.img.completed,[0,1,2]);
  assert.deepEqual([...saved.verified.keys()],['c']);assert(!('channel' in saved.prefs));assert(!('online' in saved.prefs));
  assert.equal(saved.overrides.get('white_hair'),false);assert.equal(saved.weights.get('white_hair'),1.35);
});
