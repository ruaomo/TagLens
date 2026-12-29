// Only resolve mutually exclusive model suggestions. A user's explicit choices,
// original-post tags, artist/identity tags and entered words retain precedence.
const hues='black|blue|brown|grey|gray|green|orange|pink|purple|red|white|aqua|yellow|silver|gold|blonde|light_blue|light_brown|dark_blue|dark_brown';
const color=new RegExp('^('+hues+')_(eyes|hair|shirt|necktie|skirt|jacket|sweater|dress|shorts|footwear|legwear|socks|pants|boots|gloves|cape|coat)$');
function bucket(name){
  const hit=name.match(color);
  if(hit)return hit[2];
  if(/^(?:small|medium|large|huge|gigantic|very_large)_breasts$/.test(name))return 'size';
  if(/^(?:cat|fox|dog|rabbit|wolf|horse|mouse|sheep|bear)_ears$/.test(name))return 'ears';
  if(/^(?:closed_mouth|open_mouth|parted_lips)$/.test(name))return 'mouth';
  if(/^(?:indoors|outdoors)$/.test(name))return 'place';
  if(/^(?:day|night)$/.test(name))return 'time';
  return '';
}
export function refine(tags){
  const evidence=new Set(tags.filter(t=>t.prob>=.12&&!t.weak).map(t=>t.name));
  const solo=evidence.has('solo')||evidence.has('1girl')!==evidence.has('1boy');
  const multiple=[...evidence].some(n=>/^(multiple_(girls|boys|others)|[2-9]\+?(girls|boys|others))$/.test(n))||evidence.has('1girl')&&evidence.has('1boy');
  const best=new Map();
  for(const t of tags){
    t.review=t.weak?'仅有单处局部证据':'';
    const key=bucket(t.name);
    if(!key||t.weak)continue;
    if(key==='place'||key==='time'){
      if(evidence.has('split_screen')||evidence.has('multiple_views'))continue;
    }else if(!solo||multiple)continue;
    if(key==='eyes'&&['heterochromia','multicolored_eyes','gradient_eyes'].some(n=>evidence.has(n)))continue;
    if(key==='hair'&&['multicolored_hair','gradient_hair','two-tone_hair','streaked_hair','split-color_hair','colored_inner_hair','colored_tips'].some(n=>evidence.has(n)))continue;
    if(evidence.has('multicolored_'+key))continue;
    const score=.75*t.prob+.25*(t.base??t.prob);
    const prev=best.get(key);
    if(!prev||score>prev.score)best.set(key,{t,score});
  }
  for(const t of tags){
    const leader=best.get(bucket(t.name));
    if(!t.review&&leader&&leader.t!==t&&leader.t.prob>=.18)t.review='与 '+leader.t.name+' 的判断不同';
  }
  if(solo&&!multiple){
    const species=/^(cat|fox|dog|rabbit|wolf|horse|mouse|sheep|bear)_(ears|girl|boy|tail)$/;
    const ears=tags.filter(t=>species.test(t.name)&&t.name.endsWith('_ears')&&t.prob>=.12&&!t.weak).sort((a,b)=>b.prob-a.prob);
    // In near-ties prefer the generic animal_ears tag to a guessed species.
    if(ears.length){
      const uncertain=ears.length>1&&ears[0].prob-ears[1].prob<.12;
      for(const t of tags){
        if(!species.test(t.name))continue;
        if(uncertain)t.review='多种兽耳的分数相近，请查看原图确认';
        else if(t.name.split('_')[0]!==ears[0].name.split('_')[0])t.review='与 '+ears[0].name+' 的判断不同';
      }
    }
  }
  return tags;
}
export function regionAllowed(topic){
  return ['eyes','hair','face','body','traits','trim','clothes','accessory','pose','prop','nature','place','objects','light'].includes(topic);
}
