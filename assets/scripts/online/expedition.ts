import type { Dungeon } from './arena-data';

// Index and art id are permanent. The four routes each end with a guardian.
export type Trial = 'hunt' | 'beacon' | 'relay' | 'siege' | 'echo';
export type Pattern = 'surge' | 'storm' | 'summon' | 'eclipse' | 'frost';
export interface Route {
  trial: Trial; pattern: Pattern; sigil: string; spell: string; mob: string;
  guest?: string;
}
type Chapter = [id:string, level:number, title:string, field:string, lair:string, mob:string, boss:string,
  trial:Trial, sigil:string, pattern:Pattern, spell:string, story:string, guest?:string, rare?:string];
const chapters: Chapter[] = [
  ['glow-grotto',20,'萤火航道','萤灯石窟','流光王座','萤灯虫','流萤女王','beacon','萤灯','summon','千灯夜雨','司钟交出一张空白海图。洞里的萤火落在纸上，拼出一条沉入海底的航线。','01','11'],
  ['coral-bay',22,'珊瑚月湾','碎浪浅滩','赤珊瑚礁','珊瑚钳蟹','寄居大公','hunt','珊瑚珠','surge','破甲巨浪','航线穿过蟹群的领地。寄居大公把第一枚潮汐钥匙藏在了背壳下。',undefined,'12'],
  ['wreck-port',24,'沉帆港','失色船坞','黑帆残骸','海盗浣熊','铁钩船长','siege','锚锁','storm','黑帆齐射','海盗抢走了海图。循着掉落的银纽扣，追进废弃的战船。'],
  ['lantern-cliff',26,'长夜灯塔','断桥礁岸','雾号灯室','灯塔雏鸮','守夜鸮骑士','echo','灯芯','eclipse','失明钟声','灯塔已经熄灭七年。循着守夜人最后留下的闪光，唤醒沉睡的海门。',undefined,'17'],
  ['sunken-palace',28,'海底星宫','琉璃水道','沉星大殿','泡泡海马','深海苍龙','relay','潮印','frost','凝潮龙息','第二枚钥匙被封在龙息里。霜羽领主带来了能破开寒潮的暖风。','05'],
  ['jade-bamboo',30,'翠竹回廊','流泉竹桥','听风竹海','竹叶团子','墨竹宗师','echo','竹节','surge','万竹回旋','双钥匙打开了东方的山门。墨竹宗师只肯把山路交给懂得听风的旅人。'],
  ['lotus-fields',33,'金穗田园','荷叶栈道','丰收水车','荷叶蝌蚪','金甲蛙将','relay','莲蓬','summon','惊蛙鼓阵','水车逆转，稻田一夜失水。解开被封的水闸，寻找上游的脚印。'],
  ['maple-shrine',36,'丹枫古社','朱桥参道','千面神龛','红玉幼狐','绯尾狐姬','beacon','狐灯','eclipse','九尾幻境','每一道脚印都通向相同的红枫。镜狐现身，指出幻境中唯一真实的灯。','07'],
  ['lunar-village',38,'月白茶乡','云雾茶园','金桂月台','月饼兔','月兔司茶使','siege','月盏','frost','封霜茶雨','一杯冷茶映出月亮的裂痕。茶使邀你上月台，取回遗失的龙鳞。'],
  ['jade-summit',40,'青龙绝顶','悬天石阶','云上龙脊','绿鳞幼龙','碧霄青龙','hunt','龙鳞','storm','千峰落雷','青龙守着通往地下的星轨。打落腐蚀它的雷鳞，让龙脊重新接上铁道。'],
  ['brass-rail',43,'铜轨峡谷','矿灯岔口','沸腾总站','齿轮鼹鼠','蒸汽掘地王','relay','信号灯','surge','震地汽锤','没有司机的矿车驶向峡谷深处。菇王敲响旧桥铃，替车队挡下第一轮落石。','02'],
  ['ember-forge',46,'赤心熔炉','熔金河床','沸火铸厅','熔岩小牛','熔岩牛魔','siege','炉栓','summon','岩浆喷流','炉心正在吞吃星轨。拔掉燃烧的炉栓，取回指向天空的罗盘。'],
  ['gear-city',48,'浮空齿城','摆轮街巷','苍穹机巢','发条雀','发条隼皇','hunt','齿轮','eclipse','逆时旋翼','罗盘的指针停在第十三刻。追上偷走时间的机械隼，让城市恢复转动。'],
  ['storm-dam',50,'雷鸣水库','残电峡桥','万伏闸门','电光水母','蓝电鳗后','beacon','电容','storm','雷网倾泻','雷云族的最后一座水库即将决堤。风暴鳐王驮着避雷针赶来支援。','06'],
  ['sky-ruins',53,'破晓天垒','悬空残梯','破晓中枢','云端哨兵','天垒巨神','echo','棱镜','frost','冻结光束','被雷雨洗净的要塞露出古代铭文。停下巨神，才能读出星树枯萎的预言。'],
  ['star-archive',56,'群星书库','纸页银河','星谱秘阁','星屑猫','观星大法师','siege','星简','eclipse','遗忘咒','预言缺了最后五页。追进会移动的书架，向守书人讨回第一段星谱。'],
  ['dream-circus',58,'浮梦剧团','倒影旋台','午夜帐篷','彩球小丑','假面团长','beacon','彩球','surge','逆转舞台','第二页藏在永不谢幕的戏法里。识破假面团长的把戏，叫醒沉睡的观众。'],
  ['crystal-tundra',60,'永冻晶原','冰镜苔原','极光狼穴','冰晶狼崽','极夜晶狼','hunt','冰棱','frost','裂冰狼啸','冰原尽头传来求救的狼啸。守林者披着积雪赶来，与你一起找寻被冻结的第三页。','03'],
  ['solar-gate',64,'日蚀之门','蚀火石径','落日天门','朝阳雏鸟','烁日神凰','echo','日轮','summon','焚光天羽','第四页化成了日蚀。趁天门尚未闭合，穿过神凰反复燃起的火海。'],
  ['astral-heart',68,'万象树心','星根长廊','寂光树心','星树幼灵','星树古神','relay','星核','storm','万象陨落','最后一页就在第一颗种子里。潮汐司钟为你敲响终曲，击破寄生树心的古神，让星树重生。','08'],
];
const trials: Record<Trial,string> = {
  hunt:'肃清巡逻队与增援', beacon:'击亮轮换的信标', relay:'守住星舟，依次启航', siege:'拆除封锁，击退守卫', echo:'按印记次序敲响回声',
};
const patterns: Record<Pattern,string> = {
  surge:'避开两侧潮涌', storm:'躲开雷区与全场冲击', summon:'阻止援军围攻', eclipse:'辨认真身与幻影', frost:'摆脱冻结区域',
};
export function newChapters(): Dungeon[] {
  return chapters.map(([id,level,name,field,lair,mob,boss,trial,sigil,pattern,spell,story,guest,rare],i) => ({
    id,level,name,stages:[field,lair],boss,story,rare,rule:'expedition',art:String(i+9).padStart(2,'0'),
    route:{trial,sigil,pattern,spell,mob,guest},
    goals:[trials[trial],patterns[pattern]+'，击败'+boss],
    requires:[i ? chapters[i-1]![0] : 'star-tide-court'],
    deck:[510,510], distances:[14+(i%5),16+(i%5)], wind:Math.min(25,14+Math.ceil(i/2)),
  }));
}
