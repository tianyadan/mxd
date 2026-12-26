import { twilight } from '../assets/scripts/online/arena-data';
import type { Arena, BattleEvent, Intent, Point, Target } from '../assets/scripts/online/arena';

export type NpcCue = { id: string; lines: string[] };

// Voices belong to an actor, not to the player/ground selected as the attack target.
function warningLines(a: Arena, npc: Target, intent: Intent): string[] {
  const skill = intent.text;
  switch (a.dungeonId) {
    case 'first-seed':
      if (a.seedTrial==='stag') {
        if(skill==='万花齐放') return ['花杖在蓄力，敢打断我吗？','一杖落，万花开！'];
        if(skill==='鹿鸣追矢') return ['听见鹿鸣了吗？','躲好，别让花箭看见你！'];
        if(skill==='飞枝落印') return ['落印之处，百枝齐发！','看清脚下的花纹！'];
      }
      if (a.stage === 1 && !npc.guard) return a.progress ?
        ['新芽怕痒，别碰它！', '那颗星种要飞去哪？', '看我把远田也种满！'] :
        ['那是鹿王的星种！', '我的籽也会飞！', '这块苗圃归我守！'];
      if (npc.guard) return {
        acorn: ['橡盾开路，让一让！', '谁敢踩我的新苗？', '盾叶排好，往前顶！'],
        berry: ['这颗酸莓送给你！', '酸得你睁不开眼！', '莓果哨，瞄准了！'],
        dew: ['铃兰一晃，晨露就落！', '当心头顶那滴露！', '圈里要下雨啦！'],
        sun: ['金铃响，整片草甸都听得见！', '芽灵们，听我号令！', '日轮铃，齐鸣！'],
      }[npc.guard];
      if (npc.kind !== 'boss') return ['花芽卫，护住鹿角！', '不许再接晨露！'];
      if (skill === '藤圈') return ['藤根，缠住那双脚！', '藤圈要收紧了！', '别碰开花的根！'];
      if (skill === '践踏') return ['听见蹄声了吗？', '鹿角发亮时，大地震颤！', '这一步，踏醒温室！'];
      return a.progress < 2 ?
        ['谁在收集我角上的露水？', '别让晨露碰到花苞！', '藤蔓，守住露叶！'] :
        ['角上的花开了……', '还有藤蔓缠着我！', '星种，带我走出温室！'];
    case 'mushroom-crossing':
      if (a.stage === 1 && a.progress === 2) return ['还差最后一筐圆帽！', '车长，先别发车！', '再换个位置试试！'];
      if (a.stage === 1) return a.progress === 1 ?
        ['下一筐可得找尖帽！', '圆帽和尖帽，换个座！', '飞孢一撒，谁认得筐？'] :
        ['装车先数圆帽菇！', '看我把筐调个头！', '孢子可比车票轻！'];
      if (npc.kind !== 'boss') {
        if (skill === '啃车') return ['车轮边有股蘑菇香！', '让我啃一口车轴！', '这节车厢真脆！'];
        if (npc.id === 'mob2') return ['石壳开路！', '桥头归石壳菇管！'];
        return ['别靠近那张星图！', '看我往轨道上撒籽！'];
      }
      if (skill === '爆裂孢子') return ['孢子落在你脚下！', '站稳了，别躲！', '红圈里要开花啦！'];
      if (skill === '碎轨重锤') return ['车长，接住这把锤！', '一锤砸断你们的车轴！'];
      if (skill === '震地冲击') return ['整座矿谷都得抖三抖！', '都给我跳起来！'];
      return ['毒菇认得你的气味！', '让我看看你藏在哪儿！'];
    case 'twilight-warden':
      switch(twilight(a)) {
        case 'firefly': return ['别让引路萤飞上钟楼！','灯亮了，我可看不清！','把那盏灯留给我！'];
        case 'briar': return ['再一轮，藤蔓就能缠断木板！','哪颗棘核在发光？','叶钥已经落到树根下了！'];
        case 'owl':
          if(a.phase===2) return ['月蚀合拢，藏起钟面！','别让新月碰到残月！'];
          if(skill==='午夜鸣钟') return ['听，午夜的钟声！','谁敢碰我的双钟？'];
          return skill==='掠影钩爪'?['钟摆划过，利爪跟上！','在月光里能藏到哪去？']:['让月光化作千羽！','风往哪吹，我的羽毛就往哪追！'];
        case 'dragon':
          if(a.phase===2) return ['三颗龙心，借我火焰！','熄一颗，便弱一分……'];
          if(skill==='焚林龙息') return ['这片森林，化作灰烬吧！','封住冷泉，燃尽王庭！'];
          return skill==='熔核坠击'?['躲过熔核，躲得过余火吗？','你脚下就是我的熔炉！']:['烬火，再烧一次！','根须之下还有余温！'];
      }
      if (a.stage === 1 && a.progress === 2) return ['叶铃又要响了！', '最后一声，轻点敲！', '树根底下有动静！'];
      if (a.stage === 1) return a.progress === 1 ?
        ['叶铃之后，轮到月铃了！', '听，那是月亮的回声！', '不许再吵醒老树！'] :
        ['嘘，守林者还在睡！', '谁碰了我的叶铃？', '再响一声我就俯冲！'];
      if (a.phase === 2) return ['树皮合拢，藏好叶钥！', '双铃不响，树心不开！', '月铃还在梦里……'];
      if (skill === '落枝') return ['听，树梢要断了！', '最后一响，万枝齐落！', '当心头顶的枯枝！'];
      return a.phase === 3 ?
        ['休想从树心取走叶钥！', '整座暮林都醒了！', '叶钥，快藏进树根里！'] :
        ['是谁惊醒了暮林？', '我的枝条记得你！', '镜桥的叶钥由我看守！'];
    case 'sand-workshop':
      if (a.stage === 1) return a.sand >= 3 ?
        ['再添把沙，齿轮就卡住啦！', '风帆快被沙埋住了！'] :
        ['黄铜叶片又转向啦！', '迎风的帆才转得动！', '沙鼹抛沙，闭上眼！'];
      if (skill === '卷沙') return a.threat === 'left' ?
        ['左边要起沙暴了！', '风阀开，沙往左卷！'] : ['沙暴往右去！', '风阀开，右边起沙！'];
      if (a.progress >= 2) return ['齿轮心脏露出来了！', '暖灯还在我手里！', '听，心轮还在转！'];
      if (a.sand === 2) return ['两罐竟然一样重！', '快，把沙漏晃歪！'];
      return ['一蹄踏起千粒沙！', '看谁稳得住这沙漏！', '别让两罐一样重！'];
    case 'snow-observatory':
      if (a.stage === 1) return a.threat === 'left' ?
        ['左灯的火苗归我啦！', '扑灭左边那盏灯！', '左边灯芯要结冰咯！'] :
        ['我去扑右边的灯！', '右灯可别烫着我！', '往右灯吹口冷气！'];
      if (a.phase === 2) return ['收翼，俯冲！', '看准我收拢的冰羽！', '霜羽直落星台！'];
      if (a.progress >= 2) return ['星幕散了，寒夜还在！', '观星员，别点亮星台！', '星光也能冻住！'];
      if (a.round >= 6) return ['冰笼就要封死了！', '星台快被霜吞没了！'];
      return ['观星员，留在冰笼里吧！', '脚下的霜又厚了一层！', '那盏暖灯从哪儿来的？'];
    default:
      if (skill === '逆潮') return ['潮水要漫过' + (a.threat === 'left' ? '左' : '右') + '岸了！'];
      if (skill === '啃船') return ['木板脆脆的！', '这条船真香！'];
      if (skill === '卷浪') return ['抓紧船舷！', '海浪要上甲板啦！'];
      if (skill === '回波') return ['脚下的光会回来的！'];
      return [skill + '！'];
  }
}

export function npcWarning(a: Arena, camera: number): NpcCue | undefined {
  if (a.duel || a.status !== 'playing') return;
  // Prefer a visible area attack. Rotate equally dangerous speakers between waves.
  const available = a.intents.filter(i => {
    const npc = speaker(a, i.source);
    return npc && npc.x >= camera && npc.x <= camera + 1280;
  });
  const king = a.dungeonId==='mushroom-crossing' && available.find(i=>i.source==='boss');
  if (king) return {id:king.source, lines:warningLines(a,speaker(a,king.source)!,king)};
  const area = available.filter(i => i.all || i.radius > 0);
  // All four meadow guards have different roles, including the melee guard.
  const pool = a.dungeonId === 'first-seed' && (a.stage === 2 || a.seedTrial==='nursery') ?
    [...area, ...available.filter(i => !i.all && !i.radius)] : area.length ? area : available;
  if (!pool.length) return;
  const intent = pool[(a.round - 1) % pool.length]!;
  return {id: intent.source, lines: warningLines(a,speaker(a,intent.source)!,intent)};
}

function speaker(a: Arena, id: string) {
  return a.targets.find(t => t.id === id && (t.kind === 'boss' || t.kind === 'enemy') &&
    (t.hp > 0 || t.stance !== undefined));
}

const reactions: Record<string,{ scout: string[]; boss: string[]; miss: string[]; bossMiss: string[]; close: string[] }> = {
  'first-seed': {
    scout:['糟糕，叶子打了结！', '我的籽卡住啦！'],
    boss:['藤圈松了！', '根上的花又开了！'],
    miss:['这颗籽要自己发芽了。', '只打中一片叶子！'],
    bossMiss:['藤圈里只剩落花了！', '别躲开我的藤蔓！'],
    close:['别踏进我的藤圈！'],
  },
  'mushroom-crossing': {
    scout:['两筐都搬不动了！', '孢子撒了我一脸！'],
    boss:['车长，算你走运！', '手都震麻了！'],
    miss:['孢子都飘进矿洞了！', '满车都是飞孢！'],
    bossMiss:['孢子炸了个空！', '又躲开了？'],
    close:['矿桥边上，吃我一锤！'],
  },
  firefly:{scout:['萤灯晃得我睁不开眼！'],boss:[],miss:['灯影一闪，人去哪了？'],bossMiss:[],close:[]},
  briar:{scout:['又断了一根！'],boss:[],miss:['藤刺扎进木板里了！'],bossMiss:[],close:[]},
  owl:{scout:[],boss:['钟声停了……','谁拨动了指针？'],miss:[],bossMiss:['羽毛落空了！','夜风偏了半拍！'],close:['走进我的翼影了！']},
  dragon:{scout:[],boss:['我的焰心……','泉水竟然还没干！'],miss:[],bossMiss:['余烬随风散了！','只有树根烧着了！'],close:['荆棘合围！']},
  'twilight-warden': {
    scout:['这声铃响震得我翅膀发麻！', '回声把我推回来了！'],
    boss:['铃音留住了树枝！', '这一声，连树根都听见了。'],
    miss:['扑了满嘴落叶！', '暮林里只剩回声了。'],
    bossMiss:['树枝只碰到了风。', '又让你从树缝里溜走了！'],
    close:['树根下可藏不住人！'],
  },
  'sand-workshop': {
    scout:['沙子进眼睛啦！', '我得抖抖爪子！'],
    boss:['风阀怎么关上了？', '齿轮在空转！'],
    miss:['一把沙全喂给了风！', '只剩一串沙印……'],
    bossMiss:['黄铜蹄踩了个空！', '沙漏遮住了我的眼！'],
    close:['当心黄铜重蹄！'],
  },
  'snow-observatory': {
    scout:['灯火晃花眼啦！', '我的雪爪融化了！'],
    boss:['那根冰羽折了！', '翅膀收不拢了！'],
    miss:['谁把灯挂这么高？', '雪雾挡住了视线！'],
    bossMiss:['只冻住了脚印？', '冰羽擦着星台过去了！'],
    close:['寒霜封住你了！'],
  },
};

// A block is emitted by the player who interrupted the NPC. Relic use and
// player actions can also carry server bubble text, but belong in the HUD.
export function npcReaction(a:Arena,e:BattleEvent):NpcCue|undefined {
  if (a.duel) return;
  const id = e.kind === 'block' ? e.target : e.source;
  const npc = speaker(a,id);
  if (!npc) return;
  const scene=twilight(a);
  const script = reactions[scene??a.dungeonId];
  if (e.kind === 'block' && e.duration && script) {
    if (npc.kind !== 'boss') return {id,lines:script.scout};
    if (a.dungeonId === 'first-seed' && e.text?.includes('践踏'))
      return {id,lines:['角上的光熄了！', '蹄子突然抬不起来了！']};
    return {id,lines:script.boss};
  }
  if (e.kind === 'phase' && npc.kind === 'boss') {
    const lines:Record<string,string[]> = {
      '花苞保护 −1': e.after ? ['左角开花了！'] : ['两朵都开了！花芽卫！'],
      '藤圈收紧，下轮反击':['角上的藤……越缠越紧！'], '藤圈消散':['终于能看清那颗种子了！'],
      '菇王暴怒':['我的王冠！这下我真生气了！'],
      '月蚀合拢，下轮反击':['双翼之下，月光不再！'],'月影消散':['钟面……裂开了！'],
      '烬冠燃起，下轮反击':['龙心跳动，烬火不息！'],'烬冠碎裂':['最后一颗也熄了……'],
      '树皮护盾，下轮反击':['叶钥，藏进年轮里！'], '树皮护盾破裂':['树心的叶钥露出来了！'],
      '冰羽俯冲，下轮反击':['折起冰羽，准备俯冲！'], '星核显露':['冰羽下的星核在发光！'],
    };
    if (lines[e.text ?? '']) return {id,lines:lines[e.text!]!};
  }
  if (e.kind === 'miss' && script) {
    // The beast pounces on a lamp, not a player. An empty zone is still a
    // successful pounce and the next lamp warning must not be suppressed.
    if (a.dungeonId === 'snow-observatory' && a.stage === 1 && e.target === 'zone') return;
    if (npc.guard === 'dew') return {id,lines:['露珠全落草地里了！', '云朵飘歪了！']};
    return {id,lines:npc.kind === 'boss' ? script.bossMiss : script.miss};
  }
  if (e.cast === 'proximity' && script) return {id,lines:script.close};
  if (e.bubble) return {id,lines:[e.bubble]};
}

export class DialogueHistory {
  private last = new Map<string,number>();
  clear() {this.last.clear()}
  choose(cue:NpcCue,round:number) {
    // Prefer an unheard line, then the least recent. Even for single-line
    // events, silence is better than repeating the same line every turn.
    const age = (text:string) => this.last.get(text) ?? -Infinity;
    const line = cue.lines.reduce((best,text) => age(text)<age(best)?text:best);
    if (age(line)+1>=round) return;
    this.last.set(line,round);
    return line;
  }
}

export type ScreenRect={left:number;top:number;right:number;bottom:number};

// The tail always points at the rendered crown. Shift only the card itself
// around UI and mechanism hit areas; never attach it to a different target.
export function placeBubble(crown:Point, width:number, height:number, blocked:ScreenRect[]) {
  if (crown.x < 0 || crown.x > 1280) return;
  const x = Math.round(crown.x);
  const top = Math.round(crown.y) - height - 15;
  if (top < 93) return;
  const left = Math.max(8, x - width + 19), right = Math.min(1272-width,x-19);
  if (left > right) return;
  const ideal = x - width/2;
  // A contiguous stretch of free space has an optimum at the centre or
  // immediately to the left/right of something that would cover the text.
  const candidates = [ideal];
  const obstacles = blocked.filter(r => top < r.bottom && top + height > r.top);
  for (const r of obstacles) candidates.push(r.left-width,r.right);
  let best: number|undefined;
  for (const candidate of candidates) {
    const pos = Math.max(left,Math.min(right,candidate));
    if (best !== undefined && Math.abs(best-ideal) <= Math.abs(pos-ideal)) continue;
    if (!obstacles.some(r=>pos < r.right && pos+width > r.left)) best = pos;
  }
  if (best === undefined) return;
  return { left:best, top, tail:x-best };
}
