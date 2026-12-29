// Compose from positive, selected visual evidence only. Never infer attribution,
// relationships between people, or a character's identity from their features.
const colors={black:'黑',white:'白',blue:'蓝',green:'绿',yellow:'黄',purple:'紫',red:'红',grey:'灰',gray:'灰',blonde:'金',gold:'金',silver:'银',brown:'棕',orange:'橙',pink:'粉',aqua:'水蓝',light_blue:'浅蓝',dark_blue:'深蓝'};
const nouns={umbrella:'雨伞',hair:'头发',eyes:'眼睛',shirt:'衬衫',skirt:'裙子',dress:'连衣裙',jacket:'夹克',socks:'袜子',shorts:'短裤',hat:'帽子',necktie:'领带',sky:'天空',ribbon:'丝带',footwear:'鞋',gloves:'手套',bow:'蝴蝶结',thighhighs:'过膝袜',kimono:'和服',background:'背景'};
const special={oversized_clothes:'宽松剪裁',tight_clothes:'紧身剪裁',neon_lights:'霓虹灯',knight:'骑士',sword_on_back:'背在身后的剑',red_gemstone:'红色宝石',grey_hair:'灰发',animal_ear_fluff:'兽耳上的绒毛',from_behind:'背面视角',from_side:'侧面视角',medium_hair:'中长发',very_long_hair:'超长发',architecture:'建筑',red_cape:'红色披风',pink_lips:'粉色嘴唇',parted_lips:'双唇微张',smile:'微笑',closed_mouth:'双唇闭合',blush:'脸颊微红',open_mouth:'嘴唇张开',hair_between_eyes:'垂到两眼之间的发丝',hair_over_one_eye:'遮住一只眼的发丝',high_ponytail:'高马尾',long_hair:'长发',short_hair:'短发',ahoge:'呆毛',ponytail:'马尾',twintails:'双马尾',tree:'树木',cloud:'云朵',pleated_skirt:'百褶裙',looking_at_viewer:'望向镜头',looking_away:'望向别处',looking_back:'回头看',looking_to_the_side:'望向一旁',facing_viewer:'面向镜头',looking_up:'向上看',looking_down:'低头看',sitting:'坐着',standing:'站立',walking:'行走',head_tilt:'侧着头',falling_petals:'飘落的花瓣',cherry_blossoms:'樱花',full_body:'全身构图',upper_body:'半身构图',close_up:'特写',from_below:'仰视视角',from_above:'俯视视角',portrait:'肖像构图',indoors:'室内',outdoors:'户外',sunset:'日落',simple_background:'简洁背景'};
const english={portrait:'portrait framing',from_behind:'a rear view',from_side:'a side view',high_ponytail:'a high ponytail',ponytail:'a ponytail',simple_background:'a simple backdrop',virtual_youtuber:'a virtual streamer',knight:'a knight',looking_at_viewer:'looking toward the viewer',facing_viewer:'facing the viewer',smile:'smiling',blush:'a blush',open_mouth:'parted lips',closed_mouth:'closed lips',cowboy_shot:'thigh-up framing',upper_body:'upper-body framing',full_body:'full-body framing',from_below:'a low angle',from_above:'a high angle',cloud:'clouds',tree:'trees',mountain:'mountains',head_tilt:'a tilted head',hair_between_eyes:'strands of hair between the eyes',ahoge:'a stray lock of hair',headphones_around_neck:'headphones around the neck'};
const colorRE=new RegExp('^('+Object.keys(colors).join('|')+')_('+Object.keys(nouns).join('|')+')$');
const isVisual=t=>![1,3,5].includes(t.type)&&!['artist','meta','other'].includes(t.topic)&&(t.weight==null||Number(t.weight)>0);
const text=n=>n.replaceAll('_',' ');
function formatList(items,en){
  const list=[...new Set(items.filter(Boolean))];
  if(!en)return list.join('、');
  return list.length<=2?list.join(' and '):list.slice(0,-1).join(', ')+', and '+list.at(-1);
}
export function narrate(selected,lang='zh',size='long'){
  const en=lang==='en',brief=size==='short',words=selected.filter(isVisual);
  const names=new Set(words.map(t=>t.name)),has=n=>names.has(n),skip=new Set(['solo','solo_focus','holding','female_focus','male_focus','no_humans','original','multiple_girls','multiple_boys']);
  const lines=[],say=(zh,eng)=>{const s=en?eng:zh;if(s)lines.push(s+(en?'.':'。'))};
  const join=items=>formatList(items,en);
  const people=[],characters=words.filter(t=>t.type===4);
  for(const role of ['girl','boy','other']){
    const count=words.find(t=>new RegExp('^([1-9][0-9]*\\+?)'+role+'s?$').test(t.name));
    if(count)skip.add(count.name);
    if(!count&&!has('multiple_'+role+'s'))continue;
    const num=count?.name.split(role)[0],many=num!=='1';
    const noun=role==='girl'?'女孩':role==='boy'?'男孩':'人物';
    people.push(en?(many?(num||'several')+' '+(role==='other'?'people':role+'s'):'a '+(role==='other'?'person':role)):(many?(num?.replace('+',' 位以上')||'多')+(num?.includes('+')?'':'位'):'一位')+noun);
  }
  const pretty=new Map();
  for(const t of words){
    const n=t.name,hit=n.match(colorRE);
    if(hit){
      const [,c,base]=hit;
      skip.add(base);
      const attr=base==='hair'?['very_long','long','medium','short','very_short','wavy','curly']:base==='skirt'?['pleated']:base==='shirt'?['collared','frilled']:[];
      const matches=attr.map(a=>a+'_'+base).filter(has);
      const detail=matches[0];
      if(detail&&!words.some(t=>/^(?:multiple_|[2-9]\+?(?:girls|boys))/.test(t.name))&&people.length<=1){
        skip.add(detail);
        const cn=special[detail]||words.find(t=>t.name===detail)?.cn||nouns[base];
        pretty.set(n,en?(base==='hair'?text(detail.slice(0,-5))+' '+text(c)+' hair':text(c)+' '+text(detail)):colors[c]+'色'+cn);
      }else pretty.set(n,en?text(n):colors[c]+'色'+nouns[base]);
    }
  }
  for(const [generic,specific] of Object.entries({ponytail:['high_ponytail','low_ponytail'],petals:['falling_petals'],hair_ornament:['hairclip','hair_bow','hair_bell','hairpin'],animal_ears:['fox_ears','cat_ears','rabbit_ears','wolf_ears','dog_ears'],tail:['fox_tail','cat_tail','wolf_tail'],smile:['light_smile','grin'],long_hair:['very_long_hair'],eyelashes:['long_eyelashes'],skirt:['pleated_skirt'],kimono:['print_kimono'],jewelry:['earrings','necklace'],sky:['cloudy_sky'],moon:['full_moon'],headphones:['headphones_around_neck'],hair:['long_hair','short_hair'],shirt:['collared_shirt'],breasts:['small_breasts','medium_breasts','large_breasts']}))if(specific.some(has))skip.add(generic);
  const label=t=>pretty.get(t.name)||(en?(english[t.name]||text(t.name)):(special[t.name]||t.cn||text(t.name)));
  for(const [generic,details] of Object.entries({teeth:['upper_teeth_only'],cloudy_sky:['cloud'],lips:['pink_lips','parted_lips'],weapon:['sword','sheath','sword_on_back'],sword:['sword_on_back'],weapon_on_back:['sword_on_back'],architecture:['east_asian_architecture'],building:['east_asian_architecture'],japanese_clothes:['kimono','print_kimono'],headphones:['headset'],cape:['red_cape'],flower:['cherry_blossoms'],piercing:['ear_piercing']}))if(details.some(has))skip.add(generic);
  const afterRain=words.some(t=>t.name==='wet'&&t.afterRain);
  if(afterRain)skip.add('wet');
  const umbrella=words.find(t=>t.name.endsWith('_umbrella')&&colorRE.test(t.name));
  if(umbrella&&has('holding_umbrella')){
    const color=umbrella.name.split('_')[0];
    pretty.set('holding_umbrella',en?'holding '+(/^[aeiou]/.test(color)?'an ':'a ')+label(umbrella):'撑着一把'+label(umbrella));
    skip.add(umbrella.name);
  }
  const singular=has('solo')||people.length===1&&(has('1girl')||has('1boy')||has('1other'));
  const values=(topics,max=6)=>words.filter(t=>topics.split(' ').includes(t.topic)&&!skip.has(t.name)&&t.type!==4&&!/^[:;<>]/.test(t.name)).slice(0,brief?Math.min(2,max):max).map(label);
  const group=(topics,max)=>join(values(topics,max));
  const who=join(people),ids=join(characters.map(label)),role=group('people identity',3);
  const subject=who||ids,person=has('1girl')?'女孩':has('1boy')?'男孩':'人物';
  const pronoun=singular?(has('1girl')?'She':has('1boy')?'He':'The figure'):'The figures';
  const colorsOfHair=words.filter(t=>t.topic==='hair'&&colorRE.test(t.name));
  const eyeColor=words.filter(t=>t.topic==='eyes'&&colorRE.test(t.name));
  const different=has('heterochromia')&&eyeColor.length===2;
  const withColors=singular&&subject&&colorsOfHair.length===1&&(eyeColor.length===1||different);
  if(withColors){
    const a=label(colorsOfHair[0]),b=different?(en?'different-colored eyes':'一双异色的眼睛'):label(eyeColor[0]);
    say('画面中是'+subject+(who&&ids?'（'+ids+'）':'')+'，有着'+a+'和'+b,'The image shows '+subject+(who&&ids?' ('+ids+')':'')+' with '+a+' and '+b);
    skip.add(colorsOfHair[0].name);skip.add(eyeColor[0].name);
  }else if(subject)say('画面中有'+subject+(who&&ids?'（'+ids+'）':''),'The image shows '+subject+(who&&ids?' ('+ids+')':''));
  if(different&&singular){
    const [a,b]=eyeColor.map(t=>t.name.slice(0,-5));
    const sided=eyeColor[0].side==='left'&&eyeColor[1].side==='right';
    say(sided?'左眼是'+colors[a]+'色，右眼是'+colors[b]+'色':'双眼分别是'+colors[a]+'色和'+colors[b]+'色',sided?'The left eye is '+a+' and the right eye is '+b:'One eye is '+a+' and the other is '+b);
    for(const t of eyeColor)skip.add(t.name);
    skip.add('heterochromia');
  }
  if(role)say('人物设定为'+role,'The character design features '+role);
  const pony=singular&&['high_ponytail','ponytail','twintails','low_ponytail'].find(n=>has(n)&&!skip.has(n));
  if(pony){
    const style=label(words.find(t=>t.name===pony));
    if(!en&&subject&&!role)lines[lines.length-1]=lines.at(-1).slice(0,-1)+'，扎着'+style+'。';
    else say(person+'扎着'+style,'The hair is styled in '+style);
    skip.add(pony);
  }
  const look=group('hair eyes traits body',brief?2:7);
  if(look&&(!brief||!withColors))say('人物的外貌特征包括'+look,'Distinctive features include '+look);
  const pronounCN=singular&&subject?(has('1girl')?'她':has('1boy')?'他':person):person;
  const specialTrim=words.filter(t=>['oversized_clothes','tight_clothes'].includes(t.name));
  const hasGarment=words.some(t=>t.topic==='clothes'&&!specialTrim.includes(t)&&!skip.has(t.name));
  if(hasGarment&&!en)for(const t of specialTrim)skip.add(t.name);
  const clothes=group('clothes',5),trim=brief?'':join([...(!en&&hasGarment?specialTrim.map(label):[]),...values('trim',3)]),access=group('accessory',4),prop=group('prop',3);
  if(clothes||trim)say((clothes?(singular?pronounCN+'穿着':'服装包括')+clothes:'')+(trim?(clothes?'，':'')+'服饰细节有'+trim:''),'The outfit features '+join(values(brief&&clothes?'clothes':'clothes trim',7).map(v=>/\b(shirt|skirt|dress|jacket|kimono|coat|tie|collar|cape|sweater|uniform)$/.test(v)?(/^[aeiou]/i.test(v)?'an ':'a ')+v:v)));
  if(access)say('配饰有'+access,'Accessories include '+access);
  const pose=group('pose',3);
  const turn=has('looking_back')&&has('looking_at_viewer');
  const gaze=turn?(en?'looking back at the viewer':'回望镜头'):group('gaze',2);
  const smiling=has('smile')&&!skip.has('smile');
  if(smiling)skip.add('smile');
  const face=group('face',3);
  const action=[pose,smiling?(gaze?'微笑着'+gaze:'面带微笑'):gaze].filter(Boolean);
  if(action.length){
    const verbs=[...values('pose',3),smiling?'smiling':'',...(turn?[gaze]:values('gaze',2))].filter(Boolean);
    say((singular?pronounCN:'人物')+action.join('，'),singular&&(!pose||/^(sitting|standing|walking|jumping|running|dancing|kneeling|lying)$/.test(pose))?pronoun+' is '+join(verbs):'The scene captures '+join(verbs));
  }
  if(face&&(!brief||!lines.length))say('面部细节包括'+face,'Facial details include '+face);
  if(prop)say('画面中还能看到'+prop,'Visible props include '+prop);
  const outdoors=has('outdoors')&&!has('indoors'),indoors=has('indoors')&&!has('outdoors');
  if(indoors||outdoors)skip.add(indoors?'indoors':'outdoors');
  const place=group('place',3),time=group('time',2),scene=group('nature objects',7),light=group('light',3),shot=group('camera style',3);
  const setting=outdoors?'户外':indoors?'室内':'';
  if(setting||time){
    const clock=has('night')?'at night':has('sunset')?'at sunset':has('day')?'by day':'';
    say('画面描绘了'+time+(time&&setting?'的':'')+setting+'景象','The scene '+(setting?'is set '+(indoors?'indoors':'outdoors'):'takes place')+(time?' '+(clock||'in '+time):''));
  }
  if(scene||place)say('背景中可以看到'+(afterRain?'雨后的':'')+[place,scene].filter(Boolean).join('、'),'The background includes '+group('place nature objects',9)+(afterRain?' after the rain':''));
  else if(afterRain)say('画面呈现出雨后的湿润感','The scene looks wet after the rain');
  if(light&&(!brief||!lines.length))say('画面中可见'+light,'Lighting effects include '+light);
  if(shot&&(!brief||!lines.length))say('画面采用'+shot,'The composition uses '+shot);
  if(!lines.length&&has('no_humans'))say('画面中没有人物','There are no people in the scene');
  return lines.join(en?' ':'');
}
