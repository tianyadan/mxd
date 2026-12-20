import { visibleLook } from '../assets/scripts/online/suits';
import { petArt } from './pet-art';
import { petMotion } from './pet-motion';
import { trainingUnlock, trainingDrops } from '../assets/scripts/online/training';
import { bossSupplyPools } from '../assets/scripts/online/market';
import { goods } from './catalog';
import { smithGilded } from '../assets/scripts/online/smith';
import { getDuelMap } from '../assets/scripts/online/duel-maps';
import { guardArt, guardCount, formations, guards } from '../assets/scripts/online/meadow';
import { tile } from './skill-art';
import { weaponKey } from './weapon-forms';
import { levelBadge, xpBar } from './level';
import { qualityColors } from '../assets/scripts/online/progression-data';
import { clearXp } from '../assets/scripts/online/experience';
import { bossPreview } from '../assets/scripts/online/encounter';
import { requiredLevel, sceneKey, stageOrder, type Stage, dungeonFor, encounterArt, routeDifficulty, bossStage } from '../assets/scripts/online/arena-data';
import type { DropPreview } from '../assets/scripts/online/protocol';
import { enemyRatings } from '../assets/scripts/online/combat';
import { questButton } from './quests';
import { defaultLook, starterSets } from '../assets/scripts/online/look';
import { type Dungeon, dungeons } from '../assets/scripts/online/arena';
import { canEnter, clearRecord, stats, weapons, weaponForm, clearGold } from '../assets/scripts/online/progression';
import { difficultyNames, tactics, type Snapshot, type Selection, type Room, type Seat } from '../assets/scripts/online/protocol';
import { avatarHtml } from './avatar';
import { useMaplePainting } from './maple-visual';
import { townLife } from './town-life';

export const safe = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const art = (name: string) => '/game-art/' + name + '.webp';
export const pic = (name: string, cls = '') => `<img class="${cls}" draggable="false" src="${art(name)}" alt="">`;
export const button = (go: string, title: string, kind = '') =>
  `<button type="button" class="wood ${kind}" data-go="${go}">${title}</button>`;
export const getDungeon = dungeonFor;
export const number = (d: Dungeon) => d.art;
const banner = (text: string) => `<h1 class="banner"><span>✦</span>${text}<span>✦</span></h1>`;
const back = (go: string) =>
  `<button data-go="${go}" class="back-btn" aria-label="返回">${pic('ui/back')}</button>`;
const stars = (count: number) =>
  `<span class="medals">${[1, 2, 3].map((i) => pic('ui/star', i > count ? 'off' : '')).join('')}</span>`;
const mode = (s:Selection) => difficultyNames[s.difficulty??'easy']+' · 第 '+s.stage+' / '+stageOrder(getDungeon(s.dungeon),s.difficulty).length+' 关';
export const stageArt = (s: Selection & Pick<Room,'duel'|'arena'>, stage: Stage) => {
  const difficulty=s.arena ? routeDifficulty(s.arena) : s.difficulty;
  return s.duel?.mapId ? getDuelMap(s.duel.mapId).sky : sceneKey(getDungeon(s.dungeon,difficulty),stage,difficulty==='hard');
};
export const loadingStage = (r:Room) => r.stage;
const bossArt = (d:Dungeon,stage:Stage) => 'boss/' + encounterArt({dungeonId:d.id,stage,difficulty:d.variant}) + (d.id === 'mushroom-crossing' ? '-night' : '');
function featuredStage(d:Dungeon,stage:Stage) {
  return bossStage({dungeonId:d.id,stage,difficulty:d.variant}) ? stage : stageOrder(d).at(-1)!;
}
const titleOf = (id: string) => getDungeon(id).name;
export const story: Record<string, string[]> = {
  'first-seed': ['避开芽灵，先近后远播种', '击退三波共 12 名芽灵', '接露破角，避开藤圈，击败鹿王'],
  'mushroom-crossing': ['按圆帽、尖帽、圆帽的顺序装货', '护车到站，击败拦路菇王'],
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
  const done = Object.keys(p.cleared).length;
  const next = dungeons.find((d) => canEnter(p, d.id) && !p.cleared[d.id]);
  return `<div class="town">
    ${townLife}
    <button class="identity" data-go="profile" aria-label="查看个人资料"><div class="face">${avatarHtml(visibleLook(p),'face')}${levelBadge(p.level)}</div>
      <b>${safe(p.name)}</b>${xpBar(p.level,p.xp)}
      <strong>战力 ${stats(p).power}</strong></button>
    <button class="vip" data-go="vip">VIP${p.vipLevel||''}</button>
    <div class="balances">${counter('gold', p.gold, '金币', 'shop')}${counter('pollen', p.pollen, '点券', 'wallet:pollen')}${counter('diamonds', p.diamonds, '钻石', 'wallet:diamonds')}</div>
    <nav class="town-links">
      <button data-go="events" aria-label="活动">${pic('market/gift')}<b>活动</b></button>
      <button data-go="mail" aria-label="邮箱">${pic('market/mail')}<b>邮箱</b><span data-unread hidden></span></button>
    </nav>
    <button class="settings" aria-label="设置" data-go="settings">${pic('ui/settings')}</button>
    ${marker('shop', '商城', 259, 156)}${marker('forge', '铁匠铺', 176, 305)}${marker('adventure', '冒险大厅', 640, 179, true)}
    ${marker('pvp', '竞技场', 966, 135)}${marker('farm', '宠物农场', 959, 271)}
    <button class="place hall-pin" aria-label="名人堂" data-go="hall"><i></i><b>名人堂</b></button>
    <div class="plaza-cast">
      <div class="my-weapon" data-gilt="${gild.weapon}">${pic('weapon/'+weaponKey(p.weapon,weaponForm(p.weapons[p.weapon]!)))}</div>
      <button class="your-hero" data-gilt-body="${gild.body}" data-gilt-hat="${gild.hat}" data-plaza="hero" aria-expanded="false" aria-label="角色互动，动作、拍照和背包">${avatarHtml(visibleLook(p),'stand','',useMaplePainting(visibleLook(p))?'maple-letter':'idle')}</button>
      <button class="plaza-pet" data-go="pet" aria-label="${p.pet?'查看宠物':'选择出战宠物'}">
        ${p.pet?petMotion(p.pet,false,p.pets[p.pet]?.clothes):
          '<svg viewBox="0 0 64 64" aria-hidden="true"><g transform="rotate(-10 32 32)"><ellipse cx="12" cy="27" rx="6" ry="8"/><ellipse cx="25" cy="15" rx="6" ry="9"/><ellipse cx="39" cy="15" rx="6" ry="9"/><ellipse cx="52" cy="27" rx="6" ry="8"/><path d="M15 46 Q32 10 49 46 Q54 63 32 54 Q10 63 15 46"/></g></svg><b>+</b>'}
      </button>
      <nav class="hero-menu" aria-label="角色功能" hidden>
        <button data-plaza="actions" aria-expanded="false"><svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12"/><path d="M10 18Q16 28 22 18M11 12v1M21 12v1"/></svg>动作</button>
        <button data-plaza="camera"><svg viewBox="0 0 32 32"><path d="M11 9l2-4h6l2 4h5q3 0 3 4v11q0 3-3 3H6q-3 0-3-3V13q0-4 3-4z"/><circle cx="16" cy="18" r="5"/></svg>拍照</button>
        <button data-go="bag"><svg viewBox="0 0 32 32"><path d="M6 17Q6 7 16 7T26 17v9H6zM12 7V4h8v3M11 26v-8h10v8M11 13h10"/></svg>背包</button>
      </nav>
      <nav class="stance-menu" aria-label="选择动作" hidden></nav>
    </div>
    <button class="journal" data-go="adventure"><b>冒险进度　${done} / ${dungeons.length}</b><span>${next ? '下一站　' + next.name : done===dungeons.length ? '星树重生，重温冒险' : '提升等级，解锁下一站'}　›</span></button>
    <nav class="dock">${dock.map(([go, name]) => go==='quests'?questButton('dock',state.questClaimable):
      `<button data-go="${go}">${pic(go==='shop'||go==='friends'?'market/'+go:'dock/'+go)}<b>${name}</b>${go==='friends'?'<span data-friend-requests hidden></span>':''}</button>`).join('')}</nav>
  </div>`;
}
export function prizeIcon(path:string, cls='') {
  const w=path.startsWith('weapon/') && weapons.find(w=>w.id===path.slice(7,9));
  return w ? `<img class="quality-edge ${cls}" style="--edge:${qualityColors[w.quality]}" src="${art(path)}" alt="${w.quality}">` : pic(path,cls);
}
export function prizeList(groups:DropPreview[][], group:number, dungeon:string, difficulty:NonNullable<Selection['difficulty']>) {
  const tabs=`<div class="prize-tabs">${['小关 · 翻 1 张','首领 · 翻 2 张','通关补给'].map((name,i)=>
    `<button data-pool="${i}" aria-pressed="${i===group}">${name}</button>`).join('')}</div>`;
  if(group===2) {
    const pools=bossSupplyPools(dungeon,difficulty);
    pools.splice(1,0,{keys:['trainingPotion'],level:trainingUnlock,count:trainingDrops[difficulty]});
    return tabs+`<div class="prize-supplies">${pools.map(({keys,count,level})=>{
      const items=keys.map(key=>goods(key)!);
      const label=keys.length===1?items[0]!.name:keys.length+' 种随机 1 种';
      return `<div title="${items.map(it=>safe(it.name)).join('、')}">
        <strong>${level===1?'通关必得':level+' 级起'} ×${count}</strong>
        <div>${items.map(it=>`<img src="${art(it.art)}" alt="${safe(it.name)}">`).join('')}</div>
        <span>${safe(label)}</span></div>`;
    }).join('')}</div>`;
  }
  return `${tabs}
    <button class="loot-page" data-slide="-1" aria-label="上一组奖励">‹</button>
    <div class="prize-scroll">${groups[group]!.map(prize=>{
      const odds=Number((prize.chance*100).toFixed(3))+'%';
      const name=safe(prize.name);
      return `<div class="preview-loot ${prize.rare?'special':''}" title="${name} ×${prize.count}　每张 ${odds}">
        ${prizeIcon(prize.art)}${prize.count>1?'<b>×'+prize.count+'</b>':''}
        <span>${name}</span><small>${prize.rare?'卓越 · ':''}${odds}</small></div>`;
    }).join('')}</div>
    <button class="loot-page" data-slide="1" aria-label="下一组奖励">›</button>`;
}
export function atlas(state: Snapshot, s: Selection) {
  const p = state.profile,
    d = getDungeon(s.dungeon,s.difficulty),
    difficulty = s.difficulty ?? 'easy',
    can = canEnter(p, d.id, difficulty),
    score = clearRecord(p, d.id, difficulty);
  const cards = dungeons.map(e=>{
    const open=canEnter(p,e.id,difficulty);
    const image = Number(e.art)>8 ? 'map/'+e.art : 'stage/'+e.art+'-1';
    return `<button data-go="select:${e.id}" class="route ${e.id===d.id?'chosen':''}" aria-pressed="${e.id===d.id}">
      <img loading="lazy" src="${art(image)}" class="route-art" alt="">
      <b>${e.art}</b><span>${e.name}<small>${requiredLevel(e,difficulty)} 级开启</small></span>
      ${open ? (clearRecord(p,e.id,difficulty) ? pic('ui/check') : '') : pic('ui/lock')}</button>`;
  }).join('');
  const list = state.rooms.filter((room) => room.dungeon === d.id);
  const rooms = list
    .map(
      (
        r,
      ) => `<button class="roomline" data-go="join:${r.code}"><span><b>${safe(r.host)}　${r.code}</b><small>${mode(r)}</small></span>
      ${r.locked ? pic('ui/lock') : ''} ${r.count}/4　›</button>`,
    )
    .join('');
  const missing = d.requires
    .filter((id) => !p.cleared[id])
    .map(titleOf)
    .join('、');
  const min = requiredLevel(d,difficulty);
  const requirements = p.level<min ? '达到 '+min+' 级开启' : difficulty === 'easy' ? '先通过 '+missing : '先通过本副本'+(difficulty==='hard'?'普通':'简单')+'档';
  const player=stats(p);
  const meadow=d.rule==='first-seed' && s.stage===2;
  const enemy=enemyRatings(d.rule,difficulty,true,d.level);
  const previewStage=featuredStage(d,s.stage);
  const preview=bossPreview(d,difficulty,player,enemy,previewStage);
  const previewName=d.variant==='hard' && previewStage===3?'月翎枭王':d.boss;
  const xp=p.level===70 ? '已满级' : '经验 +'+clearXp(d.level,difficulty).toLocaleString('en-US');
  const reward = (score ? '通关' : '首通') + '　'+xp+'　金币 +'+clearGold(d.level,difficulty,!score);

  return `<section class="map-view atlas">
    ${back('back')}${banner(state.room ? '切换副本' : '远征手册')}
    ${questButton('route',state.questClaimable)}
    <div class="routes">${cards}</div>
    <div class="paper chapter">
      <section class="chapter-info">
        ${meadow?`<div class="atlas-hero atlas-meadow" style="background-image:url(${art(stageArt(s,2))})">
          <h2>${d.stages[1]} <small>${d.distances[1]} 距　·　${formations.length} 波 ${guardCount} 名</small></h2>
          <div>${formations[0]!.map(id=>`<figure>${pic(guardArt(id))}<figcaption>${guards[id].name}</figcaption></figure>`).join('')}</div>
        </div>`:`<div class="atlas-hero" style="background-image:url(${art(stageArt(s,previewStage))})">
          ${pic(bossArt(d,previewStage))}<h2>${d.name}</h2>
          <strong>${min} 级　·　${previewName}${preview.resilient?'　·　高伤减免':''}</strong>
          <div>${d.story}</div>
          <small>单人生命 ${preview.maxHp}　防御 ${enemy.defense??0}　护甲 ${enemy.armor??0}　普攻均伤 ${preview.average}</small>
        </div>`}
        <div class="prize-preview" data-drops="${d.id}" data-mode="${difficulty}">正在读取翻卡奖励…</div>
        <div class="difficulty" aria-label="选择难度">${(['easy','normal','hard'] as const).map(key =>
          `<button data-go="difficulty:${key}" aria-pressed="${difficulty===key}">${difficultyNames[key]}${!canEnter(p,d.id,key) ? pic('ui/lock') : ''}</button>`).join('')}</div>
        <div class="route-options"><b>关卡预览</b><small>依次挑战 · 每关结算后回房</small>
          <button type="button" data-go="boss" title="消耗点券或钻石直达首领关">Boss 战 ›</button>
        </div>
        <div class="atlas-stages">${stageOrder(d)
          .map(
            (n) => `<button class="stage-line ${s.stage === n ? 'chosen' : ''}" data-go="stage:${n}">
          ${pic(stageArt(s,n))}<span><b>${n}　${d.stages[n - 1]}${stageArt(s,n).endsWith('night')?' · 夜班车':''}</b><small>${goal(d, n)}</small></span></button>`,
          )
          .join('')}
        </div>
        <p>${reward}${p.level<min || !can ? '　·　'+requirements : score ? '　最佳 '+score.bestRounds+' 回合 '+stars(score.stars):''}</p>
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
export function team(s: Snapshot) {
  const r = s.room!,
    d = getDungeon(r.dungeon,r.difficulty),
    owner = r.owner === s.self,
    me = r.seats.find((x) => x.id === s.self)!;
  const member = (i: number, m?: Seat) => {
    if (!m) return `<button class="space" data-go="invite"><b>＋</b>邀请队友</button>`;
    const status = !m.online
      ? '离线'
      : !m.eligible
        ? '未解锁'
        : r.owner === m.id
          ? '房主'
          : m.ready
            ? '已准备'
            : '整备中';
    return `<div class="space occupied"><strong>${safe(m.name)}</strong><small>${levelBadge(m.level)}${m.gender ? ' ' + genderIcon(m.gender) : ''}</small><span data-skin="${m.bubble ?? ''}" class="${m.ready ? 'ready' : ''}">${status}</span>
      ${avatarHtml(m.look, 'stand', 'member seat-' + i)}${m.pet ? pic(petArt(m), 'sidekick pet-' + m.pet) : ''}${prizeIcon('weapon/' + weaponKey(m.weapon, m.form), 'gear')}
      ${owner && m.id !== s.self ? `<button data-go="manage:${m.id}">管理</button>` : ''}</div>`;
  };
  return `<section class="map-view expedition">${back('askleave')}<b class="room-mode">${r.solo ? "邀请房" : "公开房"}　${r.seats.length} / 4</b>${banner('房间号　' + r.code)}
    <div class="lock-room">${button('guide', '攻略与掉落', 'cream')}${owner ? button('password', r.locked ? '更改密码' : '设定密码', 'cream') : ''}</div>
    <div class="seats">${[0, 1, 2, 3].map((i) => member(i, r.seats[i])).join('')}</div>
    <div class="paper prep"><div class="cover" style="background-image:url(${art(stageArt(r,r.stage))})">
      ${pic(bossArt(d,featuredStage(d,r.stage)))}<h2>${d.name}</h2><span>${mode(r)}</span></div>
      <p>${goal(d, r.stage)}</p><button data-go="bag" class="equipped">${prizeIcon('weapon/' + weaponKey(me.weapon, me.form)) + weapons.find((w) => w.id === s.profile.weapon)?.name + '　+' + s.profile.weapons[s.profile.weapon]!.level}　换装 ›</button>
      <button class="skill-row" data-go="skills">${me.skills.map(k=>`<span>${k?tile(k):'<i>＋</i>'}${k?tactics[k]:'空位'}</span>`).join('')}　换技 ›</button>
      <nav class="prep-tools">${[['shop','商城'],['bag','背包'],['pet','宠物'],['forge','铁匠铺'],['quests','任务']].map(([go,label])=>
        go==='quests'?questButton('prep',s.questClaimable):`<button data-go="${go}">${pic('dock/'+go)}${label}</button>`).join('')}</nav>
    </div>
    <div class="team-footer"><div class="room-news"><strong>${safe(r.notice || '整备完成后请房主开始游戏')}</strong>
      ${r.result ? `<button data-go="receipt">上局 ${r.result.rounds} 回合 · 查看战果 ›</button>` : '<small>每次行动 10 秒 · 全程 200 回合</small>'}</div>
      ${owner ? button('adventure', '地图选择', 'cream') : ''}${button('room-tools', '功能', 'cream')}${button('signals', '消息', 'cream')}${button('invite', '邀请好友', 'teal')}${owner ? button('start', r.stage===1?'开始游戏':'挑战第 '+r.stage+' 关') : button('ready', me.ready ? '取消准备' : '准备')}</div>
  </section>`;
}

export function arrival(r: Room) {
  const d = getDungeon(r.dungeon,r.difficulty),
    stage = loadingStage(r);
  return `<section class="arrival" style="background-image:url(${art(stageArt(r,stage))})">
    <h1>${r.duel?.mapId?getDuelMap(r.duel.mapId).name:r.duel?'星雪竞技场':d.name+' · '+d.stages[stage - 1]}</h1>
    <p>${r.duel?(r.seats.length===4?'2 对 2':'1 对 1')+' · 实时对战':difficultyNames[r.difficulty ?? 'easy']+' · '+goal(d, stage)}</p><div class="party">${r.seats.map((m, i) => `<div>${avatarHtml(m.look, 'stand', 'ready-' + i)}${safe(m.name)} ${m.loaded ? '✓' : '…'}</div>`).join('')}</div>
    <strong>正在集结　${r.seats.filter((s) => s.loaded).length} / ${r.seats.length}</strong>${back('askleave')}</section>`;
}
export function result(r: Room, owner: boolean) {
  const a=r.arena!, d=getDungeon(r.dungeon,routeDifficulty(a));
  const scene=art(stageArt(r,a.stage));
  const title=d.name+' · '+d.stages[a.stage-1];
  if(a.status==='won') return `<section class="arrival triumph" role="status" style="background-image:url(${scene})">
    <div class="triumph-title"><b>胜利</b>${r.result ? stars(r.result.stars) : pic('ui/star','trail-star')}
      <small>${title}　·　第 ${a.stage} 关</small></div>
    ${r.result ? `<div class="prizes">${safe(r.result.reward.split(/ · (?:小关)?翻卡 /)[0]!)}</div>` : ''}
    <div class="laurel-sparks" aria-hidden="true">${Array.from({length:18},(_,i)=>`<i style="--i:${i}"></i>`).join('')}</div>
  </section>`;
  return `<section class="arrival defeat" style="background-image:url(${scene})">
    <div class="finish-party">${r.seats.map((m,i)=>`<figure>
      ${avatarHtml(m.look,'stand','finish-'+i,'idle')}<figcaption>${safe(m.name)}</figcaption></figure>`).join('')}</div>
    <div class="paper conclusion">${banner('挑战未完成')}
      <h2>${title}　·　第 ${a.stage} 关</h2>
      <p>${safe(a.message)}　·　${a.round} 回合</p>
      <p>${owner?'复活可回到房间，整备后重新挑战本关。':'等待房主选择复活或从第一关重开。'}</p>
      <div>${button('leave','离开','cream')}${owner ? button('return','从头重开','teal')+button('revive','复活重试') : ''}</div>
    </div></section>`;
}
