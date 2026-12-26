import { vipNameStyle, vipMark } from './vip-effects';
import { vipInfo } from '../assets/scripts/online/vip';
import { vipCrest } from './vip-crest';
import { accessories as rewardAccessories } from '../assets/scripts/online/pack';
import { goods as rewardGoods } from './catalog';
import { visibleLook } from '../assets/scripts/online/suits';
import { petArt } from './pet-art';
import { petMotion } from './pet-motion';
import { fashionGlow, smithGilded } from '../assets/scripts/online/smith';
import { getDuelMap } from '../assets/scripts/online/duel-maps';
import { guardArt } from '../assets/scripts/online/meadow';
import { tile } from './skill-art';
import { weaponKey } from './weapon-forms';
import { levelBadge, xpBar } from './level';
import { qualityColors, deerRelics } from '../assets/scripts/online/progression-data';
import { requiredLevel, sceneKey, stageOrder, stageNumber, dungeonModes, type Stage, dungeonFor, encounterArt, routeDifficulty, bossStage } from '../assets/scripts/online/arena-data';
import type { DropPreview } from '../assets/scripts/online/protocol';
import { questButton } from './quests';
import { defaultLook, starterSets } from '../assets/scripts/online/look';
import { type Dungeon, dungeons } from '../assets/scripts/online/arena';
import { canEnter, clearRecord, stats, weapons, weaponForm } from '../assets/scripts/online/progression';
import { difficultyNames, tactics, type Snapshot, type Selection, type Room, type Seat } from '../assets/scripts/online/protocol';
import { avatarHtml } from './avatar';
import { roomCrown } from './room-crown';
import { profileHalo } from './weapon-halo';
import { useMaplePainting } from './maple-visual';
import { townLife } from './town-life';

export const safe = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const playerName = (name:string, level?:number) =>
  level ? `<span class="vip-name" style="${vipNameStyle(level)}">${safe(name)}</span>` : safe(name);
export const playerLabel = (name:string, level?:number) =>
  level ? `<span class="vip-label" title="${safe(name)}">${vipMark(level)}${playerName(name,level)}</span>` : safe(name);
export const art = (name: string) => '/game-art/' + name + '.webp';
export const pic = (name: string, cls = '') => `<img class="${cls}" draggable="false" src="${art(name)}" alt="">`;
export const button = (go: string, title: string, kind = '') =>
  `<button type="button" class="wood ${kind}" data-go="${go}">${title}</button>`;
export const getDungeon = dungeonFor;
export const duelModeName = (size:number) => size ? `${size} 对 ${size}` : '自由组队';
export const number = (d: Dungeon) => d.art;
const banner = (text: string) => `<h1 class="banner"><span>✦</span>${text}<span>✦</span></h1>`;
const back = (go: string) =>
  `<button data-go="${go}" class="back-btn" aria-label="返回">${pic('ui/back')}</button>`;
const stars = (count: number) =>
  `<span class="medals">${[1, 2, 3].map((i) => pic('ui/star', i > count ? 'off' : '')).join('')}</span>`;
// The old easy meadow checkpoint remains resumable, but is not a new route option.
export const legacyMeadow = (s:Selection) => s.dungeon==='first-seed' && s.stage===2 && (s.difficulty??'easy')==='easy';
export const roomStageName = (s:Selection) => legacyMeadow(s)?'露风草甸':getDungeon(s.dungeon,s.difficulty).stages[s.stage-1]!;
const stageTitle = (d:Dungeon,n:Stage,difficulty=d.variant) =>
  '第'+'一二三四'[stageNumber({dungeonId:d.id,stage:n,difficulty})-1]+'关 · '+d.stages[n-1];
export const roomStage = (s:Selection) => stageNumber({dungeonId:s.dungeon,stage:s.stage,difficulty:s.difficulty});
const mode = (s:Selection) => legacyMeadow(s)?'简单 · 旧版草甸':difficultyNames[s.difficulty??'easy']+' · 第 '+roomStage(s)+' / '+stageOrder(getDungeon(s.dungeon),s.difficulty).length+' 关';
export const stageArt = (s: Selection & Pick<Room,'duel'|'arena'>, stage: Stage) => {
  const difficulty=s.arena ? routeDifficulty(s.arena) : s.difficulty;
  return s.duel?.mapId ? getDuelMap(s.duel.mapId).sky : sceneKey(getDungeon(s.dungeon,difficulty),stage,difficulty==='hard');
};
export const loadingStage = (r:Room) => r.stage;
const bossArt = (d:Dungeon,stage:Stage) => 'boss/' + encounterArt({dungeonId:d.id,stage,difficulty:d.variant}) + (d.id === 'mushroom-crossing' ? '-night' : '');
function featuredStage(d:Dungeon,stage:Stage) {
  return bossStage({dungeonId:d.id,stage,difficulty:d.variant}) ? stage : stageOrder(d).at(-1)!;
}
export const story: Record<string, string[]> = {
  'mushroom-crossing': ['按圆帽、尖帽、圆帽的顺序装货', '直击菇王，打断重锤保住矿车'],
  'twilight-warden': ['听果铃回声，按叶、月、叶点亮', '打断落枝，破除树皮护盾'],
  'sand-workshop': ['看风向，依次击中三片迎风叶', '平衡沙漏两轮，击败风驼王'],
  'snow-observatory': ['趁灯光未熄，连续点亮两盏冰灯', '先救出两人，再击败霜羽领主'],
  'sky-harbor': ['先松中扣，赶走寄居蟹解开缆绳', '守船六轮，击败风暴鳐王'],
  'dew-gallery': ['移至光板，接力点亮对岸的镜子', '封镜三次，击败琉璃镜狐'],
  'star-tide-court': ['按左、右、右、左重奏钟声', '清除回声灵，破除双封印，平息逆潮'],
};
export const goal = (d: Dungeon, n: Stage) => d.goals?.[n-1] ?? story[d.id]?.[n - 1] ?? story[d.rule]?.[n - 1] ?? d.stages[n - 1];
export const genderIcon=(gender:'male'|'female')=>
  `<span role="img" class="gender-mark ${gender}" aria-label="${starterSets[gender].label}">${gender==='male'?'♂':'♀'}</span>`;
function chooseCharacter() {
  const cards = (['male','female'] as const).map(gender => {
    const { label } = starterSets[gender];
    return `<label class="newcomer ${gender}">
      <input type="radio" name="gender" value="${gender}" required aria-label="${label}角色">
      <span class="newcomer-card">
        ${avatarHtml(defaultLook(gender))}
        <span><strong>${genderIcon(gender)}</strong><small>${label}角色</small></span>
        <i aria-hidden="true"></i>
      </span>
    </label>`;
  });
  return `<fieldset class="choose-character">
    <legend>选择角色性别</legend>
    <div>${cards.join('')}</div>
    <p>${pic('weapon/16-01')}赠送两把武器、新手装和晨星军衔</p>
  </fieldset>`;
}

function skyParty() {
  return `<div class="island-sky" aria-hidden="true"></div>
  <div class="sky-party" aria-hidden="true">
    <svg class="cloud-boat" viewBox="0 0 157 130">
      <defs>
        <linearGradient id="sail-glow" x2=".2" y2="1"><stop stop-color="#fffacd"/><stop offset=".6" stop-color="#ffbf61"/><stop offset="1" stop-color="#e47b43"/></linearGradient>
        <linearGradient id="sail-red" x2="0" y2="1"><stop stop-color="#ffb198"/><stop offset=".4" stop-color="#f96553"/><stop offset="1" stop-color="#b04354"/></linearGradient>
      </defs>
      <g stroke="#8d5152" stroke-width="2" fill="none">
        <path d="M34 48L54 100M68 48L70 101M104 45L91 100M133 43L104 98"/>
        <path d="M28 41L4 20L10 47L3 66L31 55Z" fill="#2e9baf"/>
        <ellipse cx="86" cy="41" rx="64" ry="36" fill="url(#sail-glow)"/>
        <path d="M66 7Q26 39 66 75L79 77Q52 41 79 5ZM102 6Q138 41 102 76L117 72Q155 39 117 10Z" fill="url(#sail-red)"/>
        <path d="M37 34Q43 20 61 17M79 15L93 14" stroke="#fffee0" stroke-width="5" stroke-linecap="round"/>
        <path d="M86 19Q87 37 98 37Q87 39 86 56Q84 40 72 37Q84 35 86 19Z" fill="#fffed4" stroke="#ed9b42"/>
        <path d="M37 89L55 94L62 82L91 82L95 93L125 87Q99 128 54 112Z" fill="#995039"/>
        <path d="M42 94Q92 107 120 92" stroke="#ffd165" stroke-width="5"/>
        <path d="M47 101Q77 107 111 100Q84 128 54 112Z" fill="#3596b0"/>
      </g>
    </svg>
    <div class="glints">${Array.from({length:18},(_,i)=>`<i style="--u:${i*137%750}px;--v:${i*89%470}px;animation-delay:-${i*.67}s"></i>`).join('')}</div>
    <canvas class="companions" width="800" height="560"></canvas>
    <div class="breeze">${Array.from({length:22},(_,i)=>`<i style="left:${i*101%1440-240}px;animation-duration:${7+i%5*1.6}s;animation-delay:-${i*1.71}s"></i>`).join('')}</div>
  </div>`;
}

export function entrance(register: boolean, invite: string) {
  return `<div class="entrance${register?' making':''}">
    ${skyParty()}
    <img src="${art('logo')}" alt="星轨序章" class="brand">

    <form class="paper passport${register ? ' creating' : ''}" id="account">
      <div class="garden-title"><i aria-hidden="true"></i>${invite ? '加入房间 ' + invite : '浮岛营地'}<i aria-hidden="true"></i></div>
      <div class="account-tabs">
        <button type="button" data-go="login" class="${register ? '' : 'active'}">账号登录</button>
        <button type="button" data-go="register" class="${register ? 'active' : ''}">创建角色</button>
      </div>
      ${register ? chooseCharacter() : ''}
      <label><span class="field-name">登录账号</span><input required name="name" maxlength="12" autocomplete="username" placeholder="输入登录账号" autocapitalize="off" spellcheck="false"></label>
      ${register ? '<label><span class="field-name">角色昵称</span><input required name="nickname" maxlength="12" autocomplete="nickname" placeholder="其他玩家看到的名字" spellcheck="false"></label>' : ''}
      <label><span class="field-name">密码</span><input required name="password" type="password" autocomplete="${register ? 'new' : 'current'}-password" minlength="6" maxlength="128" placeholder="${register ? '设置至少 6 位密码' : '输入密码'}"></label>
      ${register ? '' : `<label class="remember-login"><input type="checkbox" name="remember">
        <span>记住密码</span><small>仅限私人设备 · 30 天</small></label>`}
      <button class="wood enter-btn">${register ? '创建并进入' : '进入游戏'}</button>
      <div class="footnote"><i></i> ${register ? '使用登录账号进入游戏，昵称可以修改' : '角色进度保存在本服'}</div>
    </form>
    <a href="/legacy.html" class="legacy">旧版单机</a>
    <button class="screen-btn" title="全屏" aria-label="全屏" data-go="fullscreen">⛶</button>
  </div>`;
}

export function town(state: Snapshot) {
  const p = state.profile, gild=smithGilded(p);
  const marker = (go: string, name: string, x: number, y: number, active = false) =>
    `<button data-go="${go}" class="place ${active ? 'featured' : ''}" style="left:${x}px;top:${y}px">${active ? pic('ui/pointer') : ''}<b>${name}</b></button>`;
  const counter = (icon: string, n: number, label: string, go: string) =>
    `<button class="currency" data-go="${go}" title="${label}">${pic('market/' + icon)}<span>${n.toLocaleString('en-US')}</span><i>+</i></button>`;
  const dock = [
    ['shop', '商城'],
    ['bag', '背包'],
    ['pet', '宠物'],
    ['collection', '图鉴'],
    ['forge', '铁匠铺'],
    ['friends', '好友'],
    ['quests', '任务'],
  ];
  const vip=vipInfo(p,state.serverTime);
  return `<div class="town">
    ${townLife}
    <button class="identity" data-go="profile" aria-label="查看个人资料"><div class="face">${avatarHtml(visibleLook(p),'face')}${levelBadge(p.level)}</div>
      <div class="identity-name">${vipMark(vip.level)}<b title="${safe(p.name)}">${playerName(p.name,vip.level)}</b></div>${xpBar(p.level,p.xp)}
      <strong>战力 ${stats(p).power}</strong></button>
    <div class="balances">${counter('gold', p.gold, '金币', 'shop')}${counter('pollen', p.pollen, '点券', 'wallet:pollen')}${counter('diamonds', p.diamonds, '钻石', 'wallet:diamonds')}</div>
    <nav class="town-links">
      <button class="vip" data-go="vip" aria-label="VIP 特权${vip.active&&!vip.claimed?'，奖励可领取':''}">
        ${vipCrest(0)}<b>特权</b>${vip.active&&!vip.claimed?'<i></i>':''}</button>
      <button data-go="events" aria-label="活动">${pic('market/gift')}<b>活动</b></button>
      <button data-go="mail" aria-label="邮箱">${pic('market/mail')}<b>邮箱</b><span data-unread hidden></span></button>
    </nav>
    <button class="settings" aria-label="设置" data-go="settings">${pic('ui/settings')}</button>
    ${marker('shop', '商城', 259, 156)}${marker('forge', '铁匠铺', 176, 305)}${marker('adventure', '冒险大厅', 640, 179, true)}
    ${marker('pvp', '竞技场', 966, 135)}${marker('farm', '宠物农场', 959, 271)}
    <button class="place hall-pin" aria-label="名人堂" data-go="hall"><i></i><b>名人堂</b></button>
    <div class="plaza-cast">
      <div class="my-weapon" data-gilt="${gild.weapon}">${pic('weapon/'+weaponKey(p.weapon,weaponForm(p.weapons[p.weapon]!)))}</div>
      <button class="your-hero" data-gilt-hat="${gild.hat}" data-plaza="hero" aria-expanded="false" aria-label="角色互动，动作、拍照和背包">${avatarHtml(visibleLook(p),'stand','',useMaplePainting(visibleLook(p))?'maple-letter':'idle',undefined,fashionGlow(p))}</button>
      <button class="plaza-pet" data-go="pet" aria-label="${p.pet?'查看宠物':'选择出战宠物'}">
        ${p.pet?petMotion(p.pet,false,'',p.pets[p.pet]?.level):
          '<svg viewBox="0 0 64 64" aria-hidden="true"><g transform="rotate(-10 32 32)"><ellipse cx="12" cy="27" rx="6" ry="8"/><ellipse cx="25" cy="15" rx="6" ry="9"/><ellipse cx="39" cy="15" rx="6" ry="9"/><ellipse cx="52" cy="27" rx="6" ry="8"/><path d="M15 46 Q32 10 49 46 Q54 63 32 54 Q10 63 15 46"/></g></svg><b>+</b>'}
      </button>
      <nav class="hero-menu" aria-label="角色功能" hidden>
        <button data-plaza="actions" aria-expanded="false"><svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12"/><path d="M10 18Q16 28 22 18M11 12v1M21 12v1"/></svg>动作</button>
        <button data-plaza="camera"><svg viewBox="0 0 32 32"><path d="M11 9l2-4h6l2 4h5q3 0 3 4v11q0 3-3 3H6q-3 0-3-3V13q0-4 3-4z"/><circle cx="16" cy="18" r="5"/></svg>拍照</button>
        <button data-go="bag"><svg viewBox="0 0 32 32"><path d="M6 17Q6 7 16 7T26 17v9H6zM12 7V4h8v3M11 26v-8h10v8M11 13h10"/></svg>背包</button>
      </nav>
      <nav class="stance-menu" aria-label="选择动作" hidden></nav>
    </div>
    <nav class="dock">${dock.map(([go, name]) => go==='quests'?questButton('dock',state.questClaimable):
      `<button data-go="${go}">${pic(go==='shop'||go==='friends'?'market/'+go:'dock/'+go)}<b>${name}</b>${go==='friends'?'<span data-friend-requests hidden></span>':''}</button>`).join('')}</nav>
  </div>`;
}
export function prizeIcon(path:string, cls='') {
  const w=path.startsWith('weapon/') && weapons.find(w=>w.id===path.slice(7,9));
  return w ? `<img class="quality-edge ${cls}" style="--edge:${qualityColors[w.quality]}" src="${art(path)}" alt="${w.quality}">` : pic(path,cls);
}
// Match by catalog key. A gem and a ring can share an icon but have different effects.
export function prizeDetails(prize:DropPreview) {
  const item=prize.key && rewardGoods(prize.key) || undefined;
  const grade=item?.quality??'普通';
  const part=rewardAccessories.find(a=>'accessory:'+a.id===prize.key);
  const values=part?.bonus??(item?.weapon?{
    damage:item.weapon.damage,attack:item.weapon.base[0],defense:item.weapon.base[1],
    agility:item.weapon.base[2],luck:item.weapon.base[3]
  }:undefined);
  const titles:Record<string,string>={damage:'伤害',hp:'生命',attack:'攻击',defense:'防御',agility:'敏捷',luck:'幸运'};
  const stats=Object.entries(values??{}).map(([key,n])=>
    `<span>${titles[key]} <b>+${n}</b></span>`).join('');
  return `<section class="loot-info"><header><i style="--grade:${qualityColors[grade]}">${pic(prize.art)}</i>
    <div><h3>${safe(prize.name)} ×${prize.count}</h3>
    <strong>${safe(grade)}　·　${safe(item?.category||'首领掉落')}</strong></div></header>
    <p>${safe(item?.description||'挑战副本首领时有机会获得。')}</p>
    ${stats?'<div class="loot-values">'+stats+'</div>':''}</section>`;
}
// A reordered reward keeps its original response index for the detail dialog.
export function prizeList(groups:DropPreview[][], dungeon?:string) {
  const boss=groups[1]!.map((prize,index)=>({prize,index,featured:
    dungeon==='first-seed' && deerRelics.some(key=>key===prize.key)}));
  if(dungeon==='first-seed') boss.sort((a,b)=>Number(b.featured)-Number(a.featured));
  return `<button type="button" class="loot-page" data-slide="-1" aria-label="上一组奖励">‹</button>
    <div class="prize-scroll" aria-label="首领掉落">${boss.map(({prize,index,featured})=>{
      const name=safe(prize.name);
      return `<button type="button" data-prize="${index}" aria-haspopup="dialog" class="preview-loot ${featured?'seed-treasure':prize.rare?'special':''}" title="${name} ×${prize.count}">
        ${prizeIcon(prize.art)}${prize.count>1?'<b>×'+prize.count+'</b>':''}
        <span>${name}</span></button>`;
    }).join('')}</div>
    <button type="button" class="loot-page" data-slide="1" aria-label="下一组奖励">›</button>`;
}
// The canal's emblem is also used in party preparation. No enemy to target here.
const morningDew = `<svg class="seed-dew" aria-hidden="true" viewBox="0 0 160 150">
  <defs>
    <linearGradient id="dew-gold" x2=".2" y2="1"><stop stop-color="#fffbc5"/><stop offset=".38" stop-color="#ffe569"/><stop offset=".7" stop-color="#df8210"/><stop offset="1" stop-color="#fff797"/></linearGradient>
    <radialGradient id="dew-jewel" cy=".77" r=".76"><stop stop-color="#dbffff"/><stop offset=".3" stop-color="#46f5ff"/><stop offset=".65" stop-color="#007ccb"/><stop offset=".9" stop-color="#38dafe"/><stop offset="1" stop-color="#c8fffc"/></radialGradient>
    <linearGradient id="dew-leaf" x1="0" y1=".5" x2="1" y2=".3"><stop stop-color="#e1ff61"/><stop offset=".55" stop-color="#5ab730"/><stop offset="1" stop-color="#067866"/></linearGradient>
    <g id="dew-petal" stroke-linejoin="round">
      <path d="M80 129C42 145 22 127 6 91Q67 78 80 129Z" fill="url(#dew-leaf)" stroke="#6f4814" stroke-width="5"/>
      <path d="M80 129C42 145 22 127 6 91Q67 78 80 129ZM80 129Q48 112 20 99" fill="none" stroke="url(#dew-gold)" stroke-width="3"/>
    </g>
  </defs>
  <path d="M80 10C70 37 37 61 39 86C44 141 119 137 121 86C123 62 90 36 80 10Z" fill="url(#dew-jewel)" stroke="#713515" stroke-width="10"/>
  <path d="M80 10C70 37 37 61 39 86C44 141 119 137 121 86C123 62 90 36 80 10Z" fill="none" stroke="url(#dew-gold)" stroke-width="7"/>
  <path d="M78 34C54 62 43 78 52 86Q60 90 63 73Z" fill="white" opacity=".84"/>
  <circle cx="94" cy="95" r="6" fill="white"/>
  <use href="#dew-petal"/><use href="#dew-petal" transform="translate(160) scale(-1 1)"/>
  <path fill="#fffcc1" stroke="#ed990a" stroke-width="2" d="M80 105L87 121L103 126L87 132L80 148L73 132L57 126L73 121ZM118 26L123 39L137 44L123 49L118 62L113 49L100 44L113 39Z"/>
</svg>`;
function seedPicture(stage:Stage) {
  return stage===1 ? pic(guardArt('acorn'),'seed-guard')+pic(guardArt('berry'),'seed-scout')
    : stage===2 ? morningDew : pic('boss/01','seed-deer');
}
function seedHero(d:Dungeon,s:Selection,min:number) {
  const stage=s.stage;
  const lore=stage===1 ? d.story
    : stage===2 ? '水渠干涸，铃兰沉睡。首发打两侧水闸引来晨露，或打中央月印，守护花灯直到天亮。'
    : '花冠上的金叶一片片落下，鹿王举起花杖。只有唤醒星种，才能让温室重回春天。';
  return `<div class="atlas-hero seed-cover" style="background-image:url(${art(stageArt(s,stage))})">
    ${seedPicture(stage)}<strong>${min} 级开启　·　首领 ${d.boss}</strong>
    <h2>${d.name}</h2><div>${lore}</div></div>`;
}
export function routeGuide(r:Room) {
  const d=getDungeon(r.dungeon,r.difficulty);
  const legacy=legacyMeadow(r);
  const hints=[
    r.difficulty==='normal'?'清理两波守卫。先打能威胁全队的葵冠长，再处理近身的橡盔卫。':'清理两波守卫后，让主弹落进金色土床，播下星种。',
    '打闸引露，耐久低时打中央修渠。首发打中央改走守夜，给双灯添火撑过 4 轮。',
    '走出藤圈，击破藤心。鹿王举杖蓄力时，集中火力打断「万花齐放」。',
  ];
  return (legacy?[2 as const]:stageOrder(d,r.difficulty)).map(n=>{
    const tip=legacy?'击退三波守卫，再前往金叶温室。':hints[n-1];
    return `<article ${r.stage===n?'aria-current="step"':''}>
      ${pic(stageArt(r,n))}<div><b>${legacy?roomStageName(r):stageTitle(d,n,r.difficulty)}</b>
      <span>${safe(tip??'')}</span></div></article>`;
  }).join('');
}
export function atlas(state: Snapshot, s: Selection) {
  const p = state.profile,
    d = getDungeon(s.dungeon,s.difficulty),
    difficulty = s.difficulty ?? 'easy';
  const cards = dungeons.map(e=>{
    const modes=dungeonModes(e);
    const selectedMode=modes.includes(difficulty)?difficulty:modes[0]!;
    const open=canEnter(p,e.id,selectedMode);
    const image = Number(e.art)>8 ? 'map/'+e.art : 'stage/'+e.art+'-1';
    return `<button data-go="select:${e.id}" class="route ${e.id===d.id?'chosen':''}" aria-pressed="${e.id===d.id}">
      <img loading="lazy" src="${art(image)}" class="route-art" alt="">
      <b>${e.art}</b><span>${e.name}<small>${requiredLevel(e,selectedMode)} 级开启</small></span>
      ${open ? (clearRecord(p,e.id,selectedMode) ? pic('ui/check') : '') : pic('ui/lock')}</button>`;
  }).join('');
  const list = state.rooms.filter((room) => room.dungeon === d.id);
  const rooms = list
    .map(
      (
        r,
      ) => `<button class="roomline" data-go="join:${r.code}"><span><b>${playerLabel(r.host,r.hostVipLevel)}　${r.code}</b><small>${mode(r)}</small></span>
      ${r.locked ? pic('ui/lock') : ''} ${r.count}/4　›</button>`,
    )
    .join('');
  const min = requiredLevel(d,difficulty);
  const seed=d.id==='first-seed';
  const previewStage=featuredStage(d,s.stage);
  const previewName=d.variant==='hard' && previewStage===3?'月翎枭王':d.boss;

  return `<section class="map-view atlas">
    ${back('back')}${banner(state.room ? '切换副本' : '远征手册')}
    ${questButton('route',state.questClaimable)}
    <div class="routes">${cards}</div>
    <div class="paper chapter">
      <section class="chapter-info${seed?' seed-atlas':''}">
        ${seed?seedHero(d,s,min):`<div class="atlas-hero" style="background-image:url(${art(stageArt(s,previewStage))})">
          ${pic(bossArt(d,previewStage))}<h2>${d.name}</h2>
          <strong>${min} 级　·　${previewName}</strong>
          <div>${d.story}</div>
        </div>`}
        <div class="prize-preview" data-drops="${d.id}">正在读取首领掉落…</div>
        <div class="difficulty" aria-label="选择难度">${dungeonModes(d).map(key =>
          `<button data-go="difficulty:${key}" aria-pressed="${difficulty===key}">${difficultyNames[key]}${!canEnter(p,d.id,key) ? pic('ui/lock') : ''}</button>`).join('')}</div>
        <div class="route-options"><b>关卡预览</b>
          <button type="button" data-go="boss" title="选择次数、点券或钻石直达首领关">Boss 战 ›</button>
        </div>
        <div class="atlas-stages">${stageOrder(d,difficulty)
          .map(
            (n) => `<button class="stage-line ${s.stage === n ? 'chosen' : ''}" data-go="stage:${n}" aria-pressed="${s.stage===n}">
          ${pic(stageArt(s,n))}<b>${stageTitle(d,n,difficulty)}</b></button>`,
          )
          .join('')}
        </div>
      </section>
      <section class="chapter-rooms">
        ${
          state.room
            ? `<h2>队伍整备</h2><div class="empty">${pic('pet/01')}换图会取消所有队员的准备状态</div>`
            : `<h2>同副本房间 <small>${list.length} 间</small></h2>
          <div class="listings">${rooms || `<div class="empty">${pic('pet/02')}还没有队伍，快来当房主吧</div>`}</div>
          ${button('join', '输入房间号', 'cream')}${button('quick', '快速加入', 'teal')}`
        }
      </section>
    </div>
    <div class="map-actions">${state.room ? button('map', '确认换图') : button('create', '创建房间')}</div></section>`;
}
export const roomChat=`<button type="button" class="room-chat" data-go="chat" aria-haspopup="dialog" aria-label="打开房间聊天" aria-keyshortcuts="Enter">
        ${pic('market/chat')}<sup class="sc-badge" data-room-unread hidden></sup><b>房间</b><span>点击输入消息…</span></button>`;
export function team(s: Snapshot) {
  const r = s.room!,
    d = getDungeon(r.dungeon,r.difficulty),
    owner = r.owner === s.self,
    me = r.seats.find((x) => x.id === s.self)!;
  const member = (i: number, m?: Seat) => {
    if (!m) return `<button class="space" data-go="invite"><b>＋</b>邀请队友</button>`;
    const host=r.owner===m.id;
    const status=!m.online ? '离线' : !m.eligible ? '未解锁' : host ? '' : m.ready ? '已准备' : '整备中';
    return `<div class="space occupied">
      <div class="seat-name">${levelBadge(m.level)}${vipMark(m.vipLevel)}<strong title="${safe(m.name)}">${playerName(m.name,m.vipLevel)}</strong>${m.gender ? genderIcon(m.gender) : ''}</div>
      ${host ? roomCrown : ''}
      ${status ? `<span data-skin="${m.bubble ?? ''}" class="${m.ready && m.online && m.eligible ? 'ready' : ''}">${status}</span>` : ''}
      ${profileHalo(m)}${avatarHtml(m.look, 'stand', 'member seat-' + i,'idle',undefined,m.fashionGlow)}${m.pet ? pic(petArt(m), 'sidekick pet-' + m.pet) : ''}${prizeIcon('weapon/' + weaponKey(m.weapon, m.form), 'gear')}
      <div class="room-speech" data-room-speaker="${safe(m.id)}" data-skin="${m.bubble ?? ''}" role="status" hidden><span></span></div>
      ${owner && m.id !== s.self ? `<button data-go="manage:${m.id}">管理</button>` : ''}</div>`;
  };
  return `<section class="map-view expedition">${back('askleave')}<b class="room-mode">${r.solo ? "邀请房" : "公开房"}　${r.seats.length} / 4</b>${banner('房间号　' + r.code)}
    ${r.result ? '<button class="room-receipt" data-go="receipt">上局战果 ›</button>' : ''}
    <div class="lock-room">${button('guide', '攻略与掉落', 'cream')}${owner ? button('password', r.locked ? '更改密码' : '设定密码', 'cream') : ''}</div>
    <div class="seats">${[0, 1, 2, 3].map((i) => member(i, r.seats[i])).join('')}</div>
    <div class="paper prep"><div class="cover${d.id==='first-seed'?' seed-cover':''}" style="background-image:url(${art(stageArt(r,r.stage))})">
      ${d.id==='first-seed'?seedPicture(legacyMeadow(r)?1:r.stage):pic(bossArt(d,featuredStage(d,r.stage)))}<h2>${d.name}</h2><span>${mode(r)}</span></div>
      <p>${legacyMeadow(r)?roomStageName(r):stageTitle(d,r.stage,r.difficulty)}</p><button data-go="bag" class="equipped">${prizeIcon('weapon/' + weaponKey(me.weapon, me.form)) + weapons.find((w) => w.id === s.profile.weapon)?.name + '　+' + s.profile.weapons[s.profile.weapon]!.level}　换装 ›</button>
      <button class="skill-row" data-go="skills">${me.skills.map(k=>`<span>${k?tile(k):'<i>＋</i>'}${k?tactics[k]:'空位'}</span>`).join('')}　战斗道具 ›</button>
      <nav class="prep-tools">${[['shop','商城'],['bag','背包'],['pet','宠物'],['forge','铁匠铺'],['quests','任务']].map(([go,label])=>
        go==='quests'?questButton('prep',s.questClaimable):`<button data-go="${go}">${pic('dock/'+go)}${label}</button>`).join('')}</nav>
    </div>
    <div class="team-footer">
      ${roomChat}
      ${owner ? button('adventure', '地图选择', 'cream') : ''}${button('room-tools', '功能', 'cream')}${button('signals', '消息', 'cream')}${button('invite', '邀请好友', 'teal')}${owner ? button('start', r.stage===1?'开始游戏':'挑战第 '+roomStage(r)+' 关') : button('ready', me.ready ? '取消准备' : '准备')}</div>
  </section>`;
}

export function arrival(r: Room) {
  const d = getDungeon(r.dungeon,r.difficulty),
    stage = loadingStage(r);
  return `<section class="arrival" style="background-image:url(${art(stageArt(r,stage))})">
    <h1>${r.duel?.mapId?getDuelMap(r.duel.mapId).name:r.duel?'星雪竞技场':d.name+' · '+roomStageName(r)}</h1>
    <p>${r.duel?duelModeName(r.seats.length/2)+' · 实时对战':difficultyNames[r.difficulty ?? 'easy']+' · 第'+'一二三四'[roomStage(r)-1]+'关'}</p><div class="party">${r.seats.map((m, i) => `<div>${avatarHtml(m.look, 'stand', 'ready-' + i,'idle',undefined,m.fashionGlow)}${playerLabel(m.name,m.vipLevel)} ${m.loaded ? '✓' : '…'}</div>`).join('')}</div>
    <strong>正在集结　${r.seats.filter((s) => s.loaded).length} / ${r.seats.length}</strong>${back('askleave')}</section>`;
}
// Give the counter to the move that actually knocked out the last player.
const seedCounters:Record<string,string>={
  '万花齐放':'花杖蓄力时用连发集火，打断全队攻击。',
  '飞枝落印':'先走出落印范围，再瞄准鹿王。',
  '鹿鸣追矢':'追矢会跟随目标，被点名时可用隐身。',
  '藤圈':'把主弹打向藤心，鹿王下轮就会休整。',
  '盾叶冲撞':'与橡盔卫拉开距离，别让它靠近。',
  '酸莓飞星':'优先击退莓果哨，阻止追踪弹。',
  '落露':'铃兰使锁定地面，出手前先走出蓝圈。',
  '金铃回响':'先打葵冠长，保护全队免受铃声伤害。',
};
export function result(r: Room, owner: boolean) {
  const a=r.arena!, d=getDungeon(r.dungeon,routeDifficulty(a));
  const scene=art(stageArt(r,a.stage));
  const title=d.name+' · '+(legacyMeadow(r)?roomStageName(r):d.stages[a.stage-1]);
  if(a.status==='won') return `<section class="arrival triumph" role="status" style="background-image:url(${scene})">
    <div class="triumph-title"><b>胜利</b>${r.result ? stars(r.result.stars) : pic('ui/star','trail-star')}
      <small>${title}　·　第 ${stageNumber(a)} 关</small></div>
    ${r.result ? `<div class="prizes">${safe(r.result.reward.split(/ · (?:小关)?翻卡 /)[0]!)}</div>` : ''}
    <div class="laurel-sparks" aria-hidden="true">${Array.from({length:18},(_,i)=>`<i style="--i:${i}"></i>`).join('')}</div>
  </section>`;
  const last=a.seedTrial && a.events.slice().reverse().find(e=>e.kind==='hit' && e.after===0 &&
    a.players.some(p=>p.id===e.target));
  const counter=last && last.text && seedCounters[last.text];
  return `<section class="arrival defeat" style="background-image:url(${scene})">
    <div class="finish-party">${r.seats.map((m,i)=>`<figure>
      ${avatarHtml(m.look,'stand','finish-'+i,'idle',undefined,m.fashionGlow)}<figcaption>${playerLabel(m.name,m.vipLevel)}</figcaption></figure>`).join('')}</div>
    <div class="paper conclusion">${banner('挑战未完成')}
      <h2>${title}　·　第 ${stageNumber(a)} 关</h2>
      <p>${safe(a.message)}　·　${a.round} 回合</p>
      <p>${counter || (owner?'复活可回到房间，整备后重新挑战本关。':'等待房主选择复活或从第一关重开。')}</p>
      <div>${button('leave','离开','cream')}${owner ? button('return','从头重开','teal')+button('revive','复活重试') : ''}</div>
    </div></section>`;
}
