// Only reorder an attribute inside the same clause. Never move a color across
// a different subject, a negative expression, or a sentence boundary.
export const phrases25={
 '短款':'crop_top','运动':'sportswear','宽松':'oversized_clothes','紧身':'tight_clothes','修身':'tight_clothes','无人出镜':'no_humans','空无一人':'no_humans','没有人':'no_humans','没有人物':'no_humans','不含人物':'no_humans',
 '戴着一副眼镜':'glasses','不露齿':'closed_mouth','双眼紧闭':'closed_eyes','闭着双眼':'closed_eyes','面无表情':'expressionless',
 '背对镜头':'facing_away','背向镜头':'facing_away','回头望向镜头':'looking_back looking_at_viewer','侧身回眸':'from_side looking_back',
 '双臂交叉':'crossed_arms','双臂抱在胸前':'crossed_arms','双手插在口袋里':'hands_in_pockets','抬起双手':'arms_up',
 '披散着长发':'hair_down long_hair','及腰的长发':'long_hair','垂到腰间':'long_hair','长及腰部':'long_hair',
 '单侧腿环':'thigh_strap','单腿腿环':'thigh_strap','过膝长筒袜':'thighhighs','运动鞋':'sneakers','长筒靴':'knee_boots boots',
 '蓬松的狐尾':'fox_tail fluffy','双眼异色':'heterochromia','左右眼颜色不同':'heterochromia','双色瞳':'heterochromia',
 '视线看向远方':'looking_afar','凝视远方':'looking_afar','目光看向镜头':'looking_at_viewer','望着镜头':'looking_at_viewer',
 '手里举着':'holding','手里握着':'holding','手中握着':'holding','双手捧着':'holding','双手抱着':'holding','拎着':'holding','举着':'holding',
 '雨后的':'wet','雨后':'wet','路面倒映':'reflection','水面倒映':'water reflection','倒映着':'reflection','水中倒影':'water reflection',
 '霓虹灯牌':'neon_lights sign','霓虹灯':'neon_lights','霓虹':'neon_lights','光从背后照来':'backlighting','轮廓光':'backlighting',
 '背景虚化':'blurry_background','虚化背景':'blurry_background','浅景深':'depth_of_field','焦外光斑':'bokeh','散景光斑':'bokeh','低机位仰拍':'from_below','阳光透过树叶':'sunlight dappled_sunlight leaves',
 '水洼':'puddle','岸边':'shore','远山':'mountain','繁星点点':'starry_sky','入夜':'night','路灯下':'street_lamp','落地窗':'window','落日余晖':'sunset',
 'full_body_shot':'full_body','close_up':'close-up','looking_at_the_viewer':'looking_at_viewer','looking_at_the_camera':'looking_at_viewer',
 'looking_over_her_shoulder':'looking_back','looking_over_his_shoulder':'looking_back','soft_focus_background':'blurry_background','shallow_depth_of_field':'depth_of_field',
 'night_city':'cityscape night','neon_signs':'neon_lights sign','backlit':'backlighting','under_the_cherry_trees':'cherry_blossoms tree',
 'holds':'holding','carrying':'holding','smiles':'smile','gazing_at_the_viewer':'looking_at_viewer','no_people':'no_humans'
};
const hue='(?:银白|雪白|奶白|纯白|乌黑|漆黑|浅蓝|淡蓝|湖蓝|天蓝|深蓝|湛蓝|蔚蓝|冰蓝|粉红|浅粉|淡粉|樱粉|金黄|淡金|银灰|翠绿|碧绿|墨绿|酒红|深红|鲜红|深紫|浅紫|紫罗兰|橘红|浅棕|深棕|咖啡|亚麻|水蓝|蓝绿|[黑白金黄蓝粉红青绿碧灰紫棕橘橙银褐])';
const copula='(?:看起来是|是|呈现出|呈现|呈|为|变成|染成|染成了|[:：])';
const reversed=new RegExp('(头发|发色|秀发|长发|短发|瞳孔|眼睛|虹膜|瞳色|眼眸|双眸|双眼|衬衫|裙子|夹克|连衣裙|短裤|长裤|围巾|背景)(?:的?颜色)?\\s*'+copula+'\\s*('+hue+')色?的?','g');
const twoEyes=new RegExp('(?:左眼|一只眼睛?)(?:是|为|呈)?('+hue+')色?[、,， ]*(?:而|和)?(?:右眼|另一只眼睛?)(?:是|为|呈)?('+hue+')色?','g');
const mod=new RegExp('('+hue+')色?的?((?:(?:宽松|修身|紧身|高领|短袖|长袖|无袖|短款|露肩|运动|蕾丝|带有蕾丝|带褶皱)的?){1,5})(衬衣|衬衫|上衣|夹克|连衣裙|短裤|长裤|背心|毛衣|外套|裙子|百褶裙)','g');
const englishColor='black|blue|brown|grey|gray|green|red|pink|aqua|purple|white|yellow|orange|silver|golden|blonde';
export function normalizeDescription(raw){
  return raw.normalize('NFKC').toLowerCase().replace(/[ \t]+/g,' ')
    .replace(twoEyes,(_,a,b)=>'异色瞳 '+a+'色眼睛 '+b+'色眼睛')
    .replace(reversed,(_,subject,c)=>c.replace(/色$/,'')+'色'+(/瞳|眸|虹膜|眼/.test(subject)?'眼睛':subject==='发色'?'头发':subject))
    .replace(mod,(_,c,m,n)=>c+'色'+n+' '+m.replace(/的/g,' ').replace(/带有蕾丝/g,'蕾丝'))
    .replace(/(?<!\w)holding (?:an? |the )?(\w+) umbrella\b/g,'holding umbrella $1 umbrella')
    .replace(/(?:头发|发丝)(?:被风吹起|随风(?:飘动|扬起|飘扬))/g,'飘动的头发 风')
    .replace(/::\s*、/g,'::,')
    .replace(/、\s*(?=[+-]?(?:\d+\.?\d*|\.\d+)::)/g,',')
    .replace(/(不要|去掉|排除|不需要|不戴|不穿|没有|不含|不带)\s*[:：]\s*/g,'$1')
    .replace(/(?:并非|不是|不能有|不要有|不要画|不希望出现|避免出现|避免|不佩带|没戴|没有戴|没有穿|不出现)/g,'不要')
    .replace(/(?:但要|但是|而是|改成|换成|改为|只保留|只要|保留|改用|换上)/g,',')
    .replace(/\b(?:but|instead of this|rather use)\b/g,',')
    .replace(/\b(blue|red|green|yellow|pink|purple|brown|grey|gray|golden|black|aqua)[- ]eyed\b/g,'$1 eyes')
    .replace(new RegExp('\\b('+englishColor+')-haired\\b','g'),'$1 hair')
    .replace(/\b(?:waist|hip)[- ]length (?:straight )?(?=\w+ hair|hair)/g,'long ')
    .replace(/\b(long|short)[- ]sleeved\b/g,'$1 sleeves')
    .replace(new RegExp('\\b('+englishColor+') (long sleeves|short sleeves|sleeveless|oversized|pleated|collared|frilled|cropped) (shirt|skirt|dress|jacket|sweater|shorts|top)\\b','g'),(_,c,m,n)=>c+' '+(n==='top'?'shirt':n)+' '+(m==='pleated'||m==='frilled'||m==='collared'?m+' '+n:m==='cropped'?'crop top':m==='oversized'?'oversized clothes':m))
    .replace(/\b(eyes|hair) (?:are|is) (?:a )?(\w+)\b/g,(s,n,c)=>englishColor.split('|').includes(c)?c+' '+n:s)
    .replace(/\b(?:does not wear|not wearing|isn't wearing|no visible|excluding|exclude|avoid|not)\s+/g,'without ')
    .replace(/\b(without|no) (?:a |an |the )?/g,'$1 ')
    .replace(/\b(holding|holds|carrying) (?:a|an|the) /g,'$1 ')
    .replace(/\b(?:a|an|the) (?=(?:girl|boy|woman|man)\b)/g,'')
    .replace(/\b(long|short) (straight|wavy|curly) (\w+) hair\b/g,'$1 $3 hair $2 hair')
    .replace(/\b(\w+) (long|short) (straight|wavy|curly) hair\b/g,'$1 $2 hair $3 hair');
}
