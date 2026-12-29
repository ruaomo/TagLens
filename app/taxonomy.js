// The model runs three passes. A fourth tray keeps unrelated metadata and
// unclassified tags out of the three visual groups.
export const sections = [
  '角色与身体特征','衣物与动作','背景与画面细节','其他与自定义'
];
export const topics = [
  ['identity',0,'角色与作品'],['people',0,'人数与身份'],['hair',0,'发色与发型'],
  ['eyes',0,'眼睛与五官'],['face',0,'表情与妆容'],['body',0,'体型与身体特征'],['traits',0,'兽耳、尾巴与其他特征'],
  ['clothes',1,'衣服与鞋袜'],['trim',1,'材质、图案与穿着状态'],['accessory',1,'发饰与配件'],
  ['pose',1,'姿势与动作'],['gaze',1,'朝向与视线'],['prop',1,'手持物与装备'],
  ['place',2,'地点与建筑'],['nature',2,'自然景物'],['objects',2,'陈设与环境物件'],
  ['time',2,'时间与天气'],['light',2,'光影与特效'],['camera',2,'景别、视角与构图'],
  ['style',3,'画风与媒介'],['artist',3,'画师 Tag'],['meta',3,'文字与标注'],['other',3,'待归类与自定义']
].map(([id,step,label])=>({id,step,label}));
export const byId=new Map(topics.map(t=>[t.id,t]));

const fixed=new Map();
function exact(id, words){for(const word of words.split(/\s+/))if(word)fixed.set(word,id)}
exact('identity','original virtual_youtuber cosplay crossover parody personification dual_persona multiple_persona');
exact('people','solo duo group multiple_girls multiple_boys male_focus female_focus solo_focus no_humans mixed-sex_focus otoko_no_ko chibi siblings twins family knight maid witch princess pirate angel demon elf fairy vampire nun superhero teacher student adult mature_female young_woman tall_female short_female faceless faceless_male faceless_female');
exact('hair','hair_between_eyes hair_over_one_eye hair_over_eyes hair_over_breasts hair_over_shoulder hair_behind_ear hair_slicked_back hair_pulled_back hair_intakes hair_down hair_spread_out hair_up sideburns long_sideburns undercut ahoge sidelocks bangs hime_cut twintails hair_bun double_bun short_twintails hair_flaps sidelock braid single_braid french_braid ponytail high_ponytail low_ponytail');
exact('eyes','eyelashes long_eyelashes eyebrows thick_eyebrows heterochromia eye_reflection nose dot_nose no_nose lips tongue teeth fang fangs sharp_teeth upper_teeth_only lower_teeth_only forehead long_eyelashes eye_bags one_eye_covered facial_hair beard mustache stubble goatee');
exact('face','open_mouth closed_mouth parted_lips smile light_smile grin frown blush embarrassed crying tears serious surprised makeup eyeliner eyeshadow lipstick mascara eyeshadow freckles pouting tongue_out wink one_eye_closed closed_eyes half-closed_eyes expressionless sweat sweatdrop flying_sweatdrops wavy_mouth clenched_teeth');
exact('body','bare_shoulders bare_arms bare_back single_bare_shoulder midriff navel collarbone armpits bare_legs back neck waist bare_feet barefoot nail_polish nail_art hairy crotch headless scar muscular tall petite wide_hips slim thighs kneepits bandaged_arm covered_navel');
exact('traits','animal_ear_fluff animal_ears animal_hands animal_nose paws paw_pads multiple_tails wings horns tail pointy_ears fins scales whisker_markings');
exact('clothes','breastplate armor armour pauldrons vambraces plate_carrier breast_curtain bodysuit sleepwear streetwear loungewear casual formal uniform habit cassock collared_shirt hoodie socks legwear thighhighs thigh_highs kneehighs pantyhose swimsuit sportswear kimono hakama yukata bikini leotard sneakers clothing');
exact('trim','frills frilled_sleeves high_collar wing_collar sailor_collar collar fur_trim trim buttons sash sleeveless long_sleeves short_sleeves detached_sleeves wide_sleeves bare_midriff_cutout off_shoulder off-shoulder see-through plaid gingham denim lace lace_trim polka_dot stripes striped_clothes torn_clothes clothes_around_waist jacket_on_shoulders coat_on_shoulders dress_lift open_jacket open_shirt open_clothes unbuttoned partially_unbuttoned');
exact('accessory','hair_ornament hair_flower hair_bow hair_bell hairclip hairpin hairband hair_ribbon hair_tie multiple_hairpins hair_stick hair_bun_cover hairpods hat_flower dress_flower head_wreath eyepatch headphones_around_neck headphones headset earphones eyewear_on_head goggles_on_head glasses sunglasses goggles glasses_on_head headpiece mask sleep_mask eye_mask mask_on_head blindfold necktie neck_bell choker collar_necklace earrings earring jewelry bracelet necklace piercing ear_piercing thigh_strap thigh_holster bow ribbon gem gemstone pearl_(gemstone) bell jingle_bell tassel keychain diadem halo brooch garter_straps wristband armband');
exact('pose','crossed_arms folded_arms crossed_legs arms_crossed outstretched_arms open_arms spread_arms spread_legs legs_crossed knees_up leg_up arms_up head_tilt head_turn knee_up one_knee on_one_knee hand_behind_head hand_in_hair hands_clasped interlocked_fingers clenched_hands v_arms v double_v peace_sign outstretched_hand reaching_out feet_up standing sitting lying kneeling crouching squatting jumping running walking dancing floating sleeping eating drinking hug kiss back-to-back on_back on_stomach on_side on_grass on_floor on_bed on_chair sitting_on_chair feet_on_chair tiptoes hands_on_hips salute waving pointing grabbing between_fingers food_in_mouth drawing_sword animal_on_head object_on_head animal_on_shoulder hand_on_own_cheek');
exact('gaze','eye_contact sideways_glance staring looking_at_viewer looking_back facing_viewer facing_away');
exact('prop','microphone book smartphone phone cellphone camera bag backpack satchel paper_bag purse school_bag briefcase weapon shield sword sword_on_back sheath gun bow_(weapon) bow_and_arrow spear staff wand baton_(conducting) lightsaber umbrella parasol hand_fan folding_fan pen pencil sword_hilt game_controller controller cup mug teacup stuffed_toy stuffed_animal teddy_bear guitar violin');
exact('place','indoors outdoors interior exterior room bedroom classroom house street city cityscape cafe rooftop pool onsen school park road building window door wall floor ceiling library shrine architecture ruins restroom train_station stairs bridge fence balcony tatami cobblestone horizon city_lights');
exact('nature','tree bush plant cherry_blossoms flower flowers petals falling_petals falling_leaves leaves leaf grass mountain sky ocean sea water river lake rocks beach forest stars sun moon full_moon crescent star_(sky) cloud clouds butterfly');
exact('objects','bookshelf book_stack bookcase stack_of_books pile_of_books lantern monitor computer laptop television keyboard_(computer) mouse_(computer) microphone_stand lamp chair table desk bed sofa curtains potted_plant pillow picture_frame painting_(object) portrait_(object) vase clock sign bottle drinking_glass plate teapot candle car train bus airplane');
exact('time','night day daytime morning noon afternoon sunset sunrise dusk dawn twilight evening midnight rain snow snowing fog mist wind storm cloudy rainy autumn spring_(season) winter summer christmas halloween new_year');
exact('light','sunlight light_particles light_rays backlighting backlight lighting sidelighting reflection lens_flare dappled_sunlight bloom shadows shadow silhouette sparkle sparkles glowing light bokeh glint magic fire fireworks smoke stage_lights neon_lights confetti lightning');
exact('camera','portrait close-up cowboy_shot straight-on profile full_body upper_body lower_body wide_shot headshot pov fisheye depth_of_field dutch_angle motion_blur multiple_views perspective cropped foreshortening selfie from_above from_below from_side from_behind overhead_view aerial_view blurry blurry_background');
exact('style','monochrome greyscale grayscale sketch traditional_media digital_media mixed_media watercolor_(medium) flat_color lineart pixel_art 3d photorealistic realistic pastel_colors muted_color pale_color watercolor');
exact('meta','signature watermark username artist_name artist_signature character_name logo text speech_bubble thought_bubble dialogue_box highres absurdres lowres censored uncensored mosaic_censoring bar_censor sample commentary_request copyright_name manga_cover');

exact('eyes','mole_under_eye');
exact('face','expressions :x >o< saliva_drip');
exact('body','alternate_breast_size alternate_muscle_size nail mole_on_body breast_milk');
exact('hair','alternate_hair_length official_alternate_hair_length folded_hair folded_ponytail crossed_bangs');
exact('people','friends mascot alternate_form ugly_man asian newhalf');
exact('identity','fairy_(sao) octarian k/da_(league_of_legends) star_guardian_(league_of_legends) little_red_riding_hood_(grimm)_(cosplay) team_9');
exact('traits','head_fins');
exact('clothes','arm_warmers leg_warmers meme_attire plugsuit test_plugsuit pegasus_knight_uniform_(fire_emblem) kodona pelvic_curtain');
exact('trim','topless topless_male torn sleeves_past_elbows cloth');
exact('accessory','bandaid bandages kerchief chin_strap arm_strap chest_strap shoulder_strap arm_guards wrist_guards shoulder_guard arm_wrap hand_wraps headlamp whistle_around_neck ornament soul_gem flower_on_head leaf_on_head');
exact('pose','lifted_by_self pulled_by_self opened_by_self presenting exercise incoming_attack leg_hold breast_hold skirt_hold bikini_pull washing hair_tucking hair_twirling hair_in_own_mouth shirt_in_mouth tying_hair brushing_hair washing_hair on_vehicle on_head on_shoulder against_wall against_tree indian_style kissing_hand in_water v_over_eye bubble_blowing incoming_hug incoming_kiss incoming_food hand_grip glove_biting arm_held_back legs_folded palms_together index_fingers_together leg_lock gun_to_head ear_biting drinking_straw_in_mouth');
exact('prop','palette_(object) coffee_cup digital_media_player magical_musket gamepad beam_saber p90 walther sword_behind_back polearm_behind_back hand_mirror hand_net hair_brush');
exact('place','gym');
exact('objects','machinery turret doughnut baozi mechanical_parts basketball volleyball baseball beach_chair window_shade jet red_apple cup_ramen wood white_towel hoop tire red_curtains cartridge carton bolt fish_bone record container rag');
exact('nature','daisy roots calico kaijuu');
exact('light','reflective_water headlight visible_air');
exact('camera','inset cover_image round_image blurry_foreground');
exact('meta','bilingual ad sleep_bubble staff_(music) flower_(symbol) twitter_strip_game_(meme) name_tag');
exact('style','chromatic_aberration');

const defaults={人数:'people',头发:'hair',眼睛:'eyes',表情:'face',身体:'body',作品:'identity',cosplay:'identity',服装:'clothes',饰品:'accessory',动作:'pose',背景:'place',食物:'objects',物品:'objects',动物:'nature',构图:'camera',画风:'style',画师:'meta'};
const propKinds=new Set(['武器','枪','剑','刀','乐器','雨伞','书籍','持物','包']);
const sceneKinds=new Set(['自然','天空']);
const appendageKinds=new Set(['尾巴','翅膀','角','人外']);
const textKinds=new Set(['文字','审查','画质']);

// Specific compounds must take precedence over noisy source categories,
// e.g. "breastplate" is body armour, "hand_in_hair" is a pose.
export function topicFor(name,group='',kind='',type=0) {
  if(type===3||type===4)return 'identity';
  if(type===1)return 'artist';
  if(type===5)return 'meta';
  if(fixed.has(name))return fixed.get(name);
  if(/_out_of_frame$|^(?:cropped_|out_of_frame)/.test(name))return 'camera';
  if(/^bandaids?_(?:on|over)_|^(?:towel|scarf|headphones|glasses)_(?:around|on)_/.test(name))return 'accessory';
  if(/^(?:sweater|jacket|cardigan|shorts|pants|skirt|shirt|coat|hoodie|dress|clothes)_(?:around|on|over|under)_/.test(name))return 'trim';
  if(/^(?:on|against)_(?:couch|bed|bench|desk|stool|table|roof|railing|floor|ground|scooter|motorcycle|chair|wall|grass|sofa|one_knee)$|^(?:bird|cat|rabbit|pokemon|person|food|fruit|object)_on_(?:head|shoulder)$|^(?:breasts|feet|legs|hand|arms|arm|hands)_on_|_(?:held_back|behind_back)$/.test(name))return 'pose';
  if(/^(?:alternate_|official_alternate_)?(?:hair_length|hair_color|hairstyle)$/.test(name))return 'hair';
  if(/_(?:attire|plugsuit|warmers|footwear|sandals|vest|uniform)$/.test(name))return 'clothes';
  if(/^(?:glowing|sparkling|closed|half-closed|wide|narrowed|winking)_eyes$/.test(name))return group==='表情'?'face':'eyes';
  if(/^(?:looking_|facing_|glancing_|gazing_|averted_eyes)/.test(name))return 'gaze';
  if(/^(?:holding|carrying|grabbing|adjusting|touching|pulling|lifting|biting|hugging|wearing|pointing|reaching|sitting|standing|lying|kneeling|leaning|walking|running|jumping|squatting|riding|climbing|waving|flipping|throwing|playing|covering|resting|hugging|patting|crossed|outstretched|interlocked|clasped|raised|spread|clenched|bent|folded|swinging)(?:_|$)|^(?:hands?|arms?|legs?|feet|foot|knees?|fingers?|head)_(?:on|in|to|at|up|down|together|apart|over|out|under|behind|above|around|between|rest|tilt|through|across|crossed|raised|spread|bent|extended|against|reaching|near|by|clasped)(?:_|$)|_(?:pose|grab|lifted_by_self|pulled_by_self|grabbing|handstand|gesture)$/.test(name))return 'pose';
  if(/(?:^|_)(?:hair_(?:ornament|ribbon|clip|bow|flower|bell|band|stick|tie|tubes|scrunchie|bobbles|beads|accessory|bun_cover)|hairpins?|hairclips?|hairband|headband|hairpiece|earrings?|piercing|jewelry|goggles|eyewear|glasses|sunglasses|headsets?|headphones|earphones|mask|tiara|necktie|choker|bowtie|ribbon|bow|neckerchief|bracelet|necklace|brooch|pendant|belt|buckle|headwear|hat|crown|thigh_strap|scarf|wristband|armband|blindfold|eyepatch|garter|bandaid|gemstone|halo)(?:_on_head|_around_neck)?$|^eyewear_|-framed_eyewear$/.test(name)||kind==='发饰')return 'accessory';
  if(/(?:^|_)(?:weapon|weapons|swords?|guns?|rifle|axe|hammer|spear|katana|dagger|scabbard|shield|umbrella|backpack|bag|handbag|parasol|pistol|smartphone|cellphone|phone|microphone|mug)(?:_on_back|_over_shoulder|_on_hip|_on_shoulder)?$|_\(weapon\)$/.test(name))return 'prop';
  if(/(?:^|_)(?:print|pattern|trim|cutout|neckline|collar|sleeves|frills|stripes|plaid|lace|polka_dot|striped|embroidery|see-through|unbuttoned|unfastened|torn_clothes)$|^(?:print|open|torn|unbuttoned|partially_removed)_(?:kimono|dress|clothes|shirt|top|jacket|coat|hoodie|skirt|pants|shorts|uniform|vest|blouse)$|^(?:coat|jacket|pants|shirt|dress|skirt|panties|clothes)_(?:around|on|over|under)_/.test(name))return 'trim';
  if(/(?:^|_)(?:breastplate|pauldrons?|armor|armour|clothes|costume|suit|bodysuit|leotard|swimwear|bikini|swimsuit|underwear|uniform|dress|skirt|miniskirt|pants|shorts|tights|socks|thighhighs|kneehighs|stockings|shoes|boots|sneakers|footwear|legwear|pantyhose|sandals|blouse|cardigan|shirt|t-shirt|sweater|jacket|hoodie|short_sleeves|coat|cape|cloak|kimono|gloves|top|bra|panties|vest|corset)$/.test(name))return 'clothes';
  if(/(?:^|_)(?:background|interior|street|architecture|cityscape|city|building|town|landscape|scenery|garden|hallway|park|road|room|cafe|wall|floor|balcony)$/.test(name))return 'place';
  if(/^(?:from_|cropped_)|(?:^|_)(?:pov|view|focus|shot|out_of_frame|composition|framing|close-up|perspective|angle|border)$/.test(name))return 'camera';
  if(/(?:^|_)(?:sky|sun|moon|clouds?|tree|flowers?|petals|field|mountains?|horizon|shore|forest|lake|beach|grass|oceans?|waterfall)$/.test(name))return 'nature';
  if(/(?:^|_)(?:dawn|night|twilight|dusk|sunset|snow|rain|weather|wind|storm|season|fog)$/.test(name))return 'time';
  if(/(?:^|_)(?:lighting|backlight|lights?|shadows?|light_rays|sunlight|glow|lens_flare|fireworks|reflection|reflections|reflected_light|particles|sparkles?)$/.test(name))return 'light';
  if(group==='动作'&&kind!=='持物')return 'pose';
  if(/(?:^|_)(?:ears?|tails?|horns?|wings?|antlers|ear_fluff|paws|scales)$/.test(name)||appendageKinds.has(kind))return 'traits';
  if(/(?:^|_)(?:hair|bangs|braids?|twintails|ponytail|sidetail|sidelocks|bun|buns|haircut|ahoge)$/.test(name)&&!/(?:pubic|body|chest|armpit|leg|arm)_hair$/.test(name))return 'hair';
  if(/(?:^|_)(?:smile|grin|blush|lips|makeup|lipstick|tears|frown|closed_eyes|sweat|mouth)$/.test(name))return 'face';
  if(/(?:^|_)(?:eyes?|eyelashes|eyebrows|pupils?|fangs?|teeth|nose)$/.test(name))return 'eyes';
  if(/^(?:[0-9]+\+?(?:girl|boy|other)s?|multiple_(?:girls|boys|others))$|_(?:girl|boy|female|male)$/.test(name))return 'people';
  if(/(?:^|_)(?:hands?|legs?|feet|arms?|tattoo|breasts?|thighs?|shoulders?|skin|scar|nails|muscles?|hips?|waist|stomach|navel|limbs?|mole|abs|chest|muscular)$/.test(name))return 'body';
  if(/(?:^|_)(?:text|logo|signature|censoring|censor|watermark|speech_bubble|caption|commentary|translation)$/.test(name)||textKinds.has(kind))return 'meta';
  if(/_(?:theme|style|media|\(medium\))$/.test(name))return 'style';
  if(group==='物品'&&propKinds.has(kind))return 'prop';
  if(group==='背景'&&sceneKinds.has(kind))return 'nature';
  if(group==='服装'&&['袖子','服装状态'].includes(kind))return 'trim';

  return defaults[group]||'other';
}
export function groupFor(name,category,kind,type){
  return byId.get(topicFor(name,category,kind,type)).step;
}
