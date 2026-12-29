// Offline examples from the same StoryAura index as the other tag metadata.
const seeds='dairi ebifurya tony_taka tsunako izumi_tsubasu itomugi-kun bkub mizuki_hitoshi shiromochi_sakura naga_u haruyama_kazunori'.split(' ').map(name=>({name,type:1}));
export function artistTerm(value){
  return value.normalize('NFKC').trim().replace(/^[+-]?(?:\d+\.?\d*|\.\d+)::(.+?)::$/,'$1').replace(/^(?:artist|画师)\s*:\s*/i,'').replace(/^@/,'').trim().toLowerCase().replace(/\s+/g,'_');
}
export function artistMatches(term,remote=[],saved=[]){
  const results=new Map();
  for(const t of [...saved,...seeds]){
    if(t.type===1&&[t.name,t.cn,t.alias].some(v=>v&&artistTerm(v).includes(term)))results.set(t.name,{...t,origin:'本地'});
  }
  for(const t of remote)if(t.type===1&&t.name)results.set(t.name,{...t,origin:t.indexed?'◇ 备用索引':'✓ D 站'});
  const rank=t=>t.name===term?0:[t.alias,t.cn].some(v=>v&&artistTerm(v)===term)?1:t.name.startsWith(term)?2:3;
  return [...results.values()].sort((a,b)=>rank(a)-rank(b)||(b.count||0)-(a.count||0)).slice(0,30);
}
