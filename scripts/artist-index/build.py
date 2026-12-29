"""Run in a temporary directory containing artists.csv and raw.tar.zst. See SOURCES.md."""
import csv,re,gzip,json,zstandard as z,tarfile,shutil,subprocess
from pathlib import Path
here=Path(__file__).resolve().parent
out=here.parents[1]/'public/engine'
with open('raw.tar.zst','rb') as src:
 for member in (archive:=tarfile.open(mode='r|',fileobj=z.ZstdDecompressor(max_window_size=2147483648).stream_reader(src))):
  name=member.name.split('/')[-1]
  if name in ('offsets.npy','vocab.tsv','tag_ids.npy'):
   with open(name,'wb') as dst:shutil.copyfileobj(archive.extractfile(member),dst,1048576)
names={r[0]:int(r[2]) for i,r in enumerate(csv.reader(open('artists.csv',encoding='utf-8-sig'))) if i}
rows=[r.rstrip('\n').split('\t') for r in open('vocab.tsv') if not r.startswith('tag_id\t')]
vocab={name:int(freq) for _,name,cat,freq in rows if cat=='general'}
def kind(row):
 n,_,cn,g,k,*_=row
 if k in ['文字','审查','性行为','胸部','性器官','内衣','臀部','人种','性别'] or re.search(r'censor|nippl|nude|naked|breast|penis|pussy|sex|nsfw|panties|underwear|ass_|_ass$|pubic|fetish|_cum|erect|orgasm|grop|explicit|lewd|bondage|bra$|areola|genital|undress|panty|cleavage|crotch|loli|shota|bukkake|rape|topless|bottomless|tentacles|bra_|sensitive|spread_legs|cameltoe|suggestive|doujinshi|bad_anatomy|signature|watermark|sample|speech_bubble|commentary|translated|username',n):return 0
 if g=='画风' or re.search(r'light|glow|reflection|sunset|silhouette|glitter|sparkle|shadow|_tone|colorful|paint|\(medium\)|bloom|shading|lineart|outline|pixel_art|_style|chromatic|gradient_background',n):return 5
 if g in ['构图','背景']:return 4
 if g in ['表情','动作','眼睛']:return 3
 if g in ['头发','服装','饰品','身体']:return 2
 if g in ['动物','物品','食物']:return 1
 return 0
w=[0,.65,.81,1,1.46,2.15]
labels=[r for r in json.loads((out/'labels.json').read_text()) if r[1]==0 and r[0] in vocab and kind(r)]
labels.sort(key=lambda r:w[kind(r)]**2*vocab[r[0]],reverse=True)
labels=labels[:4096]
f={r[0]:i for i,r in enumerate(labels)}
for idx,name,cat,freq in rows:
 if cat=='artist':names.setdefault(name,int(freq))
idmap={n:i for i,n in enumerate(names)}
with open('mapping','w') as file:
 for idx,name,cat,freq in rows:
  key=-10-idmap[name] if cat=='artist' else -2 if name in {'ai_generated','ai_assisted','third-party_edit','collaboration','style_parody','photo','artist_request','cosplay_photo','artist_collaboration','duplicate'} else f.get(name,-1)
  print(key,file=file)
with open('terms','w') as file:
 for r in labels:print(kind(r),vocab[r[0]],file=file)
with open(out/'artist-names29.gzp','wb') as file:file.write(gzip.compress(''.join(f'{n}\t{c}\n' for n,c in names.items()).encode(),compresslevel=7,mtime=0))
m={'total':len(names),'terms':[[r[0],r[2],kind(r),vocab[r[0]]] for r in labels]}
print('names',len(names),flush=True)
del rows, names, idmap
subprocess.run(['g++','-O3',str(here/'index.cpp'),'-o','agg'],check=True)
m['posts'],m['used'],m['valid']=map(int,subprocess.check_output(['./agg',str(m['total'])]).split())
raw=open('sparse','rb').read();at=0;start=0;m['shards']=[]
for i in range(m['total']):
 at+=3+raw[at+2]*2
 if (i+1)%90000==0 or i+1==m['total']:
  h=len(m['shards']);content=gzip.compress(raw[start:at],compresslevel=6,mtime=0)
  (out/f'artist29-{h}.gzp').write_bytes(content);m['shards'].append([i+1,len(content)]);start=at
assert at==len(raw)
(out/'artist29.json').write_text(json.dumps(m,ensure_ascii=False,separators=(',',':'))+'\n')
print({k:v for k,v in m.items() if k!='terms'})
