import { portrait } from './portrait';
import { petSlots, sproutForm, sproutForms, sproutPower } from '../assets/scripts/online/sprout';
import { petArt } from './pet-art';
import { petClothes, petSkills } from '../assets/scripts/online/pets';
import { cardUnlock, cardById, cardQualities, cardEffects, cardBonuses, type EquippedCard } from '../assets/scripts/online/cards';
import { orbIcon } from './orb-art';
import { trainingIcon } from './training-art.mjs';
import { trainingNames, trainingStats, trainingUnlock, trainingBonus } from '../assets/scripts/online/training';
import { orbTypes, orbUnlock, orbStatText } from '../assets/scripts/online/orbs';
import { xpBar,levelBadge } from './level';
import type { Player } from '../assets/scripts/online/arena';
import { agilityScale, duelRules, traitNames, type Trait } from '../assets/scripts/online/combat';
import { presetLook } from '../assets/scripts/online/look';
import { accessories, slots, slotKeys, studies } from '../assets/scripts/online/pack';
import { offhands, pets, weapons } from '../assets/scripts/online/progression';
import { trials } from '../assets/scripts/online/protocol';
import { artKey } from './projectile';
import { pic, safe, prizeIcon } from './views';

export const profileTabs = ['个人资料', '宝珠', '修炼', '卡牌', '宠物', '刻印', '圣核'] as const;
type Entry = { name: string; icon: string; detail: string };

function gear(p: Player) {
  const weapon = p.trial ? trials.find(t => t.id === p.trial) : weapons.find(w => w.id === p.weapon);
  const flight = accessories.find(a => a.id === p.display?.worn.flight);
  return [
    { label:'武器', icon:p.trial ? 'relic/'+p.trial : 'weapon/'+artKey(p), name:weapon?.name },
    { label:'副手', icon:'offhand/'+p.offhand, name:offhands.find(o => o.id === p.offhand)?.name },
    { label:'宠物', icon:petArt(p), name:pets.find(o => o.id === p.pet)?.name },
    { label:'飞饰', icon:'pack/'+flight?.id, name:flight?.name },
  ];
}

function effectRows(p: Player) {
  const rows: Entry[] = [];
  const add = (name: string, icon: string, detail: string) => rows.push({name, icon, detail});
  const powers=p.awakened;
  if(powers?.weapon) add('武器启灵','market/smith-spirit','必杀伤害 +'+powers.weapon+'%');
  if(powers?.body) add('衣服启灵','market/smith-spirit','受到的直接伤害 −'+powers.body*.5+'%');
  if(powers?.hat) add('帽子启灵','market/smith-spirit','受到的暴击额外伤害 −'+powers.hat*3+'%');
  if(p.gilded?.weapon) add('武器镀金','market/smith-blessing','武器基础伤害 +10%');
  if(p.gilded?.body) add('衣服镀金','market/smith-blessing','生命 +60　防御 +6');
  if(p.gilded?.hat) add('帽子镀金','market/smith-blessing','幸运 +6　敏捷 +90');
  if (p.shield) add('减伤','skill/04','剩余 '+p.shield+' 轮');
  if (p.hidden) add('隐身','skill/05','避开点名，范围伤害仍生效');
  if (p.barrier) add('微光护佑','skill/04','可吸收 '+p.barrier+' 点伤害');
  if (p.protection) add('反击保护','skill/04','可吸收 '+p.protection+' 点伤害');
  if (p.rooted) add('定身','skill/03','剩余 '+p.rooted+' 轮，无法移动');
  if (p.poison) add('中毒','pack/violet','每轮损失 '+p.poison.amount+' 点生命，剩余 '+p.poison.left+' 轮');
  if (p.guide) add('引路','skill/05','本轮显示投射落点');
  if (p.frost) add('寒霜','skill/03','下一击伤害降低 '+p.frost+'%');
  if (p.ward) add('叶脉护符','offhand/02',p.duelTempo?`抵挡下次直伤，最多生命上限的 ${duelRules.wardPercent}%`:'本轮减免 4 点直接伤害');
  if (p.pet) add('出战伙伴',petArt(p),'宠物能量 '+p.petEnergy+' / 60');
  const main = gear(p)[0]!;
  if (p.weaponLevel) add('武器强化 +'+p.weaponLevel, main.icon, '当前投射 '+p.damage);
  // Ratings already include alternate rolls and worn accessories. Show their
  // effective totals instead of guessing the player's rolls from a template.
  const effects: [Trait, string, string][] = [
    ['shred',main.icon,'命中时忽略目标的部分护甲'],
    ['pierce',main.icon,'命中时忽略目标的部分防御'],
    ['crit','skill/02','提高暴击几率'], ['surge','skill/02','增加暴击伤害'],
    ['venom','pack/violet','提升中毒伤害'], ['drain','pack/ruby','造成伤害时恢复生命'],
    ['antidote','pack/jade','减少受到的中毒伤害'], ['resist','skill/04','降低被暴击的几率'],
    ['armor','skill/04','减少受到的直接伤害'], ['reduction','skill/04','降低受到的伤害比例'],
    ['speed','pack/phoenix','缩短行动间隔'],
  ];
  for (const [key, icon, detail] of effects) {
    if (p[key]) add(traitNames[key]+' +'+p[key],icon,detail);
  }
  return rows;
}

function row({name,icon,detail}: Entry) {
  return '<li>'+pic(icon)+'<div><b>'+safe(name)+'</b><span>'+safe(detail)+'</span></div></li>';
}
function combat(p: Player) {
  const rows = effectRows(p);
  return `<div class="bp-combat">
    <div class="bp-show"><h2>${safe(p.name)}</h2>
      <div class="bp-plinth">${portrait(p.look ?? presetLook(p.outfit),null,p.display?.worn.flight)}</div>
      <strong>战力 ${p.display?.power ?? '—'}</strong>
      <div class="bp-gear"><h3>装备展示</h3>${gear(p).map(g =>
        '<figure>'+(g.name ? prizeIcon(g.icon) : '<i>'+g.label+'</i>')+'<figcaption>'+safe(g.name || '未装备')+'</figcaption></figure>').join('')}</div>
    </div>
    <section><h3>当前 Buff 状态</h3>
      <ul>${rows.map(row).join('') || '<li class="bp-empty">暂无状态效果</li>'}</ul>
      <footer>生命 ${p.hp}/${p.maxHp}　体力 ${p.stamina}/${p.maxStamina}　怒气 ${p.rage}%</footer>
    </section>
  </div>`;
}

const statIcons = [
  'M4 19L11 12L8 9L11 6L18 1L23 1L23 6L17 13L14 16L11 13L5 21Z',
  'M12 1L22 5V12Q21 18 12 23Q3 18 2 12V5Z',
  'M2 19L3 8Q10 7 22 2Q20 9 9 11L18 10Q16 15 8 15L13 16Q12 20 2 19Z',
  'M12 1L15 8L23 9L17 15L18 23L12 19L5 23L7 15L1 9L9 8Z',
  'M12 22L3 13C-4 3 8 -1 12 6C16 -1 28 3 21 13Z',
  'M10 1H21L14 9H20L6 23L10 13H4Z',
  'M12 1L15 8L23 5L18 13L22 21L14 17L7 23L8 15L1 12L8 9Z',
  'M7 2Q12 10 17 2L23 7L19 12L17 10L18 22H6L7 10L5 12L1 7Z',
];

function info(p: Player) {
  const level = p.display?.level ?? 1;
  const xp = p.display?.xp ?? 0;
  const attributes = {攻击:p.attack, 防御:p.defense, 敏捷:p.agility, 幸运:p.luck,
    生命:p.maxHp, 体力:p.maxStamina, 伤害:p.display?.baseDamage??p.damage, 护甲:p.armor};
  const boxes = slotKeys.map(slot => {
    const item = accessories.find(a=>a.id === p.display?.worn[slot]);
    return '<div class="bp-slot">'+(item ? pic('pack/'+item.id) : '')+
      '<span>'+safe(item?.name ?? slots[slot])+'</span></div>';
  });
  return `<div class="bp-info">
    <div class="bp-equipped">
      <h2>${safe(p.name)} ${levelBadge(level)}</h2>
      <div class="bp-halo">${portrait(p.look ?? presetLook(p.outfit),null,p.display?.worn.flight)}</div>
      <strong>战力 ${p.display?.power ?? '—'}</strong>
      ${boxes.join('')}
    </div>
    <div class="bp-sheet">
      <section><h3>信息</h3>
        <dl><dt>武器</dt><dd>${safe(gear(p)[0]!.name ?? '—')} +${p.weaponLevel ?? 0}</dd>
        <dt>宠物</dt><dd>${safe(gear(p)[2]!.name ?? '未出战')}</dd>
        <dt>ID</dt><dd title="${safe(p.id)}">${safe(p.id)}</dd></dl>
        <div class="bp-xp">经验 ${xpBar(level,xp)}</div>
      </section>
      <section><h3>属性</h3><div class="bp-stats">${Object.entries(attributes).map(([k,v],i) =>
        '<div><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+statIcons[i]+'"/></svg>'+k+'<b>'+(v ?? 0)+'</b></div>').join('')}</div></section>
    </div>
  </div>`;
}

// The HUD compares markup on every sync. Reuse the same SVG gradient IDs
// so an unchanged training sheet keeps keyboard focus.
const trainingSigns = trainingStats.map(trainingIcon);
function trainingDetail(p: Player) {
  const legacy = p.display?.studies.train ?? 0;
  const extra = legacy ? '　·　疾风步法 Lv.'+legacy+'　敏捷 +'+legacy*agilityScale : '';
  if ((p.display?.level ?? 0) < trainingUnlock) {
    return `<p class="bp-empty">角色 ${trainingUnlock} 级开放修炼${extra}</p>`;
  }
  const rows = trainingStats.map((stat,i) => {
    const level = p.display?.training?.[stat] ?? 0;
    return `<li>${trainingSigns[i]}<b>${trainingNames[stat]} ${level}级</b>
      <span>+${trainingBonus(stat,level)}</span></li>`;
  }).join('');
  return `<section class="bp-training">
    <h3>${safe(p.name)}的修炼加成</h3><ul>${rows}</ul>
    <p>${p.duelTempo ? '竞技场按角色总属性换算' : '修炼加成已计入角色属性'}${extra}</p>
  </section>`;
}

function cardDetail(p:Player) {
  const old=p.display?.studies.card??0;
  const extra=old?'　·　守林者卡 防御 +'+old:'';
  if((p.display?.level??0)<cardUnlock) return `<p class="bp-empty">角色 ${cardUnlock} 级开放卡牌${extra}</p>`;
  const cards=p.display?.cards??[];
  if(!cards.length) return `<p class="bp-empty">暂无出战卡牌${extra}</p>`;
  const effects=cardEffects(cards), sets=cardBonuses(cards);
  const main=cards.find(card=>cardById[card.id]!.main);
  const lineup:(EquippedCard|undefined)[]=[main,...cards.filter(c=>c!==main)];
  const slots=Array.from({length:5},(_,i)=>{
    const c=lineup[i], label=i?'副卡':'主卡';
    if(!c) return `<li class="bp-card-empty">${label}</li>`;
    const spec=cardById[c.id]!;
    return `<li data-grade="${c.quality}"><span>${label} · ${cardQualities[c.quality]}</span>
      ${pic(spec.art)}<b>${safe(spec.name)}</b><small>Lv.${c.level}</small></li>`;
  }).join('');
  return `<section class="bp-cards"><h3>${safe(p.name)}的出战卡牌</h3>
    <ul>${slots}</ul><p>${sets.join('　｜　')||'尚未激活套牌效果'}</p>
    <footer>攻击 +${effects.attack}　防御 +${effects.defense}　生命 +${effects.hp}　敏捷 +${effects.agility}　幸运 +${effects.luck}${extra}</footer>
  </section>`;
}

function detail(p: Player, index: number, round:number) {
  const label = profileTabs[index];
  if (label === '卡牌') return cardDetail(p);
  if (label === '修炼') return trainingDetail(p);
  if (label === '宠物') {
    const pet = pets.find(it=>it.id===p.pet);
    if (!pet) return '<p class="bp-empty">未携带宠物</p>';
    const level=p.display?.petLevel ?? 1;
    const clothes=petClothes.find(c=>c.id===p.petClothes);
    const talents=petSkills(pet.id,level,p.petStars??1);
    if(pet.id==='03') {
      const slots=petSlots(level,p.petSlots);
      const rows=slots.map((id,slot)=>{
        const index=sproutForms.findIndex(s=>s.skill===id);
        const skill=sproutForms[index]!;
        const remaining=Math.max(0,(p.petReady?.[id]??0)-p.turns);
        return `<p>${pic(skill.art)}<span><b>${slot+1} · ${skill.name}　${remaining?'冷却 '+remaining+' 回合':'已就绪'}</b>
          <br>${skill.target} · 普攻伤害的 ${sproutPower(skill,level,p.petStars??1)}%
          <br>被动 · ${talents[index]!.description}</span></p>`;
      }).join('');
      return `<section class="bp-detail bp-sprout">${pic(petArt(p))}
        <div><h2>绿芽 · ${sproutForm(level).form}　Lv.${level}　★${p.petStars??1}</h2>
        <b>能量 ${p.petEnergy}/60　${clothes?.name??''}</b>${rows||'<p>未携带技能</p>'}</div></section>`;
    }
    const skills=talents.map(s=>
      `<p>${s.name} · ${level>=s.level ? s.description : s.level+' 级解锁'}</p>`).join('');
    return `<section class="bp-detail">${pic(petArt(p))}
      <div><h2>${safe(pet.name)}　Lv.${level}　★${p.petStars ?? 1}</h2>
      <b>能量 ${p.petEnergy}/60　${clothes?.name ?? ''}</b>${skills}</div></section>`;
  }
  if(label==='宝珠') {
    if((p.display?.level??0)<orbUnlock) return '<p class="bp-empty">角色 20 级开放宝珠</p>';
    const legacy=p.display?.studies.jewel??0;
    const rows=(p.orbs??[]).map(({kind,level})=>{
      const spec=orbTypes[kind];
      const cooldown=Math.max(0,(p.orbReady?.[kind]??0)-round);
      return `<div>${orbIcon(kind,level)}<span><b>${spec.name} ${level}级</b><small>${spec.family==='stat'?
        orbStatText({kind,level},'<br>'):cooldown?'冷却 '+cooldown+' 回合':'触发率 '+spec.chance(level)+'%'}</small></span></div>`;
    }).join('');
    return `<section class="bp-orbs">${rows||'<p>暂无镶嵌宝珠</p>'}
      ${legacy?'<p>赤焰宝珠 Lv.'+legacy+' · 攻击 +'+legacy+'</p>':''}</section>`;
  }
  const study = studies.find(s=>s.name===label)!;
  const level = p.display?.studies[study.id] ?? 0;
  const attr = {attack:'攻击', agility:'敏捷', defense:'防御', hp:'生命', luck:'幸运'}[study.attribute];
  return `<section class="bp-detail">${pic('pack/'+study.art)}
    <div><h2>${study.title}</h2><b>${level ? 'Lv.'+level : '未激活'}</b>
    <p>${attr} +${level*study.value}</p></div></section>`;
}

// Read-only view. Its only inputs are the public player snapshot and tab index.
export function profileMarkup(p: Player, tab = -1, round=1) {
  if(p.id.startsWith('bot:')) return '<p class="bp-empty">资料已隐藏</p>';
  const icons = [
    '<path d="M2 2L9 3L27 21L21 27L3 9ZM3 30L1 28L8 21L5 18L8 15L17 24L14 27L11 24ZM18 8L23 3L30 2L29 9L24 14ZM24 15L27 18L24 21L31 28L28 31L21 24L18 27L15 24Z"/>',
    '<path d="M12 2H20Q23 2 23 7Q29 9 29 17V27Q29 30 25 30H7Q3 30 3 27V17Q3 9 9 7Q9 2 12 2ZM12 6H20V5H12ZM9 12V15H23V12ZM8 19V26H24V19ZM11 21H21V24H11Z" fill-rule="evenodd"/>'
  ];
  const button = (title: string, i: number, selected: boolean, icon?: string) =>
    '<button data-profile-tab="'+i+'" aria-pressed="'+selected+'">'+(icon ? '<svg aria-hidden="true" viewBox="0 0 32 32">'+icon+'</svg>' : '')+title+'</button>';
  return `<header>${button('战斗',-1,tab<0,icons[0])}${button('背包',0,tab>=0,icons[1])}
    <button class="bp-close" aria-label="关闭资料">×</button></header>
    ${tab<0 ? combat(p) : '<nav>'+profileTabs.map((name,i)=>button(name,i,tab===i)).join('')+'</nav>'+
      (tab===0 ? info(p) : detail(p,tab,round))}`;
}
