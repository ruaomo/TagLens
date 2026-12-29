// Review is advisory. Only the checked actions may change an existing chain.
import {byId} from './taxonomy.js';
const colors=/^(?:blue|red|brown|yellow|green|black|white|aqua|grey|purple|pink|blonde|light_blue|orange|dark_blue)_/;
const variants={
 ponytail:'high_ponytail low_ponytail side_ponytail',skirt:'pleated_skirt miniskirt long_skirt',shirt:'collared_shirt frilled_shirt sleeveless_shirt dress_shirt',
 hair_ornament:'hairclip hair_bow hairpin hair_flower',flower:'cherry_blossoms rose sunflower',sky:'blue_sky night_sky starry_sky cloudy_sky',
 tail:'fox_tail cat_tail dog_tail wolf_tail',animal_ears:'fox_ears cat_ears dog_ears wolf_ears rabbit_ears',
 smile:'light_smile grin',shoes:'sneakers boots high_heels',dress:'sundress',umbrella:'holding_umbrella',sword:'holding_sword',book:'holding_book',
 moon:'full_moon crescent_moon',tree:'cherry_blossoms',petals:'falling_petals',glasses:'round_eyewear',hair:'long_hair short_hair',eyes:'heterochromia'
};
export function relatedTo(name,other,lex){
  if(name===other)return false;
  const base=name.replace(colors,'');
  return (variants[base]||'').split(' ').includes(other)||other.replace(colors,'')===name||lex.parents(other).includes(name);
}
function oneEdit(a,b){
  if(Math.abs(a.length-b.length)>1||a===b)return false;
  if(a.length>b.length)return oneEdit(b,a);
  let i=0;while(i<a.length&&a[i]===b[i])i++;
  if(a.length!==b.length)return a.slice(i)===b.slice(i+1);
  return a.slice(i+1)===b.slice(i+1)||(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
}
export function textReview(targets,selected,lex,parsed){
  const included=new Set(selected.map(t=>t.name)),denied=new Set(parsed.denied||[]);
  const result=[],used=new Set();
  const candidates=[...lex.db.values()].filter(t=>t.type===0);
  function suggest(t,n,reason,replace=false){
    if(!lex.db.has(n)||included.has(n)||denied.has(n)||denied.has(n.replace(colors,''))||used.has(n))return;
    used.add(n);result.push({from:t.name,name:n,reason,replace});
  }
  for(const t of targets){
    if([1,3,4,5].includes(t.type)||(t.weight??1)<=0)continue;
    if(!lex.db.has(t.name)){
      const resolved=lex.resolve(t.name);
      if(resolved.length===1)suggest(t,resolved[0],'本地同义词',true);
      else if(resolved.length>1)for(const n of resolved)suggest(t,n,'本地词组拆分');
      else if(t.name.length>=4&&t.name.length<60){
        for(const row of candidates.filter(r=>oneEdit(t.name,r.name)).sort((a,b)=>(b.count||0)-(a.count||0)).slice(0,3))suggest(t,row.name,'拼写相近，请核实',true);
      }
    }
    for(const row of parsed.tags||[])if(relatedTo(t.name,row.name,lex))suggest(t,row.name,'原文中有更具体的描述');
    for(const parent of lex.parents(t.name))suggest(t,parent,'词库关联的上位词');
    const base=t.name.replace(colors,'');
    if(base!==t.name)suggest(t,base,'保留对应的基础词');
    for(const n of (variants[t.name]||'').split(' ').filter(Boolean).slice(0,5))suggest(t,n,'可选细分词，需对照原文');
  }
  return result;
}
// Combine independent views for ranking. These are model scores, not a
// statement of correctness. Never infer a location, artist or identity by crop.
export function compareViews(targets,selected,lex,parsed,views){
  const active=new Set(selected.map(t=>t.name)),denied=new Set(parsed.denied||[]);
  const scores=new Map(),suggestions=[];
  for(const {label,hits} of views)for(const hit of hits){
    const p=scores.get(hit.name)||[];
    p.push({label,score:hit.prob});scores.set(hit.name,p);
  }
  const evidence=new Map();
  for(const [name,levels] of scores){
    levels.sort((a,b)=>b.score-a.score);
    evidence.set(name,{best:levels[0].score,label:levels[0].label,second:levels[1]?.score||0,views:levels.filter(v=>v.score>=.15).length});
  }
  for(const [name,value] of evidence){
    if(active.has(name)||denied.has(name)||denied.has(name.replace(colors,'')))continue;
    const match=lex.db.get(name);
    if(match?.type!==0||!match||value.best<.14)continue;
    const direct=targets.find(t=>relatedTo(t.name,name,lex));
    const anchor=direct||targets.find(t=>t.topic===match.topic);
    if(!anchor||(!direct&&value.best<.28&&value.second<.14))continue;
    suggestions.push({name,from:direct?.name||byId.get(match.topic)?.label||anchor.name,reason:value.views>=2?'多处检出':'局部候选，需确认',...value,direct:!!direct});
  }
  suggestions.sort((a,b)=>Number(b.direct)-Number(a.direct)||b.best+b.second*.6-a.best-a.second*.6);
  return {evidence,suggestions:suggestions.slice(0,35)};
}
export function weightChanges(list,scope,mode,value){
  if(!Number.isFinite(value))throw Error('请输入有效数字');
  return list.map(t=>{
    if(!scope.has(t.name))return t;
    const weight=mode==='add'?Number(((t.weight??1)+value).toFixed(6)):value;
    if(!Number.isFinite(weight))throw Error('数值过大');
    return {...t,weight};
  });
}
export function reviseChain(chain,changes){
  const replace=new Map(changes.filter(r=>r.replace).map(r=>[r.from,r.name]));
  const out=new Map();
  for(const t of chain){
    const name=replace.get(t.name)||t.name;
    if(!out.has(name))out.set(name,name===t.name?t:{name,weight:t.weight??1});
  }
  for(const r of changes)if(!r.replace&&!out.has(r.name))out.set(r.name,{name:r.name,weight:1});
  return [...out.values()];
}
