// Every individual garment inherits the set’s gender requirement.
export const daisyId = '27';
export const sorbetId = '28';
export const summerIds = { berry:'29', spring:'30', dragon:'31', kitty:'32' } as const;
export const summerShelf = [summerIds.berry, summerIds.dragon, summerIds.spring, summerIds.kitty] as const;
export const isSummerSet = (id:string) => summerShelf.some(set=>set===id);
export const starIds = { prince:'33', singer:'34' } as const;
export const starShelf = [starIds.prince, starIds.singer] as const;
export const isStarSet = (id:string) => starShelf.some(set=>set===id);
export const mapleId = '37';
export const isMapleSet = (id:string) => id===mapleId;
export const isDeerRaiment = (id:string) => id==='38' || id==='39';
export const fashion = [
  { id:'07', name:'逐浪领航', gender:'male', quality:'优秀', price:80, description:'白帆帽沿缠着金色船索，海军领上藏着一枚小锚。' },
  { id:'08', name:'枫火小狐', gender:'male', quality:'精良', price:120, description:'赤狐面具系着一双金铃，和枫红交领衫相映。' },
  { id:'09', name:'苍竹听雨', gender:'male', quality:'精良', price:120, description:'青篾斗笠斜插新竹，碧色长衫束一条白绸。' },
  { id:'10', name:'铜轮钟匠', gender:'male', quality:'史诗', price:160, description:'黄铜齿轮嵌进礼帽，怀表链横过可可色马甲。' },
  { id:'11', name:'霜原狼骑', gender:'male', quality:'史诗', price:160, description:'雪狼风帽配绒边短袄，银霜闪在冰蓝靴尖。' },
  { id:'12', name:'葡萄戏法', gender:'male', quality:'优秀', price:80, description:'双色尖帽垂着小铃铛，菱格灯笼裤跟着舞步摇晃。' },
  { id:'13', name:'鸣沙旅商', gender:'male', quality:'史诗', price:160, description:'孔雀翎别在盘金头巾上，松石腰带系住宽腿裤。' },
  { id:'14', name:'赤羽仪仗', gender:'male', quality:'精良', price:120, description:'红羽高帽垂下两道金链，双排铜扣映亮短礼服。' },
  { id:'15', name:'墨羽夜巡', gender:'male', quality:'卓越', price:240, description:'鸦羽拢成半张夜色面甲，银扣收住深紫披襟。' },
  { id:'16', name:'辰龙司天', gender:'male', quality:'传说', price:320, description:'双角金冠托着一颗明珠，青鳞袍上流云回旋。' },
  { id:'17', name:'雨塘小蛙', gender:'female', quality:'优秀', price:80, description:'荷叶小蛙帽睁着圆眼睛，柠黄雨衣配一双亮靴。' },
  { id:'18', name:'莓果奶霜', gender:'female', quality:'精良', price:120, description:'草莓落在奶油软帽上，层层裙摆像刚出炉的蛋糕。' },
  { id:'19', name:'兔耳茶会', gender:'female', quality:'精良', price:120, description:'垂耳发箍系着粉缎结，白围裙边缀满茶会花饰。' },
  { id:'20', name:'海盐人鱼', gender:'female', quality:'史诗', price:160, description:'珊瑚与贝壳捧起一串珍珠，鱼鳞裙泛起薄荷色浪花。' },
  { id:'21', name:'朱砂花嫁', gender:'female', quality:'卓越', price:240, description:'凤冠步摇垂下珠串，朱红嫁衣绣着盛放的花朵。' },
  { id:'22', name:'月下灵猫', gender:'female', quality:'史诗', price:160, description:'黑猫耳边晃动一弯月牙，紫罗兰裙用丝带交叉束起。' },
  { id:'23', name:'向阳诗人', gender:'female', quality:'优秀', price:80, description:'麦秆帽檐开着向日葵，靛蓝背带裤缀着金扣。' },
  { id:'24', name:'蓝蝶织梦', gender:'female', quality:'卓越', price:240, description:'蓝蝶停在宝石发冠上，裙摆铺开两扇渐变蝶翼。' },
  { id:'25', name:'铃兰花灵', gender:'female', quality:'史诗', price:160, description:'白铃兰从嫩叶间垂落，花瓣裙边凝着细小露珠。' },
  { id:'26', name:'朝曦神女', gender:'female', quality:'传说', price:320, description:'晨光穿过羽冠正中的日轮，在香槟色长裙上洒下金辉。' },
  { id:daisyId, name:'雏菊学园', gender:'female', quality:'史诗', price:160, description:'金色侧马尾别着白雏菊，灰西装配双线百褶裙。放学后，带上书去花园吧。' },
  { id:sorbetId, name:'菠萝晴空', gender:'female', quality:'史诗', price:160, description:'菠萝发夹别在奶金色的卷发上。白熊牵住手，彩虹缎带跟着裙摆飞起来。' },
  { id:summerIds.berry, name:'蓝莓之夏', gender:'male', quality:'史诗', price:160, description:'星星墨镜推上额头，蓝莓色的背带裤兜里装满了夏天。' },
  { id:summerIds.spring, name:'春日假期', gender:'male', quality:'史诗', price:160, description:'橘框墨镜映着湖光，系好条纹领带，背上小书包去露营。' },
  { id:summerIds.dragon, name:'夏日龙约', gender:'female', quality:'史诗', price:160, description:'星星发带系在银色双丸髻上，小龙带着彩虹泳圈赴约啦。' },
  { id:summerIds.kitty, name:'喵酱', gender:'female', quality:'史诗', price:160, description:'粉色双马尾轻轻一晃，水手领上的小铃铛就响了。喵！' },
  { id:starIds.prince, name:'星轨王子', gender:'male', quality:'史诗', price:160, description:'头戴小金冠，紫披风上缀满星光。坐上金色星环，去听今晚的第一首歌。' },
  { id:starIds.singer, name:'虹音公主', gender:'female', quality:'史诗', price:160, description:'彩珠在鬓边轻晃，金色话筒前响起歌声，花瓣裙后飘出一道彩虹。' },
  { id:mapleId, name:'枫糖书信', gender:'female', quality:'史诗', price:160, description:'奶白翻领别着金信封，枫红外套配墨蓝百褶裙。放学后，把封蜡的信递给你。' },
  { id:'38', name:'花冠祭衣', gender:'male', quality:'卓越', price:240, dropOnly:true, description:'第一颗种子 · 首领限定。金角冠下，白花缀在翡翠祭袍上。翻卡按角色性别获得祭衣或祭裙。' },
  { id:'39', name:'花冠祭裙', gender:'female', quality:'卓越', price:240, dropOnly:true, description:'第一颗种子 · 首领限定。白花垂落在双角之间，层层裙摆绽如花萼。翻卡按角色性别获得祭衣或祭裙。' },
] as const;

type Design = {
  // A bespoke salon set includes all three head pieces in its total price.
  salon?: { frontHair:string; backHair:string; faceType:string };
  hair: [fringe:string, rear:string, dye:string];
  names: [hat:string, top:string, bottom:string, shoes:string];
  // Satin highlight, main cloth, seam, contrast panel and gem.
  dyes: [string, string, string, string, string];
};
export const designs: Record<string, Design> = {
  '38': { hair:['01','01','05'], names:['金枝鹿冠','翡翠祭衣','白露束裤','鹿鸣云靴'], dyes:['#73efba','#067864','#06334b','#fffce5','#00ecb0'] },
  '39': { hair:['02','02','03'], names:['花角鹿冠','露华披肩','翡翠祭裙','花铃舞鞋'], dyes:['#b3ffd9','#129781','#0c4154','#fffbea','#00f6d4'] },
  [mapleId]: {
    hair:[mapleId,mapleId,'01'], salon:{frontHair:'枫影刘海',backHair:'焦糖卷发',faceType:'琥珀秋眸'},
    names:['枫糖头饰','奶油翻领衫','枫红裙摆','焦糖系带鞋'],
    dyes:['#fff0d7','#a6554c','#603033','#713b36','#e5ab57'],
  },
  [starIds.prince]: {
    hair:[starIds.prince,starIds.prince,'03'], salon:{frontHair:'浅金斜刘海',backHair:'星芒短碎发',faceType:'流星幻瞳'},
    names:['曜金小王冠','紫星披风衫','星链渐变长裤','流光系带鞋'],
    dyes:['#fff9ef','#8851cd','#432268','#49d1ee','#ffde55'],
  },
  [starIds.singer]: {
    hair:[starIds.singer,starIds.singer,'03'], salon:{frontHair:'香槟卷刘海',backHair:'蜜金高盘发',faceType:'虹彩星眸'},
    names:['彩珠蝶结冠','星光演出衫','虹音花瓣裙','金扣小舞鞋'],
    dyes:['#fff8ed','#ff9cb8','#98598c','#6fe0f1','#ffda66'],
  },
  [summerIds.berry]: {
    hair:[summerIds.berry,summerIds.berry,'05'], salon:{frontHair:'冰蓝挑染刘海',backHair:'蓝莓碎发',faceType:'海盐蓝眸'},
    names:['冰星圆墨镜','蓝莓背带衫','星标牛仔短裤','蓝星运动鞋'],
    dyes:['#e7f2ff','#2282ea','#122961','#fafaff','#64f9ff'],
  },
  [summerIds.spring]: {
    hair:[summerIds.spring,summerIds.spring,'06'], salon:{frontHair:'暮紫微卷刘海',backHair:'野营短卷发',faceType:'湖光浅笑'},
    names:['橘光太阳镜','野餐领带马甲','藏青翻边短裤','假日帆布鞋'],
    dyes:['#fbfaff','#515879','#212543','#81cbdc','#ffac35'],
  },
  [summerIds.dragon]: {
    hair:[summerIds.dragon,summerIds.dragon,'04'], salon:{frontHair:'银浪中分刘海',backHair:'银月双丸髻',faceType:'星屑虹瞳'},
    names:['龙角星星结','泡泡星光衫','彩虹泳圈裙','珍珠星凉鞋'],
    dyes:['#fff7ff','#80cbff','#7566cb','#ffafe7','#ffe475'],
  },
  [summerIds.kitty]: {
    hair:[summerIds.kitty,summerIds.kitty,'02'], salon:{frontHair:'桃粉猫爪刘海',backHair:'莓桃双马尾',faceType:'喵喵紫瞳'},
    names:['绒雪猫耳','铃铛水手衫','汽水百褶裙','薄荷搭扣鞋'],
    dyes:['#fffaff','#2ce0ed','#215581','#fc65a6','#ffc6e4'],
  },
  [sorbetId]: {
    hair:[sorbetId,sorbetId,'03'], salon:{frontHair:'奶金卷刘海',backHair:'晴空侧编发',faceType:'蜜糖星眸'},
    names:['菠萝糖果发夹','白熊水手衫','虹彩星星裙','彩虹搭扣鞋'],
    dyes:['#fffbff','#b9c8ff','#7d6295','#7ce3e7','#ff8fad'],
  },
  [daisyId]: {
    hair:[daisyId,daisyId,'03'], salon:{frontHair:'蜜金齐刘海',backHair:'金色侧卷马尾',faceType:'晴日笑颜'},
    names:['白雏菊发夹','学园灰西装','双线百褶裙','黑色搭扣鞋'],
    dyes:['#e5e3ed','#918e9e','#282431','#fff9ef','#e7b538'],
  },
  '07': { hair:['01','01','05'], names:['金锚船帽','水手领衫','海蓝短裤','航海短靴'], dyes:['#97c3ff','#275ca5','#18244d','#fff6df','#eb4d47'] },
  '08': { hair:['01','01','04'], names:['枫火狐面','朱枫短衫','墨绳束裤','火铃足履'], dyes:['#ffb249','#e44825','#681930','#fff3ce','#342331'] },
  '09': { hair:['01','01','06'], names:['听雨斗笠','青竹交领','烟青长裤','行竹青靴'], dyes:['#a1f8ca','#229276','#124451','#ffedb4','#62f7da'] },
  '10': { hair:['01','01','01'], names:['黄铜礼帽','钟匠马甲','表链长裤','铜扣皮靴'], dyes:['#c08a52','#7b4035','#361e2c','#ffdd99','#61ebf0'] },
  '11': { hair:['01','01','04'], names:['霜狼风帽','雪原绒袄','雪狼束裤','霜原革靴'], dyes:['#c3e9ff','#3f85be','#25366a','#fffdf7','#5cfbfb'] },
  '12': { hair:['01','01','03'], names:['跳铃双帽','菱格戏服','葡萄泡裤','戏法翘鞋'], dyes:['#d29aff','#8941ca','#421351','#36ddc2','#ff5187'] },
  '13': { hair:['01','01','06'], names:['翠翎头巾','鸣沙短褂','流沙宽裤','金翎软履'], dyes:['#75ffe2','#099997','#163254','#efe7ff','#b469fe'] },
  '14': { hair:['01','01','03'], names:['仪仗高帽','赤羽礼服','黑金礼裤','朱红长靴'], dyes:['#ff9992','#c81d39','#3c1732','#252843','#ffe695'] },
  '15': { hair:['01','01','05'], names:['玄鸦面甲','夜羽披襟','暗纹长裤','暗羽银靴'], dyes:['#8d8cd2','#403869','#171635','#adb7ef','#b56bff'] },
  '16': { hair:['01','01','04'], names:['龙角金冠','青鳞龙袍','行云袍摆','龙纹云靴'], dyes:['#9afef2','#058c8a','#0e2542','#ffda79','#e53335'] },
  '17': { hair:['00','00','01'], names:['荷塘蛙帽','柠黄雨衣','荷叶短裙','水洼雨靴'], dyes:['#fff292','#ffba26','#8d4a20','#77ce3b','#f48fa8'] },
  '18': { hair:['02','02','03'], names:['奶霜软帽','糖霜上衣','莓果层裙','莓果舞鞋'], dyes:['#ffb4bd','#ef506c','#992441','#fff5db','#75c451'] },
  '19': { hair:['00','02','02'], names:['垂耳发箍','茶会泡袖','兔尾围裙','粉缎礼鞋'], dyes:['#ffe0e7','#fc8bb8','#8e3369','#fff8e7','#a080f5'] },
  '20': { hair:['02','00','05'], names:['珊瑚贝冠','珍珠胸衣','浅海鳞裙','浪花舞鞋'], dyes:['#c5fff7','#32cdc4','#176493','#ffab98','#9c85f1'] },
  '21': { hair:['02','02','01'], names:['朱砂凤冠','绣花嫁衣','金绣裙摆','红绸绣鞋'], dyes:['#ff9d85','#da233a','#760c2a','#ffd772','#8affcb'] },
  '22': { hair:['00','00','06'], names:['月猫发箍','夜紫束衣','月影叠裙','猫尾短靴'], dyes:['#ba8be2','#63339a','#231436','#2e254f','#ff80b5'] },
  '23': { hair:['02','02','03'], names:['葵花草帽','白棉衬衫','靛蓝背带','麦穗小靴'], dyes:['#a2d4ff','#3874be','#24356b','#fff4cc','#ffaf21'] },
  '24': { hair:['02','02','04'], names:['蓝蝶发冠','蝶结束衣','幻翼纱裙','幽蓝舞鞋'], dyes:['#70ecff','#2860df','#311570','#955cef','#51f5fa'] },
  '25': { hair:['00','00','04'], names:['铃兰花冠','嫩叶披领','铃兰瓣裙','露珠舞鞋'], dyes:['#e1ff91','#65c582','#236258','#fffdee','#f9b1b7'] },
  '26': { hair:['02','02','03'], names:['曦光羽冠','金绡礼衣','朝霞长裙','晨曦金履'], dyes:['#fffbdf','#ffba7b','#a04459','#fffbf4','#f96579'] },
};
