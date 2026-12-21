import type { Profile } from '../assets/scripts/online/progression';
import { owned } from '../assets/scripts/online/market';
import { vipDailyDecay, vipDailyGrowth, vipTrialCards, vipInfo, vipRewards, vipThresholds } from '../assets/scripts/online/vip';
import { vipCrest } from './vip-crest';

type Membership = ReturnType<typeof vipInfo>;
const dateOptions = {
  timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
} as const;
const expiry = new Intl.DateTimeFormat('zh-CN', { ...dateOptions, year: 'numeric' });
const nextDate = new Intl.DateTimeFormat('zh-CN', dateOptions);
const gifts: [keyof ReturnType<typeof vipRewards>, string, string][] = [
  ['sand', '强化石', 'market/sand'],
  ['stones', '进阶石', 'market/stones'],
  ['pollen', '点券', 'market/pollen'],
  ['bossPasses', 'BOSS 战次数', 'market/smith-dragon'],
  ['draws', '钻石扭蛋次数', 'farm/machine'],
  ['diamonds', '钻石', 'market/diamonds'],
];
const art = (path: string) => `<img src="/game-art/${path}.webp" alt="">`;

const jewel = `<svg viewBox="0 0 34 44" width="34" height="44" aria-hidden="true" stroke-linejoin="round">
  <path d="M17 2L32 22L17 42L2 22Z" fill="#ffcd30" stroke="#a83b15" stroke-width="3"/>
  <path d="M17 4L30 22H4Z" fill="#ffffc5"/>
  <path d="M17 9L27 22L17 35L7 22Z" fill="#0f58e0" stroke="#8d361b" stroke-width="2"/>
  <path d="M17 11L26 22H8Z" fill="#3de6ff"/>
  <path d="M17 11V22H8Z" fill="white"/>
  <path d="M17 33V22H26Z" fill="#129af7"/>
  <path d="M17 15L22 22L17 29L12 22Z" fill="#3188f8"/>
</svg>`;

const orbit = `<svg class="vip-orbit" viewBox="0 0 360 210" aria-hidden="true">
  <g fill="none" stroke="#ffdf8b">
    <circle cx="180" cy="109" r="98" opacity=".5"/>
    <circle cx="180" cy="109" r="92" stroke-dasharray="1 7" stroke-width="4" opacity=".65"/>
    <ellipse cx="180" cy="109" rx="175" ry="58" transform="rotate(-13 180 109)" opacity=".6"/>
    <ellipse cx="180" cy="109" rx="175" ry="54" transform="rotate(-15 180 109)" opacity=".25"/>
  </g>
  <path fill="#ffec96" d="M180 1L183 8L192 11L183 14L180 21L177 14L168 11L177 8Z
    M62 39l2 8 7 2-7 2-2 8-2-8-7-2 7-2ZM311 116l3 11 8 3-8 3-3 10-3-10-8-3 8-3Z"/>
  <path fill="#fff" d="M300 17l2 8 7 2-7 2-2 8-2-8-7-2 7-2ZM32 126l3 11 8 3-8 3-3 10-3-10-8-3 8-3Z"/>
  <g fill="#fff0a7">
    <circle cx="122" cy="31" r="3"/><circle cx="21" cy="96" r="2"/><circle cx="102" cy="48" r="2"/>
    <circle cx="48" cy="171" r="4"/><circle cx="281" cy="162" r="2"/><circle cx="330" cy="51" r="4"/>
    <circle cx="273" cy="24" r="2"/><circle cx="35" cy="32" r="2"/><circle cx="340" cy="156" r="2"/>
  </g>
</svg>`;

function membership(info: Membership, p: Profile, cards:typeof vipTrialCards, card=vipTrialCards[0]!): string {
  const { active, level, rank, until, xp, trial, nextDecayAt } = info;
  const title = trial ? `VIP ${level} 体验中` : active ? `VIP ${rank} 已激活` : until ? 'VIP 已到期' : 'VIP 未激活';
  const subtitle = trial ? `${expiry.format(trial.until)} 体验结束（北京时间）` : active ? `${expiry.format(until)} 到期（北京时间）`
    : until || xp ? `已保留 VIP ${rank}，激活后恢复特权` : '激活后可领取每日专属礼包';
  const next = vipThresholds[rank];
  const progress = next ? xp * 100 / next : 100;
  const hint = trial ? (until>trial.until ? `届时恢复 VIP ${rank}，至 ${expiry.format(until)}` : '体验期间保留原成长值，暂停成长')
    : nextDecayAt ? `下次扣减 ${nextDate.format(nextDecayAt)}（北京时间）`
    : next ? `再获 <b>${next - xp}</b> 点成长值升至 <b>VIP ${rank + 1}</b>` : '已达最高等级';
  return `<section class="vip-member">
    <div class="vip-sky">${orbit}${vipCrest(level)}</div>
    <h2>${title}</h2>
    <div class="vip-expiry">${subtitle}</div>
    <div class="vip-growth">
      <div><span>${trial ? '正式 VIP '+rank+' · 成长值' : '成长值'}</span><b>${xp}${next ? ' / ' + next : ''}</b></div>
      <div role="progressbar" aria-label="VIP 成长值" aria-valuemin="0" aria-valuenow="${xp}" aria-valuemax="${next ?? xp}">
        <i style="width:${progress}%"></i>
      </div>
      <p>${hint}</p>
    </div>
    <div class="vip-activate">
      <div class="vip-card">
        ${art(card.art)}
        <div>${cards.length ? `<select data-vip-card aria-label="选择 VIP 体验卡">
          ${cards.map(c=>`<option value="${c.key}" ${c===card?'selected':''}>VIP ${c.level} · ${c.days} 天</option>`).join('')}
        </select>` : 'VIP 体验卡'}
        <small>${active ? '生效期间不可用卡' : cards.length ? '持有 '+owned(p,card.key)+' 张' : '暂无体验卡'}</small></div>
        <button data-vip="card" ${cards.length && !active ? '' : 'disabled'}>使用 1 张</button>
      </div>
      <div class="vip-code">
        <input data-vip-code aria-label="VIP 激活码" placeholder="16 位 VIP 激活码" maxlength="64"
          autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done">
        <button data-vip="redeem">${active ? '续期' : '激活'}</button>
      </div>
      <output data-vip-message role="status"></output>
    </div>
  </section>`;
}

function rewards(info: Membership, preview?: number, trialLevel?: number): string {
  const { active, claimed } = info;
  const rank=info.level || info.rank;
  const selected = preview && Number.isInteger(preview) && preview > 0 && preview <= vipThresholds.length ? preview : (trialLevel??rank);
  const items = vipRewards(selected);
  const current = rank === selected;
  const trialPreview = selected===trialLevel;
  const condition = trialPreview ? '体验可享' : current && active ? '当前等级'
    : selected === 1 || current ? '激活即享' : `累计 ${vipThresholds[selected - 1]} 点成长值解锁`;
  const claim = !claimed && trialPreview ? '体验后领取' : claimed ? '今日已领取' : active ? '领取礼包' : '激活后领取';
  return `<section class="vip-rewards">
    <header>${vipCrest(selected)}<h2>VIP ${selected} 每日礼包</h2><span>${condition}</span></header>
    <div class="vip-tiers" role="group" aria-label="预览各等级礼包">
      ${vipThresholds.map((threshold, i) => `<button data-vip="${i + 1}" aria-pressed="${selected === i + 1}"
        aria-current="${active && rank === i + 1}" title="VIP ${i + 1} · ${threshold} 点成长值">VIP ${i + 1}</button>`).join('')}
    </div>
    <div class="vip-loot">
      ${gifts.map(([key, name, path]) => `<div><span>${art(path)}<b>×${items[key]}</b></span>${name}</div>`).join('')}
    </div>
    <div class="vip-claim">
      <p>每日限领一次，北京时间 0 点重置</p>
      ${current || trialPreview ? `<button data-vip="claim" ${active && !claimed ? '' : 'disabled'}>${claim}</button>`
        : `<button data-vip="${rank}">返回 VIP ${rank}</button>`}
    </div>
  </section>`;
}

function growth({ battles, pvp, pve, trial }: Membership): string {
  return `<section class="vip-rules">
    <header>${art('ui/hourglass')}<h2>成长规则</h2><span>${trial?'体验期间不计成长，续期后按正式等级成长':`今日有效对局　PVP ${pvp} 局　PVE ${pve} 局`}</span></header>
    <div class="vip-daily"><b>每日成长</b><strong>+${vipDailyGrowth}</strong>零点计入。正式 VIP 到期每满 24 小时扣 ${vipDailyDecay} 点，降至 VIP 1 停止。</div>
    <div class="vip-matches"><b>对局成长</b>
      ${[1, 3, 5].map(n => `<span class="${battles >= n ? 'earned' : ''}">${battles >= n ? '✓ ' : ''}${n} 局 <strong>+${n === 5 ? 4 : 3}</strong></span>`).join('')}
    </div>
    <p>PVP 和 PVE 合并计算，每日最多 +10。竞技教学赛和中途退出不计入。</p>
  </section>`;
}

export function vipPanel(p: Profile, preview?: number, now?: number, card?: string): string {
  const info = vipInfo(p, now);
  const cards=vipTrialCards.filter(card=>owned(p,card.key)>0);
  const chosen=cards.find(c=>c.key===card) ?? cards[0];
  return `<div class="vip-window">
    <h1><span>${jewel} VIP 特权 ${jewel}</span></h1>
    <button data-vip="close" aria-label="关闭">${art('ui/close')}</button>
    ${membership(info, p, cards, chosen)}
    <div class="vip-parchment">${rewards(info, preview, info.active?undefined:chosen?.level)}${growth(info)}</div>
  </div>`;
}
