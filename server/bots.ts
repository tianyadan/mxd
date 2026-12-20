import { randomBytes } from 'node:crypto';
import type { Fighter } from '../assets/scripts/online/arena';
import { weaponForm } from '../assets/scripts/online/progression';
import { normalizeCraterStars } from '../assets/scripts/online/duel-shapes';
import { accessories } from '../assets/scripts/online/pack';
import { traits } from '../assets/scripts/online/combat';
import { genderForSet, isGender, presetLook, type Gender } from '../assets/scripts/online/look';
import { limits, outfits, weapons } from '../assets/scripts/online/progression-data';
import { amount, catalogFor, check, fields } from './catalog';
import { recordHash, type Store } from './store';

export interface Bot {
  id: string;
  name: string;
  gender: Gender;
  outfit: string;
  weapon: string;
  level: number;
  enabled: boolean;
}

const max = 500;
const full = '机器人名额已满，请先移除不需要的机器人';
const unknownBot = '机器人不存在，请刷新后重试';
const newId = () => 'bot:' + randomBytes(16).toString('hex');
const choose = <T>(items: readonly T[], random = Math.random) => items[Math.floor(random() * items.length)]!;

function roster(store: Store, activeOnly = false): Bot[] {
  const where = activeOnly ? 'WHERE enabled=1' : '';
  return store.db.prepare(`SELECT * FROM pvp_bots ${where} ORDER BY rowid DESC`).all().map(row => ({
    id: String(row.id), name: String(row.name), gender: row.gender as Gender,
    outfit: String(row.outfit), weapon: String(row.weapon), level: Number(row.level), enabled: !!row.enabled,
  }));
}

// The random ID doubles as the seed so editing a name or restarting the server
// never rerolls equipment. Only the operator can inspect this loadout.
function equipmentFor(bot: Bot) {
  const seed=recordHash(bot.id);
  return (['ring1','bracelet1'] as const).map((slot,i)=>{
    const fits=accessories.filter(a=>a.fits.includes(slot));
    return fits[parseInt(seed.slice(4*i,4*i+4),16)%fits.length]!;
  });
}

export function adminBots(store: Store) {
  const bots = roster(store);
  const { keyed } = catalogFor(store);
  function item(key: string) {
    const { name, art } = keyed.get(key)!;
    return { name, art };
  }
  return {
    equipment:Object.fromEntries(bots.map(bot=>[bot.id,equipmentFor(bot).map(a=>item('accessory:'+a.id).name)])),
    bots, revision: recordHash(bots), count: bots.filter(b => b.enabled).length, max, maxLevel: limits.level,
    outfits: outfits.map(({ id }) => ({ id, ...item('outfit:' + id), gender: genderForSet(id)! })),
    weapons: weapons.map(({ id }) => ({ id, ...item('weapon:' + id) })),
  };
}

const prefixes = '晴空 晨曦 风铃 星野 月牙 海盐 青柠 落霞 枫叶 夏日 薄荷 橘子 松林 花间 春日 竹影'.split(' ');
const suffixes = '小鹿 白兔 星辰 流萤 云朵 团子 果冻 小熊 旅人 苏打 飞鱼 布丁 纸鸢 萌芽 贝壳 船长'.split(' ');
const styles = {
  male: outfits.filter(o => genderForSet(o.id) === 'male'),
  female: outfits.filter(o => genderForSet(o.id) === 'female'),
};

function generate(store: Store, bots: Bot[], count: number) {
  check(bots.length + count <= max, full);
  const names = new Set(bots.map(b => b.name));
  const insert = store.db.prepare('INSERT INTO pvp_bots(id,name,gender,outfit,weapon,level,enabled) VALUES(?,?,?,?,?,?,1)');
  // 单次随机性别，批量时成对生成，避免小批次只有一种性别。
  let gender: Gender = Math.random() < .5 ? 'female' : 'male';
  for (let i = 0; i < count; i++) {
    const base = choose(prefixes) + choose(suffixes);
    let name = base;
    for (let n = 2; names.has(name); n++) name = base + n;
    names.add(name);
    const level = 1 + Math.floor(Math.random() * limits.level);
    insert.run(newId(), name, gender, choose(styles[gender]).id, choose(weapons).id, level);
    gender = gender === 'male' ? 'female' : 'male';
  }
}

export function saveBot(store: Store, request: unknown) {
  check(request && typeof request === 'object' && !Array.isArray(request), '机器人操作无效');
  const { revision, ...input } = request as Record<string, unknown>;
  const { type, count, id, enabled } = input;
  store.transaction(() => {
    const bots = roster(store);
    check(revision === undefined || revision === recordHash(bots), '机器人配置已更新，请刷新后重试');
    if (type === 'count' || type === 'random') {
      check(fields(input, ['type', 'count']) && amount(count, max, type === 'count' ? 0 : 1), '机器人数量无效');
      if (type === 'random') return generate(store, bots, count);
      // 仅改变启用状态。调低不删档，调高先恢复原有装扮，再补齐差额。
      const active = bots.filter(b => b.enabled);
      const toggle = store.db.prepare('UPDATE pvp_bots SET enabled=? WHERE id=?');
      for (const bot of active.slice(count)) toggle.run(0, bot.id);
      if (count > active.length) {
        const restore = bots.filter(b => !b.enabled).slice(0, count - active.length);
        for (const bot of restore) toggle.run(1, bot.id);
        generate(store, bots, count - active.length - restore.length);
      }
      return;
    }
    if (type === 'toggle' || type === 'remove') {
      check(typeof id === 'string' && bots.some(b => b.id === id), unknownBot);
      if (type === 'remove') {
        check(fields(input, ['type', 'id']), '移除参数无效');
        store.db.prepare('DELETE FROM pvp_bots WHERE id=?').run(id);
      } else {
        check(fields(input, ['type', 'id', 'enabled']) && typeof enabled === 'boolean', '启用状态无效');
        store.db.prepare('UPDATE pvp_bots SET enabled=? WHERE id=?').run(Number(enabled), id);
      }
      return;
    }
    check(type === 'save' && fields(input, ['type', 'bot']), '机器人操作无效');
    const bot = input.bot as Partial<Bot>;
    check(fields(bot, ['id', 'name', 'level', 'gender', 'outfit', 'weapon', 'enabled']), '机器人资料无效');
    check(bot.id === undefined || bots.some(b => b.id === bot.id), unknownBot);
    check(bot.id || bots.length < max, full);
    const name = typeof bot.name === 'string' ? bot.name.trim().normalize('NFKC') : '';
    check(/^[\p{Script=Han}A-Za-z0-9_-]{1,12}$/u.test(name), '昵称需为 1–12 个汉字、字母、数字、下划线或短横线');
    check(!bots.some(b => b.id !== bot.id && b.name.toLowerCase() === name.toLowerCase()), '机器人昵称已存在');
    check(amount(bot.level, limits.level) && typeof bot.enabled === 'boolean', '等级或启用状态无效');
    check(isGender(bot.gender) && typeof bot.outfit === 'string' && genderForSet(bot.outfit) === bot.gender,
      '请选择与性别匹配的装扮');
    check(typeof bot.weapon === 'string' && weapons.some(w => w.id === bot.weapon), '请选择已有武器');
    store.db.prepare(`
      INSERT INTO pvp_bots(id,name,gender,outfit,weapon,level,enabled) VALUES(?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET name=excluded.name,gender=excluded.gender,outfit=excluded.outfit,
        weapon=excluded.weapon,level=excluded.level,enabled=excluded.enabled
    `).run(bot.id ?? newId(), name, bot.gender, bot.outfit, bot.weapon, bot.level, Number(bot.enabled));
  });
}

type Opponent = Bot & { effect?: string; craterStars?: number };

export function pickBot(store: Store, busy: ReadonlySet<string> = new Set(), random = Math.random): Opponent | undefined {
  const free = roster(store, true).filter(b => !busy.has(b.id));
  if (!free.length) return undefined;
  const bot = choose(free, random);
  const tune = catalogFor(store).tuning[bot.weapon];
  return tune ? { ...bot, effect:tune.effect, craterStars:tune.craterStars } : bot;
}

// Public appearance only. The opponent's rolled combat strength remains
// independent of these visuals, and no cosmetic companion grants a passive.
export function botAppearance(bot:Bot) {
  if(bot.id.startsWith('bot:mentor:')) return {form:0,weaponLevel:0,pet:''};
  const weaponLevel=Math.min(12,4+Math.floor(bot.level/3));
  return {form:weaponForm({level:weaponLevel,tier:0}),weaponLevel,pet:bot.level%2?'01':'02'};
}

// 等级与外观由运营设置。每场只抽取一次强度，按本次对手的最终数值上下浮动 4%–12%。
// 逐项复制数值，避免携带玩家身份、战斗资料或背包里的实例信息。
export function botFighter(bot: Opponent, player: Fighter, random = Math.random): Fighter {
  const roll = random();
  const factor = (roll < .5 ? .88 : .96) + roll * .16;
  const scale = (n: number) => Math.round(n * factor);
  const opponent: Fighter = {
    id: bot.id, name: bot.name, outfit: bot.outfit, look: presetLook(bot.outfit),
    weapon: bot.weapon, effect: bot.effect, ...botAppearance(bot),
    craterStars: normalizeCraterStars(bot.craterStars),
    hp: Math.max(1, scale(player.hp)), damage: Math.max(1, scale(player.damage)),
  };
  for (const key of ['attack', 'defense', 'agility', 'luck', ...traits] as const) {
    const value = player[key];
    if (value !== undefined) opponent[key] = scale(value);
  }
  // Apply accessory bonuses within the selected difficulty band.
  for (const {bonus} of equipmentFor(bot)) {
    for(const key of ['attack','agility','luck','defense'] as const) {
      if (!bonus[key] || !player[key]) continue;
      const ceiling=Math.round(player[key]!*(roll<.5?.96:1.12));
      opponent[key]=Math.min(ceiling,opponent[key]!+bonus[key]!);
    }
  }
  return opponent;
}
