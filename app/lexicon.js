import {normalizeDescription,phrases25} from './language.js';
import { topicFor, byId, groupFor, sections } from './taxonomy.js';
const normalize=s=>String(s).normalize('NFKC').toLowerCase().trim().replace(/\s+/g,'_');
const stages=sections.slice(0,3);
const phrases=String.raw`
potted_plant=盆栽|盆栽植物|一盆绿植|盆栽绿植|盆花 plant=植物|绿植 painting_(object)=挂画|墙上挂画|画作 picture_frame=画框|相框 flower_pot=花盆 candle=蜡烛|烛光 sunflower=向日葵
reflective_floor=地面反光|反光地面|反光的地板|反光地板 leaf=叶子|树叶 room=房间 light_particles=光粒|光点|光斑|光尘 oil-paper_umbrella=油纸伞|油伞 spotlight=聚光灯|舞台灯光 bokeh=散景|焦外虚化
summer=夏天|夏日|夏季|盛夏 winter=冬天|冬日|冬季|寒冬 autumn=秋天|秋日|秋季|秋意 spring_(season)=春天|春日|春季 wet=湿润|湿漉漉 rain=下雨|雨天|雨中|雨滴|大雨|细雨|raining
hand_on_own_hip=叉腰|单手叉腰|手放在腰间|手放在腰上 hand_on_own_chin=托腮|托着下巴|手托下巴 hand_on_own_cheek=手贴脸颊|手放在脸上 hand_in_pocket=手插兜|手插口袋|单手插兜 hand_on_own_head=手放在头上 hand_in_own_hair=撩发|抚摸头发
arms_up=举起双手|双手举起|举起双臂 arms_behind_head=双手抱头|双手放在脑后 leaning_forward=身体前倾|前倾|俯身 leaning_back=后仰|向后靠 leaning_to_the_side=侧倾 on_back=仰卧|仰躺 on_side=侧卧|侧躺 on_stomach=趴着|趴在
bag=包包|手包 earphones=入耳式耳机|耳塞式耳机 arm_warmers=护臂|臂套|暖臂套 armpits=腋下|腋窝 camisole=吊带衫|吊带背心 lips=嘴唇|唇部 makeup=妆容|化妆 eyeliner=眼线 lipstick=口红|唇膏

1girl=一位女性|一个女孩|一个女生|一名女孩|一名女性|一个女人|一位女孩|一位女生|一个少女|一位少女|一个女孩子|女孩|女生|女孩子|少女|女性|女人|姑娘|女孩儿|一个妹子|一名少女|girl|woman|a_girl|one_girl
1boy=一位男性|一个男生|男孩|一名男性|一位男孩|一个男孩|男子|男士|男人|少年|男生|男性|man|boy|one_boy
2girls=两位女性|两个女孩|两名少女|两位少女|两个女生|双女|两位女孩|two_girls
2boys=两位男性|两个男孩|两个男生|two_boys
3girls=三位女性|三个女孩|三位少女|three_girls
multiple_girls=多名女性|多个女孩
multiple_boys=多名男性|多个男孩 solo=单人|独自|独自一人|一个人|独处 no_humans=无人|没有人物|无人物|纯风景
mature_female=成熟女性|成熟御姐|御姐|熟女 mature_male=成熟男性
long_hair=长发|长头发|及腰长发|长长的头发|披肩长发 very_long_hair=超长发|及地长发|过腰长发|长发及腰 short_hair=短发|短头发|齐耳短发 medium_hair=中长发|中发|及肩发
straight_hair=直发|直头发 wavy_hair=波浪发|波浪卷|大波浪 curly_hair=卷发 bangs=刘海 blunt_bangs=齐刘海 ahoge=呆毛 sidelocks=鬓发
hair_between_eyes=两眼间的发丝|眼间发丝|两眼之间的头发 ponytail=马尾|单马尾|马尾辫 high_ponytail=高马尾|单高马尾|高高的马尾 low_ponytail=低马尾 side_ponytail=侧马尾 twintails=双马尾|双马尾辫|双尾辫|twin_tails|pigtails braid=辫子|编发|麻花辫 twin_braids=双麻花辫|双辫 hair_bun=发髻|丸子头 braid=麻花辫|辫子|编发
floating_hair=飘动的头发|头发飘扬|头发飘动|随风飘扬|头发扬起|发丝飞扬 gradient_hair=渐变发色|渐变头发 two-tone_hair=双色发|双色头发 multicolored_hair=多色头发|多色发
heterochromia=异色瞳|异瞳 slit_pupils=竖瞳 eyelashes=睫毛|长睫毛 closed_eyes=闭眼|闭上双眼|闭着双眼|闭着眼睛|双眼紧闭 one_eye_closed=单眼闭合|眨眼|眨着一只眼|wink half-closed_eyes=半闭眼|半睁眼
fox_ears=狐狸耳朵|狐狸耳|狐耳|兽耳狐 cat_ears=猫耳|猫咪耳朵|猫耳朵|nekomimi rabbit_ears=兔耳|兔耳朵|兔子耳朵|bunny_ears animal_ears=动物耳朵|兽耳 wolf_ears=狼耳|狼耳朵 dog_ears=狗耳朵|犬耳 pointy_ears=尖耳朵|尖耳|精灵耳 animal_ear_fluff=兽耳绒毛|耳内绒毛|耳毛
fox_tail=狐狸尾巴|狐狸尾|狐尾|狐尾巴 cat_tail=猫尾巴|猫尾 wolf_tail=狼尾巴|狼尾 dog_tail=狗尾巴|犬尾 tail=尾巴 multiple_tails=多条尾巴|多尾
fox_girl=狐娘|狐狸娘 cat_girl=猫娘 rabbit_girl=兔女郎|兔娘 horns=角|双角|犄角 wings=翅膀|双翼|羽翼 halo=光环
smile=微笑|面带微笑|微微一笑|笑容|面带笑容|笑着|露出微笑|笑脸|smiling light_smile=浅笑|淡淡的微笑|微微笑|淡笑|温柔的微笑 blush=脸红|红晕|脸颊泛红|脸颊微红|脸颊绯红|腮红 light_blush=微微脸红|微红 grin=露齿笑 closed_mouth=闭嘴|闭着嘴 open_mouth=张嘴|张开嘴|张着嘴 parted_lips=双唇微张|微张嘴唇|嘴唇微张 tears=泪水|眼泪 crying=哭泣|流泪 angry=生气|愤怒 surprised=惊讶 expressionless=面无表情|无表情|冷漠 serious=严肃 happy=开心|高兴|快乐
large_breasts=大胸|胸部丰满|丰满的胸部 medium_breasts=中等胸部|中胸 small_breasts=小胸|贫乳 breasts=胸部 curvy=丰满身材|身材丰满|丰腴 tall_female=高挑女性|高挑的女性|身材高挑|高挑 tall=高个子|高个 narrow_waist=细腰|纤细的腰|纤腰|小蛮腰|腰部纤细 long_legs=长腿|大长腿|修长的双腿 petite=娇小 pale_skin=苍白皮肤|皮肤白皙|白皙的皮肤|白皙|白皙的肌肤 dark_skin=深色皮肤|黑皮|小麦色皮肤 navel=肚脐|露脐 collarbone=锁骨 bare_shoulders=裸肩|露肩|露出肩膀 bare_arms=裸臂 bare_legs=光腿 barefoot=赤脚|光脚 midriff=腹部|露腰 tattoo=纹身 freckles=雀斑 mole=痣 scar=伤疤
school_uniform=校服|学生制服|学校制服|学生服|jk制服 serafuku=水手服|海军水手服 uniform=制服 sailor_collar=水手领 shirt=衬衫|上衣|衬衣 dress_shirt=正装衬衫 collared_shirt=有领衬衫 jacket=夹克|夹克衫|外套 coat=大衣|风衣 cardigan=开衫 hoodie=连帽衫|卫衣|连帽卫衣 sweater=毛衣|针织衫 sleeveless=无袖 sleeveless_shirt=无袖上衣|无袖衬衫 short_sleeves=短袖 long_sleeves=长袖 puffy_sleeves=泡泡袖 detached_sleeves=分离式衣袖|分离袖|袖套 tank_top=背心|工字背心 t-shirt=T恤|t恤衫|短袖t恤
skirt=半身裙|裙子|短裙 pleated_skirt=百褶裙|百褶短裙 miniskirt=迷你裙|超短裙 long_skirt=长裙 dress=连衣裙|连身裙|裙装 sundress=夏日连衣裙|吊带连衣裙 frills=荷叶边|花边 lace=蕾丝 kimono=和服|日式和服 japanese_clothes=日式服饰|日本传统服饰 yukata=浴衣 china_dress=旗袍 chinese_clothes=中式服装|中式服饰|汉服 maid=女仆|女仆装
sportswear=运动服|运动装|运动套装|运动上衣 sports_bra=运动内衣|运动胸衣|运动文胸 crop_top=短款上衣|短上衣|露脐装|露脐上衣 gym_uniform=体操服 pants=裤子|长裤 shorts=短裤|热裤 jeans=牛仔裤
socks=袜子|短袜 kneehighs=及膝袜|中筒袜 thighhighs=过膝袜|过膝长袜|大腿袜|长筒袜|过膝长筒袜|腿袜|thigh_highs pantyhose=连裤袜|丝袜|连裤丝袜|tights black_pantyhose=黑色连裤袜|黑丝|黑色丝袜 white_pantyhose=白色连裤袜|白丝|白色丝袜 sneakers=运动鞋|球鞋|跑鞋|休闲鞋 boots=靴子|长靴|靴 high_heels=高跟鞋 shoes=鞋子|鞋 thigh_strap=腿环|大腿环|单腿环|腿带|单腿腿环 garter_straps=吊袜带 belt=腰带|皮带 gloves=手套 hat=帽子|礼帽 beret=贝雷帽 straw_hat=草帽
hair_ornament=发饰|头饰 hairclip=发夹|发卡 hair_flower=发间花朵|花朵发饰|头戴鲜花 hairband=发箍|头箍 hair_ribbon=发带|头发丝带 hair_bow=蝴蝶结发饰|发间蝴蝶结 ribbon=丝带|缎带 bow=蝴蝶结 bowtie=领结 necktie=领带 choker=颈圈|项圈|颈环 necklace=项链 earrings=耳环|耳饰|耳坠 scarf=围巾 headphones=耳机|头戴式耳机|头戴耳机 headset=耳麦 glasses=眼镜|戴着眼镜 sunglasses=墨镜|太阳镜 sleep_mask=睡眠眼罩|睡眠面罩|睡觉眼罩 eye_mask=眼罩|蒙眼罩 mask=面具 surgical_mask=口罩 backpack=双肩包|背包 bag=包包|手提包
armor=盔甲|铠甲 shoulder_armor=肩甲 cape=披风 cloak=斗篷 sword=剑|长剑 katana=武士刀 weapon=武器 gun=枪|手枪 shield=盾牌 staff=法杖|魔杖 umbrella=伞|雨伞 parasol=阳伞|遮阳伞
looking_at_viewer=看向观众|看着观众|看向镜头|直视镜头|看着镜头|望向镜头|面向镜头|注视着镜头|看向我|正视镜头|looking_at_camera looking_back=回头|回眸|回首|回头看|回过头|转头 looking_to_the_side=看向一侧|看向侧面 looking_up=抬头|仰望|向上看 looking_down=低头|俯视下方|向下看 looking_afar=望向远方|眺望远方 looking_at_another=互相注视|对视 head_tilt=歪头|头微倾
standing=站立|站在|站着|站姿|站于 sitting=坐着|坐在|坐姿|端坐|坐下 walking=走路|走在|行走|散步|漫步|步行 running=跑步|奔跑|跑在 kneeling=跪姿|跪坐|跪在 lying=躺着|躺在|躺下 squatting=蹲着|蹲下|蹲在 jumping=跳跃|跳起 dancing=跳舞|起舞 singing=唱歌 reading=阅读|看书|读书 sleeping=睡觉|睡着 eating=吃东西 drinking=喝水|喝着 arms_behind_back=双手背在身后|双手背后 crossed_legs=跷二郎腿|双腿交叉|翘腿 crossed_arms=双臂交叉|双手抱胸|双臂抱胸 waving=挥手|招手|挥着手 hand_up=举手|抬手|举起手 v=比耶|剪刀手|比剪刀手 hands_in_pockets=双手插兜|双手插袋 holding_hands=牵手|手牵手 holding=举着|举起一把|撑着|拿了一把|手上拿着|拿着一把|手持|手握|手里拿着|手拿|拿着|握着|手中拿着|手捧|拿起
holding_umbrella=撑伞|打伞|撑着伞|打着伞|撑着雨伞|手持雨伞 holding_book=手拿书本|手捧书本|捧着书|抱着书|拿着书 holding_sword=持剑|握剑|手持长剑|手持剑 holding_flower=手持鲜花|捧花|拿着花 holding_phone=拿着手机|手持手机|手拿手机|手里拿着手机 holding_cup=手持杯子|端着杯子 holding_microphone=手持麦克风
outdoors=室外|户外|露天 indoors=室内|屋内|房间里|房间内 sky=天空|天际 blue_sky=蓝天|蔚蓝天空|蔚蓝的天空|蓝色天空|蓝色的天空|晴朗的蓝天 clear_sky=晴空|晴朗的天空|万里无云 cloud=云朵|白云|云层|云彩|浮云|云|clouds cloudy_sky=多云天空|多云|阴天 starry_sky=星空|满天繁星|繁星点点|星空下|繁星 night_sky=夜空|夜晚的天空|夜幕 night=夜晚|晚上|夜间|深夜|夜色|夜景|夜里|夜晚时分 day=白天|白昼|日间|晴天 dawn=黎明|清晨|拂晓|晨曦 sunset=夕阳|日落|落日|晚霞|夕阳西下|夕阳下|夕阳余晖|黄昏的夕阳 sunrise=日出|朝阳 dusk=黄昏|傍晚|暮色 moon=月亮|明月|月球 full_moon=满月|圆月|一轮圆月 crescent_moon=弯月|新月 moonlight=月光|月色 sun=太阳 sunlight=阳光|日光|阳光明媚|阳光洒下|温暖的阳光|阳光照射 backlighting=逆光|背光|逆光照明|backlit light_rays=光束|光线|光线穿过|耶稣光 lens_flare=镜头光晕|镜头眩光 shadow=阴影|影子 reflection=倒影|反射|水面倒影 dappled_sunlight=斑驳的阳光|树影斑驳
ocean=大海|海洋|海面|海边|海水|海岸|sea beach=沙滩|海滩|沙滩上|海滨|沙滩边 water=水面|水流|水|流水 waves=海浪|波浪|浪花 horizon=地平线|海平线 sand=沙子|细沙 lake=湖泊|湖面|湖边|湖畔|湖水 river=河流|小河|河水|河边 waterfall=瀑布 pond=池塘 mountain=山脉|高山|群山|远山|山峰|山峦|山|mountains forest=森林|树林|林间|树林里 tree=树木|大树|树|trees grass=草地|青草|草坪|草丛 meadow=草甸|草原 flower=花朵|鲜花|花|flowers flower_field=花海|花田 cherry_blossoms=樱花|樱花树|樱花林|樱花盛开|樱花树下|cherry_blossom petals=花瓣|满天花瓣 falling_petals=花瓣飘落|花瓣飞舞|飘落的花瓣|飘散的花瓣|飘落花瓣|落英缤纷 autumn_leaves=秋叶|红叶|枫叶 wind=风|微风|大风|吹风 rain=下雨|雨天|雨中|雨滴|大雨|细雨|raining snow=雪地|积雪|雪景 snowing=下雪|飘雪|雪花飘落|大雪纷飞 fog=薄雾|雾气|雾|迷雾
city=城市|都市 cityscape=城市景观|城市天际线|都市风景|城市夜景 city_lights=城市灯光|万家灯火|城市灯火|霓虹灯光 street=街道|街头|大街|街上|街边 road=道路|公路|马路|小路 sidewalk=人行道 neon_lights=霓虹灯|霓虹灯光|霓虹闪烁|霓虹招牌 lamp=台灯|灯具 lights=灯光|灯火 light=微光|灯光照射 warm_colors=暖色调 bird=飞鸟|小鸟|鸟儿|飞翔的鸟|海鸟|birds lamppost=路灯|街灯 lantern=灯笼 bridge=桥梁|大桥|桥 building=建筑物|建筑|高楼|楼房|建筑群 skyscraper=摩天大楼|高楼大厦 rooftop=屋顶|天台|楼顶 house=房子|房屋 castle=城堡 shrine=神社|神社前 garden=花园|庭院 park=公园|公园里 school=学校|校园 classroom=教室|教室里 library=图书馆 cafe=咖啡馆|咖啡店|咖啡厅 bedroom=卧室|卧房|寝室 office=办公室 train_interior=车厢|列车内
book=书本|书籍|书 bookshelf=书架 desk=书桌|课桌 table=桌子|餐桌 chair=椅子|座椅 bench=长椅|长凳 bed=床|床上 couch=沙发 coffee_cup=咖啡杯|一杯咖啡|一杯热咖啡 wooden_floor=木制地板|木地板|木质地板 on_grass=在草地上 window=落地窗|落地玻璃窗|窗户|窗前|窗边|窗台|窗外 curtains=窗帘|帘子 cup=杯子|茶杯|水杯 coffee=咖啡 cellphone=手机 smartphone=智能手机 microphone=麦克风|话筒
white_background=白色背景|纯白背景|白底 black_background=黑色背景|纯黑背景|黑底 simple_background=简单背景|纯色背景|简洁背景|纯色底 gradient_background=渐变背景|渐变色背景 blurry_background=背景虚化|虚化背景|模糊背景|背景模糊 depth_of_field=景深|浅景深 scenery=风景|景色|风光 landscape=风光画 monochrome=单色|单色调 greyscale=灰度|黑白|灰阶
full_body=全身|全身像|全身照|全身构图 upper_body=上半身|半身|半身像|半身照 portrait=肖像|头像|面部特写 close-up=特写|近景 from_above=俯拍|俯视视角|俯视 from_below=仰拍|仰视|低角度 from_side=侧面|侧视|侧身 from_behind=背面|背影|从背后 profile=侧脸
`;
const colors={
  '白|雪白|纯白|奶白|银白|银':['white','white','grey'],
  '黑|漆黑|乌黑|纯黑|墨黑':['black','black','black'],
  '金|淡金|黄|浅金|金黄':['yellow','blonde','yellow'],
  '浅蓝|淡蓝|天蓝|冰蓝|湖蓝':['blue','light_blue','blue'],
  '深蓝|藏蓝':['blue','dark_blue','blue'],
  '蓝|蔚蓝|湛蓝|蓝宝石|宝蓝':['blue','blue','blue'],
  '绿|翠绿|碧绿|碧|墨绿':['green','green','green'],
  '青|水蓝|蓝绿|青绿|青蓝|葱绿':['aqua','aqua','aqua'],
  '灰|银灰':['grey','grey','grey'],
  '红|酒红|深红|赤|绯红|鲜红':['red','red','red'],
  '粉|粉红|淡粉|樱粉|浅粉':['pink','pink','pink'],
  '紫|浅紫|深紫|淡紫|紫罗兰':['purple','purple','purple'],
  '橘|橘红|橙|橙黄':['orange','orange','orange'],
  '棕|棕褐|深棕|褐|茶|咖啡':['brown','brown','brown'],
  '浅棕|浅褐|亚麻':['brown','light_brown','brown']
};
const extras={
 ...phrases25,
 '黑长直':'black_hair long_hair straight_hair','白长直':'white_hair long_hair straight_hair','银长直':'grey_hair long_hair straight_hair','金发碧眼':'blonde_hair blue_eyes','金发蓝眼':'blonde_hair blue_eyes',
 '长直发':'long_hair straight_hair','长卷发':'long_hair curly_hair','双马尾长发':'twintails long_hair',
 '城市夜景':'cityscape city night', '夜晚的城市':'night city','雨后的街道':'wet street','灯光和阴影':'lights shadow','光影':'light shadow','阳光洒进房间':'sunlight indoors','夕阳下的海边':'sunset ocean outdoors','樱花树下':'cherry_blossoms tree','樱花树':'cherry_blossoms tree','樱花林':'cherry_blossoms tree','沙滩上':'beach sand','手捧着一本书':'holding_book holding book','手捧一本书':'holding_book holding book','手里拿着手机':'holding_phone holding cellphone','夜空中的星星':'night_sky starry_sky','身材高挑的御姐':'mature_female tall_female 1girl','御姐身材':'mature_female 1girl','白色运动背心':'white_tank_top tank_top sportswear','白色短款运动背心':'white_tank_top tank_top sportswear crop_top','白色吊带背心':'white_camisole camisole','白色吊带':'white_camisole camisole','吊带背心':'camisole','风吹起头发':'wind floating_hair','随风飘动':'floating_hair wind','白色蓬松大尾巴':'white_tail tail large_tail fluffy','温暖的灯光':'lights','温暖灯光':'lights','热咖啡':'coffee','喝咖啡':'drinking coffee','拿着一杯咖啡':'holding_cup cup coffee','阳光透过窗户':'sunlight window light_rays','窗外的阳光':'window sunlight','树木茂盛':'tree','蓝白水手服':'blue_serafuku white_serafuku serafuku','背靠着树':'tree leaning_back','单人女性':'1girl solo','一个女孩子':'1girl','有一位女孩':'1girl','蓝色的双眸':'blue_eyes','长长的白发':'long_hair white_hair','白色长直头发':'white_hair long_hair straight_hair','白色过膝袜':'white_thighhighs thighhighs','手拿着手机':'holding_phone holding cellphone','微风吹动长发':'wind long_hair floating_hair','手持麦克风':'holding_microphone holding microphone','撑着一把伞':'holding holding_umbrella umbrella','撑着一把雨伞':'holding holding_umbrella umbrella','手里拿着一本书':'holding holding_book book','捧着一本书':'holding holding_book book','手持一把剑':'holding holding_sword sword',
 '坐在长椅上':'sitting bench','坐在椅子上':'sitting on_chair chair','走在街上':'walking street','回眸一笑':'looking_back smile','回头微笑':'looking_back smile','回眸微笑':'looking_back smile',
 '樱花飘落':'cherry_blossoms petals falling_petals','樱花飞舞':'cherry_blossoms petals falling_petals','樱花花瓣飘落':'cherry_blossoms petals falling_petals','长发飘动':'long_hair floating_hair','雨夜':'rain night','雪夜':'snow night','海边的沙滩':'ocean beach','海边沙滩':'ocean beach',
 '白色运动短裤':'white_shorts shorts sportswear','黑色运动短裤':'black_shorts shorts sportswear','运动短裤':'shorts sportswear','白色短款运动上衣':'white_shirt crop_top sportswear','运动短上衣':'crop_top sportswear','短款运动上衣':'crop_top sportswear','运动短款上衣':'crop_top sportswear',
 '纯白色背景':'simple_background white_background','纯黑色背景':'simple_background black_background','蓝天白云':'blue_sky sky cloud','蓝天和白云':'blue_sky sky cloud','夜空中繁星点点':'night_sky starry_sky night',
 'golden_eyes':'yellow_eyes','silver_hair':'grey_hair','blond_hair':'blonde_hair','gray_hair':'grey_hair','gray_eyes':'grey_eyes','black_stockings':'black_thighhighs','blue_sky_with_clouds':'blue_sky sky cloud',
 'sits':'sitting','stands':'standing','standing_on_a_beach':'standing beach','sea_shore':'beach','schoolgirl':'1girl school_uniform','high_ponytail':'high_ponytail','wearing_headphones':'headphones','head_phones':'headphones',
 '刘海':'bangs','初音':'hatsune_miku','初音ミク':'hatsune_miku','miku':'hatsune_miku','原神':'genshin_impact','明日方舟':'arknights','崩坏星穹铁道':'honkai:_star_rail','碧蓝档案':'blue_archive','东方project':'touhou'
};
const related={
 fox_ears:'animal_ears',cat_ears:'animal_ears',dog_ears:'animal_ears',rabbit_ears:'animal_ears',wolf_ears:'animal_ears',fox_tail:'tail',cat_tail:'tail',wolf_tail:'tail',
 high_ponytail:'ponytail',side_ponytail:'ponytail',low_ponytail:'ponytail',very_long_hair:'long_hair',very_short_hair:'short_hair',blunt_bangs:'bangs',
 pleated_skirt:'skirt',miniskirt:'skirt',sundress:'dress',long_skirt:'skirt',sleeveless_shirt:'sleeveless shirt',hair_bow:'hair_ornament bow',hair_flower:'hair_ornament flower',hairclip:'hair_ornament',
 holding_umbrella:'holding umbrella',holding_book:'holding book',holding_sword:'holding sword',holding_flower:'holding flower',holding_phone:'holding cellphone',holding_cup:'holding cup',
 blue_sky:'sky',starry_sky:'sky night',night_sky:'sky night',cloudy_sky:'sky cloud',full_moon:'moon',falling_petals:'petals',snowing:'snow',sneakers:'shoes',
 '2girls':'multiple_girls','3girls':'multiple_girls','2boys':'multiple_boys',fox_girl:'fox_ears animal_ears',cat_girl:'cat_ears animal_ears'
};
const seriesCN={genshin_impact:'原神',arknights:'明日方舟','honkai:_star_rail':'崩坏：星穹铁道',blue_archive:'碧蓝档案',touhou:'东方 Project',vocaloid:'VOCALOID'};
const omit=/^(?:blue|white|red|green|black|pink|yellow|purple|orange|grey|brown|aqua|light_blue|dark_blue|blonde|light_brown)_(.*)$/;
function parseWeight(raw){
  const w=raw.trim().match(/^([+-]?(?:\d+\.?\d*|\.\d+))::\s*(.+?)\s*::$/);
  return {name:normalize(w?w[2]:raw),weight:w&&Number.isFinite(+w[1])?+w[1]:1};
}
function printTag(t,spaces=true){
  const n=spaces&&!/^(?:0_0|\(o\)_\(o\)|\+_\+|\+_-|\._\.|<_<|<\|>_<\|>|=_=|>_<|3_3|6_9|>_o|\^_\^|o_o|u_u|x_x|\|_\||\|\|_\|\|)$/.test(t.name)?t.name.replace(/_/g,' '):t.name;
  return t.weight==null||t.weight===1?n:t.weight+'::'+n+'::';
}
function splitTags(raw){
  return raw.normalize('NFKC').split(/[,，、;\n；]+/g).filter(v=>v.trim()).map(parseWeight);
}
function create(labels,characters=[]){
  const db=new Map(),keys=new Map(),charWords=new Map(),aliases=new Map();
  const set=(word,str,overwrite=false)=>{
    const key=normalize(word);
    if(!key||(!overwrite&&keys.has(key)))return;
    const tags=str.split(' ').filter(n=>db.has(n));
    if(tags.length)keys.set(key,tags);
  };
  for(const [name,type,cn,group,kind,count] of labels){
    if(type===9)continue;
    const topic=topicFor(name,group,kind,type);
    db.set(name,{name,type,cn,group,kind,count,topic,step:byId.get(topic).step});
  }
  if(labels.length&&!db.has('bangs'))db.set('bangs',{name:'bangs',type:0,cn:'刘海',topic:'hair',step:0,kind:'刘海',group:'头发'});
  for(const [name,series,cn,count] of characters){
    if(!db.has(name)||!db.get(name).series)db.set(name,{name,type:4,series,cn,count,topic:'identity',step:0});
    if(series&&!db.has(series))db.set(series,{name:series,type:3,cn:seriesCN[series]||'',topic:'identity',step:0});
    // Avoid treating short common nouns as names in sentences.
    if(cn&&/^[\u3400-\u9fff·]{3,18}$/.test(cn)&&count>=300&&!charWords.has(cn))charWords.set(cn,name);
  }
  for(const [name,t] of db){
    if(t.type===0&&t.cn&&/^[\u3400-\u9fff]{2,14}$/.test(t.cn)&&!/^(群像|裸手袋|椅子尻|海水浴|角色|服装|简单|背景|学校制服|普通|姿势|角度|动作|其他|衣服|画风|不明|房间|以上|白色|红色|黑色|蓝色|绿色|黄色|透明|单人|站立|套装)$/.test(t.cn))set(t.cn,name);
    if(t.type!==4||/[_()]/.test(name))set(name,name);
  }
  for(const [cn,name] of charWords)set(cn,name);
  for(const [name,t] of db)if(t.type===4&&['甘雨','胡桃','刻晴','申鹤','魈','钟离','优菈','绫华','绫人','琴','可莉','夜兰','银狼','花火','流萤','三月七','雷姆','蕾姆','绫波丽','明日香','德克萨斯','能天使','陈','芙宁娜','神里绫华','星野','砂狼白子'].includes(t.cn)&&t.count>600)set(t.cn,name);
  const manualCN={oversized_clothes:'宽松服饰',tight_clothes:'紧身服饰',neon_lights:'霓虹灯',heterochromia:'异色瞳',holding:'手持',upper_body:'上半身',grey_eyes:'灰色眼睛',grey_hair:'灰发',eye_mask:'眼罩',sleep_mask:'睡眠眼罩',hair_between_eyes:'两眼间发丝',medium_hair:'中长发',cowboy_shot:'大腿以上构图',aqua_eyes:'水蓝色眼睛',aqua_hair:'水蓝色头发',female_focus:'女性为画面主体',artist_name:'画师署名',grey_shirt:'灰色衬衫',black_jacket:'黑色夹克',wing_collar:'翼领',x_hair_ornament:'X 形发饰',jingle_bell:'铃铛',high_collar:'高领',tassel:'流苏',bell:'铃铛',print_kimono:'印花和服',cherry_blossom_print:'樱花印花',hair_bell:'发间铃铛',floating_hair:'飘动的发丝',contrail:'飞机尾迹',east_asian_architecture:'东亚建筑',light_rays:'可见光束',pauldrons:'护肩',mountainous_horizon:'山脉地平线',orange_sky:'橙色天空',pink_theme:'粉色主调',blue_necktie:'蓝色领带',aqua_necktie:'水蓝色领带',frilled_shirt:'荷叶边衬衫',...seriesCN,bangs:'刘海',head_tilt:'歪头',virtual_youtuber:'虚拟主播',eyelashes:'睫毛',headset:'耳麦',shirt:'衬衫',food:'食物',teeth:'牙齿',cloudy_sky:'多云的天空',twilight:'暮光',hair_intakes:'蓬起的前发',very_long_hair:'超长发',light_particles:'光粒',light_smile:'浅笑',upper_teeth_only:'仅露上齿',ear_piercing:'耳洞饰物',hairpin:'发簪',nude:'裸体',headphones_around_neck:'耳机挂在颈上',':d':'张嘴笑',jewelry:'首饰',medium_breasts:'中等胸部',sitting:'坐姿',black_footwear:'黑色鞋履',white_footwear:'白色鞋履',hair_bow:'发间蝴蝶结',long_eyelashes:'长睫毛',v:'剪刀手',choker:'颈圈',frills:'荷叶边',male_focus:'男性为主角',small_breasts:'小胸',background:'背景',diamond:'钻石',collared_shirt:'有领衬衫',white_shirt:'白衬衫',standing:'站立',bare_shoulders:'露肩',copyright_name:'作品名',hair_ornament:'发饰',japanese_clothes:'日式服饰',floral_print:'花卉印花',kanzashi:'日式发簪',headphones:'耳机',night:'夜晚'};
  for(const part of phrases.trim().split(/\s+/)){
    const [name,words]=part.split('=');
    if(!db.has(name))continue;
    const list=words.split('|');
    manualCN[name]??=list[0];
    for(const word of list)set(word,name,true);
  }
  for(const [n,v] of Object.entries(manualCN))if(db.has(n))db.get(n).cn=v;
  for(const [key,names] of Object.entries(extras))set(key,names,true);
  for(const [key,[base,hair,eye]] of Object.entries(colors)){
    for(const c of key.split('|')){
      for(const mid of ['','色','色的']){
        const p=c+mid;
        for(const suffix of ['发','头发','秀发','发色','发丝'])set(p+suffix,hair+'_hair',true);
        for(const suffix of ['双眸','瞳','瞳孔','眼','瞳色','眼睛','双眼','眸','眼眸','眸子'])set(p+suffix,eye+'_eyes',true);
        for(const [suffix,n] of Object.entries({'长发':'long_hair','短发':'short_hair','长头发':'long_hair','中长发':'medium_hair','短头发':'short_hair','长直发':'long_hair straight_hair','长卷发':'long_hair curly_hair','长马尾':'long_hair ponytail','高马尾':'high_ponytail','双马尾':'twintails','单高马尾':'high_ponytail','单马尾':'ponytail','马尾':'ponytail','及腰长发':'long_hair','长长的头发':'long_hair','长发及腰':'very_long_hair'}))set(p+suffix,hair+'_hair '+n,true);
        for(const [suffix,n] of Object.entries({'发饰':'hair_ornament','发箍':'hairband','发绳':'hair_tie','发夹':'hairclip','发卡':'hairclip','发带':'hair_ribbon','发簪':'hairpin','眼镜':'glasses','眼罩':'eye_mask','眼影':'eyeshadow','眼线':'eyeliner'})){
          const option=suffix==='眼镜'?base+'-framed_eyewear':base+'_'+n;
          set(p+suffix,option+' '+n,true);
        }
        for(const s of ['背景','底色'])set(p+s,base+'_background',true);
      }
    }
    for(const [n,label] of [[hair+'_hair',key.split('|')[0]+'发'],[eye+'_eyes',key.split('|')[0]+'眼睛']]){
      const t=db.get(n);if(t)t.cn=label;
    }
  }
  for(const [n,t] of db){
    const match=n.match(omit);
    if(t.type!==0||!match)continue;
    const base=db.get(match[1]);
    if(base?.cn&&!t.cn&&!n.startsWith('light_')&&!n.startsWith('dark_')&&!n.startsWith('blonde_'))t.cn=({black:'黑色',white:'白色',red:'红色',yellow:'黄色',purple:'紫色',orange:'橙色',pink:'粉色',blue:'蓝色',green:'绿色',brown:'棕色',grey:'灰色',aqua:'水色'})[n.split('_')[0]]+base.cn;
  }
  for(const [n,t] of db)if(!t.cn&&t.type===0&&t.group==='头发'&&t.kind==='发色')t.cn='发色';
  for(const [n,cn] of Object.entries({blonde_hair:'金发',aqua_hair:'水蓝色头发',aqua_eyes:'水蓝色眼睛',yellow_eyes:'黄色眼睛',red_eyes:'红色眼睛',green_eyes:'绿色眼睛',blue_eyes:'蓝色眼睛',brown_eyes:'棕色眼睛',pink_eyes:'粉色眼睛',light_blue_hair:'浅蓝发',dark_blue_hair:'深蓝发'}))if(db.has(n))db.get(n).cn=cn;
  if(db.has('grey_hair'))db.get('grey_hair').cn='灰发';if(db.has('grey_eyes'))db.get('grey_eyes').cn='灰色眼睛';
  for(const n of ['black','brown','blonde','white','grey','gray','silver','red','blue','purple','green','aqua','orange','pink','golden']){
    const c=({gray:'grey',golden:'blonde',silver:'grey'})[n]||n;
    for(const length of ['long','short','very_long','medium','straight','wavy','curly']){
      set(length+'_'+n+'_hair',length+'_hair '+c+'_hair',true);
      set(n+'_'+length+'_hair',c+'_hair '+length+'_hair',true);
    }
  }
  for(const [key,tags] of keys){
    if(tags.length===1&&!aliases.has(tags[0]))aliases.set(tags[0],[]);
    if(tags.length===1&&key!==tags[0])aliases.get(tags[0]).push(key);
  }
  function describe(n,values={}){
    const item=db.get(n)||{name:n,type:0,cn:''};
    const row={...item,...values};
    // History and model phases may carry a stale or generic step.
    row.topic=item.topic&&item.type===row.type?item.topic:topicFor(n,row.group,row.kind,row.type);
    row.step=byId.get(row.topic).step;
    return row;
  }
  function matches(word,category=null,max=12){
    const k=normalize(word);if(!k)return [];
    const pool=[];
    for(const [name,t] of db){
      if(category!=null&&t.type!==category)continue;
      let rank=99;
      if(name===k||t.cn===k||keys.get(k)?.includes(name))rank=0;
      else if(name.startsWith(k)||t.cn?.startsWith(k))rank=1;
      else if(name.includes(k)||t.cn?.includes(k))rank=2;
      else if(t.type===0&&aliases.get(name)?.some(a=>a.includes(k)))rank=3;
      if(rank!==99)pool.push({rank,t});
    }
    return pool.sort((a,b)=>a.rank-b.rank||(b.t.count||0)-(a.t.count||0)).slice(0,max).map(p=>p.t);
  }
  const colorMap=new Map();
  for(const [words,[base]] of Object.entries(colors))for(const k of words.split('|'))colorMap.set(k,base);
  const colorRE=new RegExp('^('+[...colorMap.keys()].sort((a,b)=>b.length-a.length).join('|')+')(?:色的?|的)?');
  const ignored=new Set(['在一','这个','一个','一种','一件','一身','一双','以及','画面','图中','没有','一个人儿','色调','一条','一个人的','人物','角色','正在','非常','周围','旁边','背景中','背景是','背景为','还有','身穿','穿着','戴着','一位','一个美丽的','长着','配有','立于','有着','带着','头戴','穿上','身着','身披','背后','the','a','an','with','and','wearing','in','of','is','on','at','to','her','his','has','by','from','on_the']);
  const blockers=['不要出现','不希望有','不想有','没有佩戴','不佩戴','没有穿着','不穿着','不需要有','不需要','不想要','不穿','不要','没有','去除','去掉','不戴','不带','不含','排除','无需','无','without','no '];
  function longest(s,start){
    const english=/[a-z0-9]/i.test(s[start]);
    if(english&&start>0&&/[a-z0-9_]/i.test(s[start-1]))return;
    const limit=Math.min(s.length,start+(english?76:23));
    for(let end=limit;end>start;end--){
      if(/[\s，,。！；]/.test(s[end-1]))continue;
      if(english&&/[a-z0-9_]/i.test(s[end]||''))continue;
      const seq=s.slice(start,end),k=seq.replace(/\s+/g,'_');
      if(ignored.has(k)||(!english&&seq.length===1&&!/^[水云风花树伞剑书痣角山枪]$/.test(seq)))continue;
      const result=keys.get(k);
      if(result&&(!english||k.length>1))return {end,result};
    }
  }
  function parse(input){
    const source=normalizeDescription(input);
    const out=new Map(),skipped=[],excluded=[],denied=new Set(),evidence=[];
    const add=(n,weight=1)=>{
      if(!db.has(n)||denied.has(n))return;
      if(!out.has(n))out.set(n,describe(n,{weight}));
      else if(weight!==1)out.get(n).weight=weight;
    };
    const emit=(ns,weight=1,expand=true)=>{
      for(const n of ns){
        add(n,weight);
        if(!expand)continue;
        const also=related[n];if(also)for(const tag of also.split(' '))add(tag);
        const base=n.match(omit)?.[1];
        if(base&&db.get(n)?.step===1&&!/^(background|hair|eyes|sky|theme|sleeves|legwear|footwear)$/.test(base))add(base);
      }
    };
    for(const segment of source.split(/[,;。!?\n，；！？，]+|(?<!\d)\.(?=\s|$)/)){
      // A list separator continues negation. A new clause starts afresh.
      const s=segment.trim(); if(!s)continue;
      const q=parseWeight(s);
      if(db.has(q.name)&&!ignored.has(q.name)){emit([q.name],q.weight,false);evidence.push([s,[q.name]]);continue}
      if(q.weight!==1&&keys.has(q.name)){emit(keys.get(q.name),q.weight,false);evidence.push([s,keys.get(q.name)]);continue}
      let gap='',negative=false,held=false;
      function flush(){
        const clean=gap.replace(/(一个|一位|一名|一只|一条|一片|一对|一套|一头|一身|一件|一双|一把|一杯|一朵|一袭|图中|画面中?|背景[是为中有]?|人物|角色|以及|有着|长着|身材|身后|周围|身穿|身着|穿着|搭配|面带|正在|戴着|扎着|头戴|配有|穿上|手里|站在|手上|带着|坐在|身披|露出|旁边|头上|飘着|远处|非常|一缕|穿了|身上|长长的|[她他它在于的着上里中和与有是为把穿戴了色色及下边])|[^\p{L}\p{N}_\- ]/gu,' ').trim();
        for(const p of clean.split(/\s+/))if(p.length>1&&!ignored.has(p))skipped.push(p);
        gap='';
      }
      for(let i=0;i<s.length;){
        const rest=s.slice(i);
        const conjunction=rest.match(/^(?:、|以及|和|及|与|或|\b(?:and|or)\b(?: (?:a|an|the)\b)?)/);
        if(conjunction&&!longest(s,i)){flush();i+=conjunction[0].length;continue}
        if(/^\s/.test(rest)){gap+=' ';i++;continue}
        const neg=blockers.find(x=>rest.startsWith(x));
        if(neg&&!/^(无人|无袖|无表情|无人物|无肩带|没有人物|没有人(?:$|[，,。 ])|不含人物|no[ _](?:people|humans))/.test(rest)){flush();negative=true;held=false;i+=neg.length;continue}
        let result=longest(s,i);
        const color=rest.match(colorRE);
        if(color&&(!result||result.end<=i+color[0].length)){
          let pos=i+color[0].length;
          let found=longest(s,pos),modifiers=[];
          const mods=/^(?:短袖|长袖|无袖|短款|宽松|修身|紧身|露肩|高领|带有蕾丝的|短款的|运动|过膝)/;
          if(!found||['short_sleeves','long_sleeves','sleeveless','sportswear'].includes(found.result[0])){
            const mod=s.slice(pos).match(mods)?.[0];
            if(mod&&longest(s,pos+mod.length)){
              pos+=mod.length;found=longest(s,pos);modifiers=keys.get(mod)||({'短款':['crop_top'],'运动':['sportswear'],'紧身':['tight_clothes'],'宽松':['oversized_clothes']})[mod]||[];
            }
          }
          if(found){
            const c=colorMap.get(color[1]),n=found.result[0];
            let parent=({pleated_skirt:'skirt',miniskirt:'skirt',long_skirt:'skirt',sundress:'dress',sneakers:'footwear',shoes:'footwear',high_heels:'footwear',boots:'footwear',fox_tail:'tail',cat_tail:'tail',sleeveless_shirt:'shirt',crop_top:'shirt',dress_shirt:'shirt',collared_shirt:'shirt',long_hair:'hair',short_hair:'hair'})[n]||n;
            const prefix=[c+'_'+n,c+'_'+parent].find(n=>db.has(n));
            if(prefix)result={end:found.end,result:[prefix,...modifiers,...found.result]};
          }
        }
        if(!result){
          const token=rest.match(/^[a-z0-9_'-]+/)?.[0]||s[i];gap+=token;i+=token.length;continue;
        }
        flush();const names=result.result;
        if(negative){
          excluded.push(s.slice(i,result.end));
          const qualified=names.filter(n=>omit.test(n));
          const excludedNames=qualified.length?qualified:names;
          for(const n of excludedNames){
            denied.add(n);out.delete(n);
            for(const k of out.keys())if(k.match(omit)?.[1]===n)out.delete(k);
          }
          negative=/^\s*(?:、|和|或|及|与|以及|and\b|or\b)/.test(s.slice(result.end));
        }
        else{
          evidence.push([s.slice(i,result.end),names]);
          if(held){
            if(names.some(n=>n==='cellphone'||n==='smartphone'))emit(['holding_phone']);
            if(names.includes('coffee_cup'))emit(['holding_cup','cup','coffee']);
            const noun=names.find(n=>db.has('holding_'+n));
            if(noun)emit(['holding_'+noun]);
          }
          emit(names);
          held=names[0]==='holding';
        }
        i=result.end;
      }
      flush();
    }
    for(const n of out.keys())if(denied.has(n.match(omit)?.[1]))out.delete(n);
    const explicitEyes=input.match(/左眼(?:是|为|呈)?([^、,， 。]{1,4})[、,， ]*(?:而|和)?右眼(?:是|为|呈)?([^、,， 。]{1,4})/);
    if(explicitEyes&&out.has('heterochromia')){
      const left=keys.get(explicitEyes[1]+'眼睛')?.[0],right=keys.get(explicitEyes[2]+'眼睛')?.[0];
      if(left!==right&&out.has(left)&&out.has(right)){out.get(left).side='left';out.get(right).side='right'}
    }
    if(/雨后/.test(input)&&out.has('wet'))out.get('wet').afterRain=true;
    return {tags:[...out.values()],skipped:[...new Set(skipped)],excluded,denied:[...denied],evidence:evidence.map(([s,ns])=>[s,ns.filter(n=>out.has(n))]).filter(([,ns])=>ns.length)};
  }
  function resolve(word){return (keys.get(normalize(word))||[]).filter(n=>db.has(n))}
  function parents(name){return (related[name]||'').split(' ').filter(n=>db.has(n))}
  return {db,describe,matches,parse,resolve,parents};
}
const api={normalize,stages,groupFor,parseWeight,printTag,splitTags,create};
export default api;
