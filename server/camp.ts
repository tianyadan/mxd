import { vipBattle, vipInfo } from '../assets/scripts/online/vip';
import { beginVolley, launchVolleyWave, validateVolleyAngle, volleyView, type PendingVolley } from './live-volley';
import { refresh } from '../assets/scripts/online/arena-rules';
import { cartX } from '../assets/scripts/online/mushroom';
import { needsMentor, journey, dressed, mentor, prepareMentor, coachTurn } from './journey';
import { randomInt, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import {
  act, abandon, defaultSkills, skillLoadout, validatePlane, dungeonRounds, isFinal, nextStage, stageOrder, chargeCycleMs, chargePower, createArena, dungeons, dungeonFor, requiredLevel, playbackDuration, validateShot,
  type Arena, type Fighter, type Combo, type ShotSkill, type Player,
} from '../assets/scripts/online/arena';
import {
  canEnter,
  fighter,
  offhandUses,
  weaponForm,
  walletSnapshot as wallet,
  grantVictory,
  type Profile,
} from '../assets/scripts/online/progression';
import {
  CONTENT_VERSION, duelLoadingMs, type DuelHall, type DuelOptions, signals, turnMs, lessonTurnMs, adventureGuideLevel, victoryMs,
  expeditionPrices, type ExpeditionCurrency,
  type Envelope, type Lesson,
  type Input,
  type Listing,
  type Room,
  type Selection,
  type Snapshot,
  type Tactic,
} from '../assets/scripts/online/protocol';
import { pickBot, botFighter, botAppearance } from './bots';
import { tacticState } from '../assets/scripts/online/tactics';
import { isComboExtension, tally } from '../assets/scripts/online/combat';
import { duelMaps, duelPool, pickDuelMap } from '../assets/scripts/online/duel-maps';
import { botTurn, duelView } from './duel';
import { botWaitMs, duelMap, duelWon } from '../assets/scripts/online/duel';
import { awardXp, xpNeeded } from '../assets/scripts/online/experience';
import { recordDuel } from './hall';
import { visibleLook } from '../assets/scripts/online/suits';
import { presetLook } from '../assets/scripts/online/look';
import { fashionGlow } from '../assets/scripts/online/smith';
import { catalogFor, until } from './catalog';
import { playerCatalog } from './discounts';
import { dungeonModes, stageNumber } from '../assets/scripts/online/arena-data';
import { onFirstDuel, onVictory, questClaimable, questRevision, seedQuests } from './quests';
import { bossSupplies, type Attachment } from '../assets/scripts/online/market';
import { trainingDrops, trainingUnlock } from '../assets/scripts/online/training';
import { latestOverflow, storeOverflow } from './overflow';
import { deliverDaily } from './post';
import { announce } from './relations';
import { fits, receive, tradeAction } from './trade';
import { seedPools, deal, duelBaseRewards, duelRewardPool, face, fitDrop, grantCard, marketKey, type Deck } from './loot';
import { Store, AuthError, recordHash as digest } from './store';

type Team = 0 | 1;
type DuelBot = NonNullable<ReturnType<typeof pickBot>> & { team: Team; slot?:number };
interface Member {
  slot?: number;
  team?: Team;
  id: string;
  name: string;
  ready: boolean;
  loaded: boolean;
  loadPercent?: number;
  skills: Tactic[];
}
interface RecordRoom extends Selection {
  duel?: DuelOptions & { lesson?:Lesson; seed?:number; since:number; searching:boolean; bots:DuelBot[] };
  version: string;
  code: string;
  revision: number;
  owner: string;
  seats: Member[];
  solo: boolean;
  secret: string;
  phase: Room['phase'];
  match: string;
  token: string;
  charge: number;
  frozen?: number;
  cancelled?: boolean;
  deck?: Deck;
  duelAwards?: Array<Pick<Member,'id'|'name'> & {xp:number;gold:number}>;
  smallLoot?: Record<string,string>;
  chargingPlane?: boolean;
  lastMatch?: string;
  chargingCombo?: Combo;
  committed?: { plane:boolean; skill:ShotSkill; combo?:Combo };
  pendingVolley?: PendingVolley;
  chargingSkill?: ShotSkill;
  opensAt: number;
  deadline: number;
  partySize: number;
  initialHp: number;
  priorRounds: number;
  carry?: Record<string, {
    cooldowns: Pick<Player,'turns'|'hideUses'|'hideUntil'|'hideAt'|'flyAt'|'tacticUses'>;
    spent: Record<string,number>;
  }>;
  arena?: Arena;
  notice: string;
}
const fail = (message: string, status = 409): never => {
  throw new AuthError(message, status);
};
const makeSeat = (id: string, name: string, skills=defaultSkills()): Member => ({
  id,
  name,
  ready: false,
  loaded: false,
  skills,
});
function rule<T>(run: () => T): T {
  try {
    return run();
  } catch (err) {
    if (err instanceof Error && err.constructor === Error && !('code' in err)) throw new AuthError(err.message);
    throw err;
  }
}
function selection(c: Selection): Selection {
  const difficulty = c.difficulty === undefined ? 'easy' : c.difficulty;
  if (!['easy', 'normal', 'hard'].includes(difficulty)) fail('副本难度无效', 400);
  if (!dungeonModes({id:c.dungeon}).includes(difficulty)) fail('第一颗种子仅开放简单和普通',400);
  if (c.trial !== undefined && c.trial !== '') fail('正式副本不支持试装',400);
  if (c.practice!==false) fail('只开放正式挑战',400);
  if (c.stage!==1 || !dungeons.some(d=>d.id===c.dungeon)) fail('副本或关序无效',400);
  return {dungeon:c.dungeon,difficulty,stage:1,practice:false};
}
// Only persisted rooms may advertise a checkpoint past the first stage.
function checkpoint(r:RecordRoom):Selection {
  return {dungeon:r.dungeon,difficulty:r.difficulty,stage:r.stage,practice:false};
}
function password(value: string, salt: string = randomUUID()): string {
  if (typeof value !== 'string' || value.length > 32) fail('房间密码限 32 字', 400);
  return value ? salt + '.' + scryptSync(value, salt, 32).toString('hex') : '';
}
function eligible(p: Profile, r: Selection) {
  return p.level >= requiredLevel(dungeonFor(r.dungeon), r.difficulty) && canEnter(p, r.dungeon, r.difficulty);
}

// An omitted default combo and an explicitly empty combo describe the same shot.
const emptyCombo: Combo = {extra:0, fork:false, boost:0};
function sameCombo(a = emptyCombo, b = emptyCombo) {
  return isDeepStrictEqual(a, b);
}

// Rooms are disposable, profiles and personal receipts are not. Commands always load a
// private copy of the last committed room. A failed transaction cannot leak into memory.
export class Camp {
  private seen = new Map<string, number>();
  private visitors = new Map<string, {at:number; player:DuelHall['players'][number]}>();
  private freeSlots(r:RecordRoom) {
    const d=r.duel!;
    const members=[...r.seats,...d.bots];
    if(d.size!==4) return d.size===1 || d.partnerSlot===0 || members.length>=2 ? [] : [d.partnerSlot??1];
    return [1,2,3].filter(i=>!d.closedSlots?.includes(i) && !members.some(s=>s.slot===i));
  }
  private setDuelSize(r:RecordRoom,size:0|1|2|4) {
    const d=r.duel!, members=[...r.seats,...d.bots];
    if(members.length>(size||2)) fail('请先移出队友');
    if((d.size===4)!==(size===4)) {
      delete d.chosenMap;
      delete d.closedSlots;
      let index=1;
      for(const s of members) s.slot=size===4 ? (s.id===r.owner?0:index++) : undefined;
    }
    d.size=size;
    d.partnerSlot=size===1?0:1;
    r.partySize=size===4 ? 8 : members.length*2;
  }
  private openParty(r:RecordRoom) {
    const d=r.duel;
    return !!d && !d.searching && !d.lesson && r.phase==='lobby' &&
      this.freeSlots(r).length>0 && this.online(r.owner);
  }
  // Only authenticated visitors to this scene, never everyone logged into the town.
  duelHall(id:string,leave=false):DuelHall {
    const now=this.clock();
    if(leave || this.mine(id)) {
      this.visitors.delete(id);
      return {rooms:[],players:[]};
    }
    if(until(this.store,id,'pvp')) fail('当前账号暂时无法参加 PVP',403);
    const profile=this.store.profile(id);
    const {name,level,gender}=profile, vip=vipInfo(profile,now);
    this.visitors.set(id,{at:now,player:{id,name,level,gender,...(vip.active?{vipLevel:vip.level}:{})}});
    const players=Array.from(this.visitors.values()).filter(v=>now-v.at<10_000)
      .map(v=>v.player).sort((a,b)=>Number(b.id===id)-Number(a.id===id)||b.level-a.level||a.name.localeCompare(b.name,'zh'));
    const rooms=this.listedRooms(true)
      .map(({r,host})=>({code:r.code,...host,count:r.seats.length+r.duel!.bots.length,
        size:r.duel!.size??0,mapId:r.duel!.chosenMap,open:this.openParty(r)}))
      .sort((a,b)=>Number(b.open)-Number(a.open)||a.code.localeCompare(b.code));
    return {players,rooms};
  }
  private get db() {
    return this.store.db;
  }
  constructor(
    private store: Store,
    private clock: () => number = Date.now,
  ) {
    this.store.transaction(() => {
      seedPools(this.store);
      seedQuests(this.store,this.clock());
      for (const r of this.rooms()) {
        // Existing actions have already settled. Restart resumes at a turn
        // boundary. Keep existing fighters and all unresolved attacks intact.
        // Newly started stages use the latest tuning and equipped cards.
        // Keep a live classic tree battle and its pending card deck intact.
        // An old checkpoint or paid skip still grants a final boss attempt.
        if(r.version?.match(/^grove-[678]\+/) && r.dungeon==='twilight-warden' && r.difficulty!=='easy' && r.stage===2) {
          if(r.arena) r.arena.legacyTwilight=true;
          else r.stage=stageOrder(dungeonFor(r.dungeon),r.difficulty).at(-1)!;
        }
        const previousGrove=r.version?.match(/^grove-[6-9]\+/);
        const compatible = r.version?.replace(/^grove-(?:[6-9]|10)\+/, 'grove-11+').replace(/\+combat-1[1-6]\+/, '+combat-17+')
          .replace(/\+pack-[45]\+/, '+pack-6+')
          .replace('+market-3+quests-2','+market-7+quests-3')
          .replace(/\+market-[456]\+quests-3/,'+market-7+quests-3');
        const pve = compatible?.replace(/\+duel-[12345]$/, '');
        const previousDuel = compatible?.endsWith('+duel-3') || compatible?.endsWith('+duel-4') || compatible?.endsWith('+duel-5');
        if (previousDuel && CONTENT_VERSION===pve+'+duel-6') {
          r.version=CONTENT_VERSION;
          // A prepared lobby stores a seed, not a map. Keep both the selected
          // field and the three spawn bits when the pool grows from 21 or 31.
          if(r.duel && r.phase==='loading' && r.duel.seed!==undefined) {
            const seed=r.duel.seed>>>0;
            const n=compatible?.endsWith('+duel-5') ? 31 : 21;
            r.duel.seed=(Math.floor(seed/n)%8)*duelMaps.length+seed%n;
          }
        }
        if (r.duel && compatible?.endsWith('+duel-3') && CONTENT_VERSION===pve+'+duel-6') {
          // A v3 duel was always 1v1. Keep the original combatants, terrain
          // and outcome, even if the first player has already left a result.
          const old=r.duel as {bot?:DuelBot};
          const first=r.seats[0]?.id;
          r.duel.bots=old.bot ? [{...old.bot,team:1}] : [];
          delete old.bot;
          r.duel.searching=false;
          for(const group of [r.seats, r.arena?.players??[]])
            for(const member of group) member.team=member.id===first ? 0 : 1;
          r.version=CONTENT_VERSION;
        }
        if (CONTENT_VERSION===compatible || (!r.duel && CONTENT_VERSION===pve+'+duel-6')) r.version=CONTENT_VERSION;
        if (r.version !== CONTENT_VERSION) {
          // Never run an old snapshot against changed rules or award it a second time.
          this.db
            .prepare('INSERT INTO retired_rooms(retired_at,body) VALUES (?,?)')
            .run(this.clock(), JSON.stringify(r));
          this.db.prepare('DELETE FROM rooms WHERE code=?').run(r.code);
          continue;
        }
        // An already running hard battle settles at its original difficulty.
        // Idle rooms and later checkpoints keep their position on the normal route.
        if(r.dungeon==='first-seed' && r.difficulty==='hard' && !r.arena) r.difficulty='normal';
        // Drop obsolete bridge targets, preserving HP, cart damage, active
        // shots, this round's attacks and any interrupts already earned.
        const a=r.arena;
        if(previousGrove && !r.duel && a?.dungeonId==='mushroom-crossing' && a.stage===2 && a.status==='playing') {
          a.waiting=false;
          a.progress=0;
          delete a.ridgeX;
          const king=a.targets.find(t=>t.id==='boss');
          if(king && king.hp*2<=king.maxHp) a.phase=3;
          for(const i of a.intents) if(i.target==='cart') i.x=a.origin+cartX;
          refresh(a);
        }
        for (const s of r.seats) this.seen.set(s.id, this.clock());
        if (r.duel && r.phase==='loading') {
          r.token=randomUUID();
          r.deadline=this.clock()+duelLoadingMs;
          for(const s of r.seats) { s.loaded=false; s.loadPercent=0; }
        } else if (r.duel && r.phase==='lobby') this.stopSearch(r,'服务已重启，请重新开始匹配');
        else if (r.phase === 'loading' || r.phase === 'lobby') this.reset(r, '服务已重启，请重新准备');
        if (r.phase === 'battle' && !r.pendingVolley) {
          r.deadline = 0;
          r.opensAt = 0;
          r.charge = 0;
          r.token = randomUUID();
          for (const s of r.seats) s.loaded = false;
        }
        this.persist(r);
      }
    });
  }
  private rooms(): RecordRoom[] {
    return this.db
      .prepare('SELECT body FROM rooms')
      .all()
      .map((row) => JSON.parse(String(row.body)));
  }
  // Project just the active badge for each host, in one lookup for the room list.
  private listedRooms(duels=false) {
    const waiting=this.rooms().filter(r=>r.phase==='lobby' &&
      (duels ? r.duel && !r.duel.lesson && !r.duel.searching : !r.solo));
    if(!waiting.length) return [];
    const now=this.clock();
    const levels=new Map(this.db.prepare(`SELECT id,json_extract(profile,'$.vip') AS vip
        FROM users WHERE id IN (SELECT value FROM json_each(?))`)
      .all(JSON.stringify(waiting.map(r=>r.owner))).map(row=>
        [String(row.id), row.vip ? vipInfo({vip:JSON.parse(String(row.vip))},now).level : 0]));
    return waiting.map(r=>{
      const hostVipLevel=levels.get(r.owner);
      return {r,host:{host:r.seats.find(s=>s.id===r.owner)!.name,...(hostVipLevel?{hostVipLevel}:{})}};
    });
  }
  private find(code: string): RecordRoom | undefined {
    const row = this.db.prepare('SELECT body FROM rooms WHERE code=?').get(code);
    return row ? JSON.parse(String(row.body)) : undefined;
  }
  private mine(id: string): RecordRoom | undefined {
    const row = this.db.prepare('SELECT room FROM seats WHERE user=?').get(id);
    return row ? this.find(String(row.room)) : undefined;
  }
  private persist(r: RecordRoom) {
    if (!r.seats.length) {
      this.db.prepare('DELETE FROM rooms WHERE code=?').run(r.code);
      return;
    }
    r.revision++;
    this.db
      .prepare('INSERT INTO rooms(code,body) VALUES (?,?) ON CONFLICT(code) DO UPDATE SET body=excluded.body')
      .run(r.code, JSON.stringify(r));
    this.db.prepare('DELETE FROM seats WHERE room=?').run(r.code);
    for (const s of r.seats) this.db.prepare('INSERT INTO seats(user,room) VALUES (?,?)').run(s.id, r.code);
  }
  private online(id: string) {
    return this.clock() - (this.seen.get(id) ?? 0) < 10_000;
  }
  private reset(r: RecordRoom, notice: string) {
    r.phase = 'lobby';
    delete r.pendingVolley;
    // Keep one expedition id across stage breaks. A settled loss or a
    // fresh route must get a new id before another reward can be issued.
    if(!r.priorRounds || r.lastMatch) r.match='';
    r.charge = 0;
    r.deadline = 0;
    r.opensAt = 0;
    r.notice = notice;
    if(r.arena?.legacyTwilight && r.stage===2) r.stage=stageOrder(dungeonFor(r.dungeon),r.difficulty).at(-1)!;
    if(r.dungeon==='first-seed' && r.difficulty==='hard') r.difficulty='normal';
    delete r.arena;
    delete r.deck;
    for (const s of r.seats) {
      s.ready = false;
      s.loaded = false;
    }
  }
  private audit(id: string, source: string, action: unknown, before: ReturnType<typeof wallet>, p: Profile) {
    this.store.save(id, p);
    this.db
      .prepare('INSERT INTO ledger(user,source,item,previous,balance,created) VALUES (?,?,?,?,?,?)')
      .run(id, source, JSON.stringify(action), JSON.stringify(before), JSON.stringify(wallet(p)), this.clock());
  }
  private pay(r:RecordRoom, action:keyof typeof expeditionPrices, currency:ExpeditionCurrency, nonce:string) {
    const p=this.store.profile(r.owner);
    if(currency==='vip' && action==='boss') {
      if(!p.vip || !p.vip.bossPasses) return fail('BOSS 战次数不足');
      const before=wallet(p);
      p.vip.bossPasses--;
      return this.audit(r.owner,nonce,{type:action,currency,cost:1,dungeon:r.dungeon,stage:r.stage,room:r.code},before,p);
    }
    if (currency!=='pollen' && currency!=='diamonds') return fail('支付货币无效',400);
    const cost=expeditionPrices[action][currency];
    if (p[currency]<cost) fail(currency==='pollen'?'点券不足':'钻石不足');
    const before=wallet(p);
    p[currency]-=cost;
    this.audit(r.owner,nonce,{type:action,currency,cost,dungeon:r.dungeon,stage:r.stage,room:r.code},before,p);
  }
  private firstStage(r:RecordRoom) {
    r.priorRounds=0;
    r.stage=1;
    delete r.smallLoot;
    delete r.carry;
  }
  private chooseBoss(r:RecordRoom, currency:ExpeditionCurrency, nonce:string) {
    const stage=stageOrder(dungeonFor(r.dungeon),r.difficulty).at(-1)!;
    if(r.stage===stage) fail('已在首领关');
    r.stage=stage;
    this.pay(r,'boss',currency,nonce);
    r.notice='已直达首领关 · 全队整备后开战';
  }
  private needsSeedGuide(id:string) {
    if(!this.db.prepare('SELECT 1 FROM journeys WHERE user_id=? AND graduated=1').get(id)) return false;
    const p=this.store.profile(id);
    return p.level>=adventureGuideLevel && !p.cleared['first-seed'];
  }
  private nextTurn(r: RecordRoom, playback = 0) {
    r.token = randomUUID();
    r.charge = 0;
    r.cancelled = false;
    r.opensAt = this.clock() + playback;
    const bot=r.duel?.bots.some(b=>r.arena?.active===b.id);
    const lesson=r.duel?.lesson;
    if(lesson) coachTurn(r.arena!,lesson);
    const guided=lesson || (!r.duel && r.partySize===1 && r.dungeon==='first-seed' &&
      r.difficulty==='easy' && this.needsSeedGuide(r.owner));
    // A human ghost needs a real input window even in a bots-only endgame.
    const support=bot && r.seats.some(s=>r.arena?.players.some(p=>p.id===s.id && p.soul && !p.forfeit));
    r.deadline = r.opensAt + (support ? 6000 : bot ? 1450 : guided ? lessonTurnMs : turnMs);
  }
  private loading(r: RecordRoom) {
    if(r.duel) {
      const pool=duelPool(r.partySize);
      const map=pool.find(m=>m.id===r.duel!.chosenMap) ?? pool[randomInt(pool.length)]!;
      const index=duelMaps.indexOf(map);
      r.duel.indestructible=!r.duel.lesson && randomInt(2)===1;
      // The quotient still randomises sides and near/far spawns on a fixed map.
      r.duel.seed=r.duel.lesson ? 1
        : randomInt(Math.floor(0x100000000/duelMaps.length))*duelMaps.length+index;
      r.duel.searching=false;
      r.match=randomUUID();
      r.notice='匹配成功';
    }
    for (const s of r.seats) { s.loaded=false; s.loadPercent=0; }
    r.phase = 'loading';
    r.charge = 0;
    r.token = randomUUID();
    r.deadline = Math.max(r.opensAt, this.clock()) + (r.duel ? duelLoadingMs : 30_000);
  }
  // Only humans appear in the seats table. A bot reservation belongs to
  // exactly one unfinished party and never creates a user account.
  private busyBots(rooms=this.rooms()) {
    return new Set(rooms.flatMap(r=>r.phase==='result' ? [] : r.duel?.bots.map(b=>b.id)??[]));
  }
  private stopSearch(r: RecordRoom, notice:string) {
    const duel=r.duel!;
    duel.searching=false;
    r.partySize=duel.size===4 ? 8 : 2*(r.seats.length+duel.bots.length);
    r.deadline=0;
    r.notice=notice;
  }
  private readyParty(r:RecordRoom) {
    return r.seats.every(s=>this.online(s.id) && !until(this.store,s.id,'pvp'))
      && r.duel!.bots.every(b=>this.db.prepare('SELECT 1 FROM pvp_bots WHERE id=? AND enabled=1').get(b.id));
  }
  private search(r: RecordRoom) {
    if(!this.readyParty(r)) fail('请确认队员在线、可参赛且机器人仍可用');
    const duel=r.duel!;
    if(duel.lesson) {
      if(r.seats.length!==1 || duel.bots.length) fail('教学赛只允许单人参加');
      duel.bots=[mentor(r.code)];
      this.loading(r);
      return this.persist(r);
    }
    const target=duel.size || r.seats.length+duel.bots.length;
    const busyTeam=this.busyBots();
    while(r.seats.length+duel.bots.length<target) {
      const slot=this.freeSlots(r)[0];
      if(!slot) fail('请先开放队友席位');
      const bot=pickBot(this.store,busyTeam);
      if(!bot) return fail('暂无空闲机器人，请邀请好友');
      busyTeam.add(bot.id);
      duel.bots.push({...bot,team:0,slot:duel.size===4?slot:undefined});
    }
    r.partySize=target*2;
    duel.searching=true;
    if(duel.chosenMap) {
      const busy=this.busyBots();
      for(const bot of duel.bots) busy.add(bot.id);
      this.fillOpponents(r,busy);
      if(duel.searching) fail('空闲机器人不足，请切换随机地图或稍后再试');
      return this.persist(r);
    }
    duel.since=this.clock();
    r.deadline=duel.since+botWaitMs;
    r.notice='正在寻找对手';
    const waiting=this.rooms()
      .filter(other=>other.code!==r.code && other.phase==='lobby' && other.duel?.searching
        && other.partySize===r.partySize && this.readyParty(other))
      .sort((a,b)=>a.duel!.since-b.duel!.since)[0];
    if(!waiting) return this.persist(r);
    // Move the whole party in one transaction. Deleting its previous
    // membership first frees the unique seat key for each human.
    this.db.prepare('DELETE FROM rooms WHERE code=?').run(r.code);
    for(const s of r.seats) waiting.seats.push({...s,team:1});
    for(const bot of duel.bots) waiting.duel!.bots.push({...bot,team:1});
    this.loading(waiting);
    this.persist(waiting);
  }
  private fillOpponents(r: RecordRoom, busy:Set<string>) {
    const duel=r.duel!;
    if(!duel.searching) return;
    if(!this.readyParty(r)) return this.stopSearch(r,'队伍状态已改变，请重新匹配');
    const reserved=new Set(busy);
    const opponents:DuelBot[]=[];
    for(let i=0;i<r.partySize/2;i++) {
      const bot=pickBot(this.store,reserved);
      if(!bot) {
        // Never reserve a partial team: another human party may join.
        r.deadline=this.clock()+2000;
        r.notice='等待人数相同的对手';
        return;
      }
      reserved.add(bot.id);
      opponents.push({...bot,team:1,slot:r.partySize===8?i:undefined});
    }
    for(const bot of opponents) busy.add(bot.id);
    duel.bots.push(...opponents);
    this.loading(r);
  }
  private duelLobby(r:RecordRoom,id:string,e:Envelope) {
    const duel=r.duel!, c=e.command;
    if(r.phase!=='lobby') fail('匹配或对战中，请先退出竞技场');
    if(r.owner!==id) fail('仅房主可管理竞技房间',403);
    if(e.revision!==r.revision) fail('房间已更新，请重新确认');
    if(c.type==='duelCancel' && duel.searching) {
      this.stopSearch(r,'已取消匹配');
    } else if(duel.searching) {
      fail('请先取消匹配');
    } else if(c.type==='match') {
      return this.search(r);
    } else if(c.type==='duelMode' || c.type==='duelSeat' || c.type==='duelMap') {
      if(duel.lesson) fail('教学赛使用固定场景');
      const occupied=r.seats.length+duel.bots.length>1;
      if(c.type==='duelMode') {
        if(![0,1,2,4].includes(c.size)) fail('比赛人数无效',400);
        this.setDuelSize(r,c.size);
      } else if(c.type==='duelSeat') {
        if(!Number.isInteger(c.slot)||c.slot<1||c.slot>3) fail('席位无效',400);
        if(duel.size===4) {
          if([...r.seats,...duel.bots].some(s=>s.slot===c.slot)) fail('请先移出队友');
          const slots=new Set(duel.closedSlots);
          if(!slots.delete(c.slot)) slots.add(c.slot);
          duel.closedSlots=[...slots];
        } else {
          if(occupied) fail('请先移出队友');
          if(duel.size===1 || (duel.size===2 && c.slot!==1)) fail('该席位在当前模式下不可用');
          duel.partnerSlot=(duel.partnerSlot??1)===c.slot ? 0 : c.slot;
        }
      } else {
        const map=duelMaps.find(m=>m.id===c.mapId);
        if(c.mapId!=='' && !map) fail('竞技地图不存在',400);
        if(map?.eightOnly && duel.size!==4) this.setDuelSize(r,4);
        if(map && !map.eightOnly && duel.size===4) this.setDuelSize(r,2);
        duel.chosenMap=c.mapId||undefined;
      }
    } else if(c.type==='duelBot') {
      if(duel.lesson) fail('首场为单人教学赛，结束后即可组队');
      if(typeof c.enabled!=='boolean') fail('机器人选项无效',400);
      if(c.enabled) {
        if(duel.partnerSlot===0 || duel.size===1) fail('席位已关闭');
        const slots=this.freeSlots(r);
        if(!slots.length) fail('己方队伍已满');
        const slot=c.slot??slots[0]!;
        if(!slots.includes(slot)) fail('席位已关闭或已占用');
        const bot=pickBot(this.store,this.busyBots());
        if(!bot) return fail('暂无空闲机器人，请稍后再试');
        duel.bots.push({...bot,team:0,slot:duel.size===4?slot:undefined});
      } else {
        const index=c.id===undefined?duel.bots.length-1:duel.bots.findIndex(b=>b.id===c.id);
        if(index<0) fail('该机器人已离队');
        duel.bots.splice(index,1);
      }
      this.stopSearch(r,c.enabled?'机器人已加入队伍':'机器人已离队');
    } else if(c.type==='kick' && c.id!==id) this.remove(r,c.id);
    else fail('当前竞技房间不可执行此操作');
    this.persist(r);
  }
  private begin(r: RecordRoom) {
    if (r.seats.some(s=>until(this.store,s.id,'pve'))) fail('队伍中有成员被限制参加 PVE',403);
    if (r.seats.some((s) => !this.online(s.id) || !eligible(this.store.profile(s.id), r)))
      fail('有人离线或未解锁副本');
    if (r.seats.some((s) => s.id !== r.owner && !s.ready)) fail('请等待所有队员准备');
    r.match ||= randomUUID();
    delete r.lastMatch;
    r.partySize = r.seats.length;
    this.loading(r);
  }
  private launch(r: RecordRoom) {
    // Rebuild from saved loadouts on every start, including newly invited seats.
    const players:Fighter[] = r.seats.map(s=>{
      const p=this.store.profile(s.id);
      if (!r.duel && !eligible(p,r)) fail('队员尚未解锁该副本');
      const previous=r.carry?.[s.id];
      const current=fighter(p,s.id,this.clock());
      if(r.duel) current.team=s.team;
      const spent=previous?.spent[p.offhand]??0;
      return {...current,...previous?.cooldowns,uses:Math.max(0,(current.uses??0)-spent),skills:s.skills};
    });
    if(r.duel) {
      const teams=[players.filter(p=>p.team===0), players.filter(p=>p.team===1)] as const;
      const {tuning}=catalogFor(this.store);
      for (const bot of r.duel.bots) {
        // Scale against a human, never against another bot's rolled stats.
        const enemies=players.filter(p=>p.team!==bot.team);
        const reference=enemies[teams[bot.team].length] ?? enemies[0] ?? players[0]!;
        // A teammate may have queued before the last edit. Include the tutorial coach too.
        const craterStars=tuning[bot.weapon]?.craterStars;
        teams[bot.team].push({...botFighter({...bot,craterStars},reference),team:bot.team});
      }
      if(teams[0].length!==teams[1].length || teams[0].length*2!==r.partySize) fail('双方人数不一致，请重新匹配');
      const first=r.duel.lesson ? 0 : randomInt(2);
      players.length=0;
      for(let i=0;i<teams[0].length;i++) players.push(teams[first]![i]!,teams[1-first]![i]!);
    }
    r.initialHp=players.reduce((sum,p)=>sum+p.hp,0);
    r.arena=createArena(r.dungeon,r.stage,players,r.partySize,r.difficulty,!!r.duel,r.duel?.seed);
    if(r.arena.terrain && r.duel?.indestructible) {
      r.arena.terrain.indestructible=true;
      r.arena.objective='击倒全部对手';
    }
    if(r.duel?.lesson) prepareMentor(r.arena);
    r.arena.roundOffset = r.priorRounds;
    if(!r.duel) r.arena.limit = dungeonRounds - r.priorRounds;
    r.arena.practice = false;
    r.phase = 'battle';
    this.nextTurn(r);
  }
  private check(r: RecordRoom, turn: number, seq: number, elapsed=0) {
    const a = r.arena!;
    const playback=Math.max(0,playbackDuration(a,seq)-elapsed);
    if (a.status === 'playing') {
      if (a.turn !== turn) {
        delete r.committed;
        this.nextTurn(r, playback);
      }
      return;
    }
    r.opensAt = this.clock() + playback;
    if(r.duel) {
      if(!r.duel.lesson) {
        for(const {id} of r.seats) {
          recordDuel(this.store,r.match,id,duelWon(a,id));
          const p=this.store.profile(id);
          if(vipBattle(p,'pvp',this.clock())) this.store.save(id,p);
        }
      }
      if(r.duel.lesson?.shots) {
        const graduate=this.db.prepare('UPDATE journeys SET graduated=1 WHERE user_id=? AND graduated=0').run(r.owner);
        if(graduate.changes) onFirstDuel(this.store,r.owner,this.clock());
      }
      r.phase='result';
      r.deadline=r.opensAt+60000;
      r.charge=0;
      r.token=randomUUID();
      if (!r.duel.lesson && r.partySize===2 && r.seats.length+r.duel.bots.length===2 && a.duel?.winner)
        this.openDuelSettlement(r);
      return;
    }
    if (a.status === 'won' && !isFinal(a) && a.round >= a.limit) {
      a.status = 'lost';
      a.message = '已达副本 200 回合上限';
    }
    const won = a.status === 'won';
    r.phase = 'result';
    r.token = randomUUID();
    r.charge = 0;
    if (won) {
      // Pool ids are stable: 1 for a trail, 2 for the final boss, independent of stage order.
      const boss=isFinal(a);
      r.deck = deal(this.store, r.dungeon, boss?2:1, r.opensAt + victoryMs);
      r.deadline = r.deck.opens + r.deck.seconds*1000;
      if (!boss) {
        // Checkpoint only completed stages. A retry starts with the same usage budget.
        r.carry ??= {};
        for(const {id,turns,hideUses,hideUntil,hideAt,flyAt,tacticUses,offhand,uses} of a.players) {
          if(!r.seats.some(s=>s.id===id)) continue;
          const spent=r.carry[id]?.spent??{};
          if(offhand) {
            const item=this.store.profile(id).offhands[offhand];
            if(item) spent[offhand]=Math.max(0,offhandUses(item.level)-uses);
          }
          r.carry[id]={cooldowns:{turns,hideUses,hideUntil,hideAt,flyAt,tacticUses},spent};
        }
        r.priorRounds += a.round;
        return;
      }
    } else r.deadline = 0;
    r.lastMatch = r.match;
    const rounds = r.priorRounds + a.round;
    const hp = a.players.reduce((sum, p) => sum + (r.seats.some((s) => s.id === p.id) ? p.hp : 0), 0);
    const stars = won ? (hp >= r.initialHp * 0.65 ? 3 : hp >= r.initialHp * 0.3 ? 2 : 1) : 0;
    for (const s of r.seats) {
      let reward = '本次未通关，再试一次吧';
      const p=this.store.profile(s.id);
      const grew=vipBattle(p,'pve',this.clock());
      if (won) {
        const before=wallet(p);
        const ticket = r.difficulty === 'hard' && r.dungeon === 'mushroom-crossing' && a.durability >= 70;
        reward = grantVictory(p, r.dungeon, rounds, stars, r.difficulty, ticket);
        const now=this.clock();
        deliverDaily(this.store,s.id,now);
        const tasks=onVictory(this.store,s.id,p,r.dungeon,r.difficulty??'easy',now);
        if(tasks.completed.length) reward+=' · 完成 '+tasks.completed.length+' 项任务，请到「任务」领取奖励';
        const trainingPotions=p.level>=trainingUnlock ? trainingDrops[r.difficulty??'easy'] : 0;
        const supplies=bossSupplies(r.dungeon,r.difficulty??'easy',p.level,randomInt);
        const rewards={...(trainingPotions?{trainingPotion:trainingPotions}:{}),...supplies};
        const excess:Attachment[]=[], catalog=catalogFor(this.store);
        for(const [key,count] of Object.entries(rewards)) {
          receive(p,catalog.data.items,{key,count,bound:true},excess);
          reward+=' · '+catalog.keyed.get(key)!.name+' ×'+count;
          if(excess.some(a=>a.key===key)) reward+='（已寄存）';
        }
        storeOverflow(this.store,s.id,excess);
        this.audit(s.id, r.match, { dungeon: r.dungeon, difficulty: r.difficulty, stars, rounds, ticket, tasks, trainingPotions, supplies }, before, p);
      } else if(grew) this.store.save(s.id,p);
      if (r.smallLoot?.[s.id]) reward += ' · 小关翻卡 '+r.smallLoot[s.id];
      this.db
        .prepare('INSERT INTO results(user,match,dungeon,won,stars,rounds,reward,created,difficulty) VALUES (?,?,?,?,?,?,?,?,?)')
        .run(s.id, r.match, r.dungeon, won ? 1 : 0, stars, rounds, reward, this.clock(), r.difficulty ?? 'easy');
    }
  }
  private openDuelSettlement(r: RecordRoom) {
    const base=duelBaseRewards(this.store);
    const deck=r.deck=deal(this.store,duelRewardPool,1,r.opensAt+victoryMs);
    r.deadline=deck.opens+deck.seconds*1000;
    r.duelAwards=r.seats.map(({id,name})=>{
      const won=duelWon(r.arena!,id);
      const player=this.store.profile(id), before=wallet(player);
      const percent=won?base.winXpPercent:base.lossXpPercent;
      const xp=awardXp(player,Math.round(xpNeeded(player.level)*percent/100));
      player.gold+=base.gold;
      this.audit(id,`duel:${r.match}`,{kind:'duel-settlement',won,revision:deck.revision,xp,gold:base.gold},before,player);
      return {id,name,xp,gold:base.gold};
    });
  }

  private closeDuelCards(r:RecordRoom) {
    const deck=r.deck!;
    deck.revealed=true;
    r.deadline=Math.max(this.clock(),deck.opens)+60_000;
  }

  private finishDuelCards(r:RecordRoom) {
    const deck=r.deck!;
    if(deck.revealed) return;
    const free=deck.cards.flatMap((card,index)=>card.owner?[]:[index]);
    for(const seat of r.duelAwards!) {
      if(this.picksLeft(deck,seat.id)>0) this.grant(r,seat,free.splice(randomInt(free.length),1)[0]!);
    }
    // Bot picks are visible on the shared board, but bots have no player wallet.
    for(const bot of r.duel!.bots) {
      if(this.picksLeft(deck,bot.id)>0) {
        const card=deck.cards[free.splice(randomInt(free.length),1)[0]!]!;
        card.owner=bot.id;
        card.ownerName=bot.name;
      }
    }
    this.closeDuelCards(r);
  }

  private picksLeft(deck: Deck, id: string) {
    return deck.picks - deck.cards.filter(card => card.owner===id).length;
  }
  private grant(r: RecordRoom, seat: Pick<Member,'id'|'name'>, index: number) {
    const deck = r.deck!, card = deck.cards[index]!;
    card.owner = seat.id;
    card.ownerName = seat.name;
    const p = this.store.profile(seat.id), before = wallet(p);
    const next=structuredClone(p);
    card.key = fitDrop(next,card.key);
    card.converted = grantCard(next,card,deck.duplicate);
    const key=card.converted?'material:sand':marketKey(card.key);
    const items=catalogFor(this.store).data.items;
    if(fits(p,next,items)) Object.assign(p,next);
    else {
      // Only the shards go to mail. Their XP belongs to the flip itself.
      if(key.startsWith('shard:')) p.pets=next.pets;
      // Complete partially owned outfits piece by piece before mailing any surplus.
      const excess:Attachment[]=[];
      receive(p,items,{key,count:card.converted||card.count,bound:false},excess,true);
      storeOverflow(this.store,seat.id,excess);
    }
    const stage = r.arena!.stage;
    this.audit(seat.id, `flip:${r.match}:${stage}:${index}`,
      {dungeon:r.duelAwards?duelRewardPool:r.dungeon,stage,revision:deck.revision,index,...card},before,p);
    if(r.duelAwards) return;
    const reward = face(card,this.store);
    if(!card.converted) announce(this.store,seat.id,key,card.count,dungeonFor(r.dungeon).name,reward.name,reward.art);
    const line = reward.name+(card.converted?'（折为强化石 ×'+card.converted+'）':' ×'+reward.count);
    if (isFinal(r.arena!)) this.db.prepare("UPDATE results SET reward=reward || ? WHERE user=? AND match=?")
      .run(' · 翻卡 '+line,seat.id,r.match);
    else {
      const loot=r.smallLoot ??= {};
      loot[seat.id]=[loot[seat.id],line].filter(Boolean).join('、');
    }
  }
  private reveal(r: RecordRoom) {
    r.deck!.revealed = true;
    r.deadline = this.clock()+3000;
  }
  private finishCards(r: RecordRoom) {
    const deck=r.deck!;
    if (!deck.revealed) {
      const free=deck.cards.flatMap((c,i)=>c.owner?[]:[i]);
      for (const s of r.seats) {
        while (this.picksLeft(deck,s.id)>0) this.grant(r,s,free.splice(randomInt(free.length),1)[0]!);
      }
      this.reveal(r);
      return;
    }
    const cleared=stageNumber(r.arena!);
    const next=nextStage(r.arena!);
    if(next) r.stage=next;
    else this.firstStage(r);
    this.reset(r,next ? '第 '+cleared+' 关胜利 · 整备后挑战第 '+(cleared+1)+' 关' : '远征胜利 · 已返回整备');
  }
  private cancelCharge(r: RecordRoom) {
    if (!r.charge) return;
    // Refund one cancelled gesture. Further cancellations cost the time held.
    r.deadline = (r.cancelled ? r.charge : this.clock()) + r.frozen!;
    r.cancelled = true;
    r.charge = 0;
  }
  private advanceVolley(r:RecordRoom, now:number, finish=false) {
    const v=r.pendingVolley!, before=r.arena!;
    while (finish || now>=v.next) {
      const result=launchVolleyWave(before,v);
      if (result) {
        r.arena=result;
        delete r.pendingVolley;
        this.recordLesson(r,v.release);
        this.check(r,before.turn,before.seq,Math.max(0,now-v.start));
        return;
      }
    }
    r.deadline=v.next;
  }

  private recordLesson(r:RecordRoom,input:Input) {
    const lesson=r.duel?.lesson;
    if(!lesson) return;
    if(input.type==='fly') lesson.flew=true;
    if(input.type==='shoot') {
      lesson.shots++;
      if(input.skill==='ultimate') lesson.ultimate=true;
      // One demonstration charge, scoped to this first match only.
      if(lesson.shots===1 && !lesson.ultimate && r.arena!.status==='playing') r.arena!.players[0]!.rage=100;
    }
  }
  private play(r: RecordRoom, id: string, token: string, input: Input) {
    const a = r.arena;
    if (!a || r.phase !== 'battle' || !token || r.token !== token) return fail('行动已过期，请等待同步');
    const now = this.clock();
    if (r.pendingVolley) {
      if(id!==r.pendingVolley.player || input?.type!=='volleyAim') return fail('连发中，只能调整瞄准角度');
      rule(()=>validateVolleyAngle(a,id,input.angle));
      // Late packet: launch any due wave with the previous accepted angle.
      this.advanceVolley(r,now);
      if(r.pendingVolley) r.pendingVolley.angle=input.angle;
      return;
    }
    if (input?.type==='volleyAim') return fail('这轮连发已出手');
    if (now < r.opensAt) fail('演出中，请稍候');
    if (r.deadline && now >= r.deadline) fail('本回合操作时间已到');
    if(input?.type==='soulMove'||input?.type==='soulGift') {
      rule(()=>act(a,id,input));
      return; // A teammate may be charging. Preserve their timer, input and token.
    }
    if (!input || !['cancel', 'charge', 'shoot', 'move', 'fly', 'hide', 'skill', 'tactic', 'skip', 'assist', 'item'].includes(input.type))
      fail('无效操作', 400);
    if (a.active !== id && input.type !== 'assist') fail('还没轮到你', 403);
    if (input.type === 'cancel') {
      this.cancelCharge(r);
      r.token = randomUUID();
      return;
    }
    if (input.type === 'charge') {
      if (r.charge) fail('已经开始蓄力');
      const actor = a.players.find(p => p.id === id)!;
      r.chargingPlane = input.plane === true;
      if (r.chargingPlane) {
        if (input.combo !== undefined || input.skill !== undefined) fail('飞行不能组合技能');
        rule(() => validatePlane(actor));
      } else rule(() => validateShot(actor, input.skill, input.combo));
      if(r.duel) {
        const locked=r.committed;
        if(locked && (locked.plane!==r.chargingPlane || (locked.skill==='ultimate' && input.skill!=='ultimate') ||
           !isComboExtension(locked.combo,input.combo))) fail('本回合已使用的道具不可撤销');
        if(r.chargingPlane || input.skill==='ultimate' || (input.combo && tally(input.combo)>0))
          r.committed={plane:r.chargingPlane,skill:input.skill??'basic',combo:input.combo};
      }
      r.chargingSkill = input.skill ?? 'basic';
      r.chargingCombo = input.combo;
      r.charge = Math.max(now, 1);
      r.frozen = r.deadline-now;
      r.deadline = now+chargeCycleMs;
      return;
    }
    if (r.charge && input.type !== 'shoot' && input.type !== 'fly') fail('请先取消蓄力');
    const { turn, seq } = a;
    if (input.type === 'fly') {
      if (!r.charge || !r.chargingPlane || 'x' in input || 'combo' in input || 'skill' in input) fail('请先选择纸飞机并蓄力');
      rule(() => act(a,id,{type:'fly',angle:input.angle,direction:input.direction,power:chargePower(now-r.charge)}));
      r.charge = 0;
    } else if (input.type === 'shoot') {
      if (r.chargingPlane) fail('已锁定飞行');
      if (!r.charge) fail('请先按住蓄力');
      // Never accept client power, damage, target state or time.
      const { angle, direction } = input;
      if ((input.skill ?? 'basic') !== r.chargingSkill || !sameCombo(r.chargingCombo, input.combo)) {
        fail('蓄力后不可变更组合，请取消后重试');
      }
      const release={type:'shoot',power:chargePower(now-r.charge),angle,direction,
        skill:r.chargingSkill,combo:r.chargingCombo} as const;
      if(input.live===true) {
        const actor=a.players.find(p=>p.id===id)!;
        rule(()=>validateShot(actor,release.skill,release.combo));
        r.pendingVolley=rule(()=>beginVolley(a,id,release,now));
        r.charge=0;
        this.advanceVolley(r,now);
        return;
      }
      rule(()=>act(a,id,release));
      r.charge = 0;
    } else {
      const locked=r.committed;
      if(locked) {
        if(input.type==='skill') fail('本回合已选定技能，不能更换');
        if(input.type==='tactic' && rule(()=>tacticState(a.players.find(p=>p.id===id)!,input.id)).endsTurn)
          fail('本回合已选定技能，不能更换');
      }
      rule(() => act(a, id, input));
      // Moves and instant tactics must leave enough stamina to complete the locked shot.
      if(locked && a.turn===turn && a.active===id && a.status==='playing' && input.type!=='skip') {
        const actor=a.players.find(p=>p.id===id)!;
        rule(()=>locked.plane ? validatePlane(actor) : validateShot(actor,locked.skill,locked.combo));
      }
    }
    this.recordLesson(r,input);
    this.check(r, turn, seq);
  }
  private remove(r: RecordRoom, id: string) {
    const seat = r.seats.find((s) => s.id === id);
    if (!seat) return fail('该席位已离开');
    // A departure must not discard an already accepted release.
    if(r.pendingVolley) this.advanceVolley(r,this.clock(),true);
    // The final seat cannot delete an already earned, not-yet-picked reward.
    if(r.phase==='result' && r.duelAwards && r.seats.length===1) this.finishDuelCards(r);
    // Forfeits count even when the last human leaves a bot match.
    if(r.duel && !r.duel.lesson && r.phase==='battle') recordDuel(this.store,r.match,id,false);
    r.seats = r.seats.filter((s) => s.id !== id);
    if (!r.seats.length) return;
    if (r.owner === id) r.owner = (r.seats.find((s) => this.online(s.id)) ?? r.seats[0]!).id;
    r.notice = seat.name + ' 离开了房间';
    if(r.duel && r.phase==='lobby') {
      if(r.duel.size===4) r.seats.find(s=>s.id===r.owner)!.slot=0;
      // A change of team size always cancels the queued request.
      this.stopSearch(r,r.notice);
      return;
    }
    if(r.duel && r.phase==='loading') {
      // Never put a former opponent into a teammate slot. If a replacement
      // cannot be assigned, abort loading instead of starting an uneven game.
      const bot=pickBot(this.store,this.busyBots());
      if(!bot) r.seats=[];
      else {
        r.duel.bots.push({...bot,team:seat.team!,slot:seat.slot});
        if(r.seats.every(s=>s.loaded)) this.launch(r);
      }
      return;
    }
    if (r.phase === 'loading') this.reset(r, '队员离开，请重新准备');
    if (r.phase === 'battle') {
      const { turn, seq } = r.arena!;
      const wait = Math.max(0, r.opensAt - this.clock());
      abandon(r.arena!, id);
      this.check(r, turn, seq);
      if (wait && (turn !== r.arena!.turn || (r.duel && r.arena!.status!=='playing'))) {
        r.opensAt += wait;
        if (r.deadline) r.deadline += wait;
      }
    }
  }
  evict(id:string, mode?:'pve'|'pvp') {
    const current=this.mine(id);
    if(mode && (!current || !!current.duel!==(mode==='pvp'))) return;
    if(current) {
      this.remove(current,id);
      this.persist(current);
    }
    this.seen.delete(id);
  }
  // Called when a new document takes control, including a browser refresh mid-hold.
  reconnect(id: string) {
    this.seen.set(id, this.clock());
    this.store.transaction(() => {
      const r = this.mine(id);
      if (!r) return;
      if (r.phase === 'battle' && !r.pendingVolley && r.arena!.active === id && this.clock()<r.deadline) {
        this.cancelCharge(r);
        r.token = randomUUID();
      }
      this.resume(r);
      this.persist(r);
    });
  }
  private resume(r: RecordRoom) {
    if (r.deadline) return;
    if (r.phase === 'battle') this.nextTurn(r);
  }
  tick(): boolean {
    let changed = false;
    const now = this.clock();
    const rooms=this.rooms();
    const busy=this.busyBots(rooms);
    for (const r of rooms) {
      const expired = r.duel && r.phase==='loading' ? [] :
        r.seats.filter((s) => now - (this.seen.get(s.id) ?? 0) > 60_000);
      if (!expired.length && (!r.deadline || now < r.deadline)) continue;
      this.store.transaction(() => {
        for (const s of expired) {
          if(!r.seats.length) break;
          this.remove(r, s.id);
        }
        if (r.seats.length && r.deadline && now >= r.deadline) {
          if(r.duel && r.phase==='lobby') {
            this.fillOpponents(r,busy);
          } else if(r.duel && (r.phase==='loading' || r.phase==='result')) {
            if(r.phase==='result' && r.duelAwards && !r.deck!.revealed) this.finishDuelCards(r);
            else r.seats=[];
          } else if (r.phase === 'battle' && r.pendingVolley) {
            this.advanceVolley(r,now);
          } else if (r.phase === 'battle') {
            const a = r.arena!, { turn, seq } = a;
            if(r.duel?.bots.some(bot=>bot.id===a.active)) botTurn(a);
            else act(a, a.active, { type: 'skip' });
            this.check(r, turn, seq);
          } else if (r.phase === 'result' && r.deck) this.finishCards(r);
          else if (r.phase === 'loading') this.reset(r, '加载超时，请重新准备');
        }
        this.persist(r);
        changed = true;
      });
    }
    for(const [id,v] of this.visitors) if(now-v.at>=10_000) this.visitors.delete(id);
    for (const [id, time] of this.seen) if (now - time > 60_000) this.seen.delete(id);
    return changed;
  }
  execute(id: string, e: Envelope): Snapshot {
    const c = e?.command;
    if (e?.version !== CONTENT_VERSION) fail('版本已更新，请刷新游戏');
    if (typeof e.nonce !== 'string' || !/^[a-zA-Z0-9_-]{12,80}$/.test(e.nonce) || !c || typeof c.type !== 'string')
      fail('操作格式无效', 400);
    this.seen.set(id, this.clock());
    this.store.transaction(() => {
      const fingerprint = digest(e);
      const prior = this.db.prepare('SELECT fingerprint FROM requests WHERE user=? AND nonce=?').get(id, e.nonce);
      if (prior) {
        if (prior.fingerprint !== fingerprint) fail('重复的操作编号');
        return;
      }
      this.apply(id, e);
      this.db.prepare('INSERT INTO requests(user,nonce,fingerprint,created) VALUES (?,?,?,?)').run(id, e.nonce, fingerprint, this.clock());
    });
    return this.state(id);
  }
  private apply(id: string, e: Envelope): void {
    const c = e.command;
    const current = this.mine(id);
    if(c.type==='duelQuick') {
      if(current || e.room) fail('请先离开原房间');
      const party=this.rooms().find(r=>this.openParty(r));
      if(!party) return fail('暂时没有空闲席位，请创建房间');
      return this.apply(id,{...e,command:{type:'join',duel:true,code:party.code,password:''}});
    }
    if ((current?.code ?? '') !== e.room) fail('房间已经改变');
    if(c.type==='join' && (typeof c.code!=='string' || !/^\d{5}$/.test(c.code))) fail('请输入五位房间号');
    const destination=c.type==='join' ? this.find(c.code) : undefined;
    const duel=c.type==='match' || c.type==='duelCreate' || !!current?.duel || !!destination?.duel;
    if(duel && c.type!=='leave' && until(this.store,id,'pvp')) fail('当前账号暂时无法参加 PVP',403);
    if(c.type==='duelProgress') {
      if(!current?.duel || current.phase!=='loading' || current.token!==c.token) return fail('加载已结束');
      if(!Number.isInteger(c.percent)||c.percent<1||c.percent>=100) fail('进度无效',400);
      const seat=current.seats.find(s=>s.id===id)!;
      if(!seat.loaded && c.percent>(seat.loadPercent??0)) {
        seat.loadPercent=c.percent;
        this.persist(current);
      }
      return;
    }
    const kit=c.type==='skills' || (c.type==='edit' && (c.action?.type==='equipTactics' || c.action?.type==='upgradeTactic'));
    if(current?.duel && kit && current.duel.searching) fail('请先取消匹配');
    if(current?.duel && !kit && c.type!=='play' && c.type!=='loaded' && c.type!=='leave' && !(c.type==='flip' && current.duelAwards))
      return this.duelLobby(current,id,e);
    if (c.type === 'edit') {
      if (current && current.phase !== 'lobby') fail('战局中不能变更装备');
      const p = this.store.profile(id),
        before = wallet(p);
      if (digest(p) !== c.profileKey) fail('资料已变更，请刷新后确认');
      const excess:Attachment[]=[];
      rule(() => tradeAction(this.store, p, c.action,excess,this.clock()));
      storeOverflow(this.store,id,excess);
      dressed(this.store,id,c.action);
      // Same write transaction as the card and ledger. Public lookups use users.name.
      if (c.action.type==='rename') {
        this.db.prepare('UPDATE users SET name=? WHERE id=?').run(p.name,id);
        if (current) current.seats.find(s=>s.id===id)!.name=p.name;
      }
      this.audit(id, e.nonce, c.action, before, p);
      // Consume the card, update every outfit and revoke credentials in one transaction.
      if (c.action.type==='changeGender') this.store.revokeLogins(id);
      if (current) {
        const seat=current.seats.find(s=>s.id===id)!;
        if(c.action.type==='equipTactics') seat.skills=p.skills!;
        seat.ready=false;
        this.persist(current);
      }
      return;
    }
    if(c.type==='signal' && until(this.store,id,'mute')) fail('禁言期间不能发送消息',403);
    if(!duel && c.type!=='leave' && until(this.store,id,'pve')) fail('当前账号暂时无法参加 PVE',403);
    if (c.type === 'match' || c.type === 'duelCreate' || c.type === 'create' || c.type === 'join') {
      if (current) fail('请先离开原房间');
      const p = this.store.profile(id);
      const seat = makeSeat(id, p.name, p.skills);
      if (c.type !== 'join') {
        const pvp=c.type!=='create';
        if(pvp) seat.team=0;
        if (c.type==='create' && typeof c.solo !== 'boolean') fail('房间类型无效', 400);
        let code: string;
        do {
          code = String(randomInt(10000, 100000));
        } while (this.find(code));
        const r: RecordRoom = {
          ...(pvp ? {dungeon:duelMap,stage:1 as const,practice:false,
            duel:{since:this.clock(),searching:false,bots:[]}} : selection(c)),
          version: CONTENT_VERSION,
          code,
          revision: 0,
          owner: id,
          seats: [seat],
          solo: pvp || c.solo,
          secret: pvp ? '' : password(c.password),
          phase: 'lobby',
          match: '',
          token: '',
          charge: 0,
          opensAt: 0,
          deadline: 0,
          partySize: pvp ? 2 : 1,
          initialHp: 0,
          priorRounds: 0,
          notice: '房间已创建',
        };
        if(r.duel && needsMentor(this.store,id)) r.duel.lesson={shots:0,flew:false,ultimate:false};
        if(c.type==='match') return this.search(r);
        if(c.type==='duelCreate') return this.persist(r);
        if (!eligible(p, r)) fail('需要 '+requiredLevel(dungeonFor(r.dungeon),r.difficulty)+' 级，正式挑战还需通过前置副本与上一难度');
        if(c.boss!==undefined) this.chooseBoss(r,c.boss,e.nonce);
        this.persist(r);
      } else {
        const r = destination;
        if (!r || r.phase !== 'lobby' || r.duel?.searching) return fail('房间不存在、正在匹配或已开战');
        if (c.duel!==undefined && c.duel!==!!r.duel) fail('房间类型已改变');
        if (c.inviter!==undefined && (!r.duel || !r.seats.some(s=>s.id===c.inviter))) fail('竞技邀请已过期');
        if (r.duel) {
          if(r.duel.partnerSlot===0 || r.duel.size===1) fail('席位已关闭');
          if(r.duel.lesson || needsMentor(this.store,id)) fail('请先单人完成首场教学赛，再组队对战');
          const slot=this.freeSlots(r)[0];
          if(!slot) fail('己方队伍已满');
          if(r.duel.size===4) seat.slot=slot;
          seat.team=0;
          r.seats.push(seat);
          this.stopSearch(r,seat.name+' 加入了队伍');
          return this.persist(r);
        }
        if (r.seats.length >= 4) fail('房间已满');
        if (r.secret) {
          const check = password(c.password, r.secret.split('.')[0]);
          if (!check || !timingSafeEqual(Buffer.from(r.secret), Buffer.from(check))) fail('房间密码错误', 403);
        }
        if (!eligible(p, r)) fail('尚未解锁该副本，请确认等级和通关记录');
        r.seats.push(seat);
        r.notice = seat.name + ' 加入了队伍';
        this.persist(r);
      }
      return;
    }
    const r = current;
    if (!r) return fail('未加入房间');
    const me = r.seats.find((s) => s.id === id)!;
    if (c.type === 'leave') this.remove(r, id);
    else if (c.type === 'play') this.play(r, id, c.token, c.input);
    else if (c.type === 'flip') {
      const deck=r.deck, now=this.clock();
      if (!deck || r.phase!=='result' || c.token!==r.token || deck.revealed ||
          now<deck.opens || now>=r.deadline) return fail('翻卡尚未开始或已结束');
      if (!Number.isInteger(c.index) || !deck.cards[c.index] || deck.cards[c.index]!.owner) fail('请选择未翻开的卡片');
      if (this.picksLeft(deck,id)<=0) fail('翻卡次数已用完');
      if(r.duelAwards && !r.duelAwards.some(s=>s.id===id)) fail('当前席位没有竞技翻卡奖励');
      this.grant(r,me,c.index);
      if ((r.duelAwards??r.seats).every(s=>!this.picksLeft(deck,s.id))) {
        if(r.duelAwards) this.finishDuelCards(r);
        else this.reveal(r);
      }
    }
    else if (c.type === 'pause') fail('限时战斗不能暂停');
    else if (c.type === 'loaded') {
      if (r.phase !== 'loading' || c.token !== r.token) fail('加载已结束');
      me.loaded = true;
      if(r.duel) me.loadPercent=100;
      if (r.seats.every((s) => s.loaded)) this.launch(r);
    } else {
      if (e.revision !== r.revision) fail('房间已更新，请重新确认');
      if (c.type === 'revive') {
        if(r.owner!==id) fail('仅房主可为全队复活',403);
        if(r.phase!=='result' || r.arena?.status!=='lost' || c.token!==r.token || this.clock()<r.opensAt)
          fail('仅在本关失败结算时可以复活');
        this.pay(r,'revive',c.currency,e.nonce);
        this.reset(r,'全队已复活 · 整备后重试第 '+stageNumber({dungeonId:r.dungeon,stage:r.stage,difficulty:r.difficulty})+' 关');
      } else if (c.type === 'return') {
        if (r.phase !== 'result' || r.owner !== id) fail('请等待房主返回整备');
        if (r.deadline) fail('胜利演出结束后自动返回');
        this.firstStage(r);
        this.reset(r, '已返回整备 · 从第一关重新出发');
      } else {
        if (r.phase !== 'lobby') fail('房间已经开战');
        if (c.type === 'signal') {
          if (!Number.isInteger(c.index) || !signals[c.index]) fail('队伍消息无效');
          r.notice = me.name + '　' + signals[c.index];
        } else if (c.type === 'ready') {
          if (typeof c.ready !== 'boolean' || r.owner === id) fail('准备状态无效');
          if (!eligible(this.store.profile(id), r)) fail('尚未解锁这个副本');
          me.ready = c.ready;
        } else if (c.type === 'skills') {
          me.skills = rule(() => skillLoadout(c.skills));
          const p=this.store.profile(id);
          p.skills=me.skills;
          this.store.save(id,p);
          me.ready = false;
        } else {
          if (r.owner !== id) fail('仅房主可管理房间', 403);
          switch (c.type) {
            case 'map':
              if (!eligible(this.store.profile(id),selection(c))) fail('等级不足或副本未解锁');
              if(c.boss!==undefined && c.dungeon===r.dungeon && (c.difficulty??'easy')===r.difficulty &&
                 r.stage===stageOrder(dungeonFor(r.dungeon),r.difficulty).at(-1)) fail('已在首领关');
              Object.assign(r, selection(c));
              this.firstStage(r);
              delete r.lastMatch;
              this.reset(r, '房主已换图，请重新准备');
              if(c.boss!==undefined) this.chooseBoss(r,c.boss,e.nonce);
              break;
            case 'password':
              r.secret = password(c.password);
              break;
            case 'start':
              this.begin(r);
              break;
            case 'kick':
              if (c.id === id) fail('请使用离开房间');
              this.remove(r, c.id);
              break;
            case 'transfer':
              if (!r.seats.some((s) => s.id === c.id)) fail('队员已离开');
              r.owner = c.id;
              me.ready = false;
              break;
            default:
              fail('未知操作', 400);
          }
        }
      }
    }
    this.persist(r);
  }
  state(id: string): Snapshot {
    this.seen.set(id, this.clock());
    const profile = this.store.profile(id);
    const r = this.mine(id);
    let room: Room | null = null;
    const rooms: Listing[] = [];
    if (r) {
      this.visitors.delete(id);
      if (!r.deadline && r.phase === 'battle') {
        this.store.transaction(() => {
          this.resume(r);
          this.persist(r);
        });
      }
      const now = this.clock(), duelAward=r.duelAwards?.find(entry=>entry.id===id);
      const locked=r.phase==='battle' && r.arena?.active===id && !r.pendingVolley ? r.committed : undefined;
      room = {
        ...checkpoint(r),
        code: r.code,
        solo: r.solo,
        owner: r.owner,
        locked: Boolean(r.secret),
        revision: r.revision,
        phase: r.phase,
        match: r.match,
        token: r.token,
        arena: r.arena && r.duel ? duelView(r.arena,id) : r.arena,
        duel: r.duel && {
          mapId:r.arena?.terrain?.mapId ?? (r.duel.seed===undefined?undefined:pickDuelMap(r.duel.seed).id),
          indestructible:r.duel.indestructible, size:r.duel.size, closedSlots:r.duel.closedSlots, partnerSlot:r.duel.partnerSlot, chosenMap:r.duel.chosenMap,
          searching:r.duel.searching,lesson:r.duel.lesson,
          waitedMs:r.duel.searching ? Math.max(0,now-r.duel.since) : 0,
        },
        notice: r.notice,
        volley: r.pendingVolley && volleyView(r.arena!,r.pendingVolley,id,now),
        partySize: r.partySize,
        paused: false,
        playbackMs: Math.max(0, r.opensAt - now),
        chargingPlane: r.charge ? r.chargingPlane : !!locked?.plane,
        chargingId: r.charge ? r.arena!.active : '',
        chargingCombo: r.charge ? r.chargingCombo : locked?.combo,
        chargingSkill: r.charge ? r.chargingSkill : locked?.skill,
        chargeMs: r.charge ? now-r.charge : undefined,
        remainingMs: r.charge ? r.frozen! : Math.max(0, r.deadline - Math.max(now, r.opensAt)),
        duelSettlement: duelAward && r.deck && {
          xp:duelAward.xp,gold:duelAward.gold,
          introMs:Math.max(0,r.deck.opens-now),
          pickMs:r.deck.revealed?0:Math.max(0,r.deadline-now),
        },
        board: r.deck && {
          introMs: Math.max(0,r.deck.opens-now),
          picks: r.deck.picks, revealed: r.deck.revealed,
          cards: r.deck.cards.map(card=>(!r.duelAwards && r.deck!.revealed) || card.owner ? face(card,this.store) : null),
        },
        seats: r.seats.map((s) => {
          const p = s.id === id ? profile : this.store.profile(s.id);
          const vip=vipInfo(p,this.clock());
          return {
            ...s,
            ...(vip.active?{vipLevel:vip.level}:{}),
            online: this.online(s.id),
            eligible: !!r.duel || eligible(p, r),
            gender: p.gender,
            bubble: p.pack.bubble,
            outfit: p.outfit,
            look: visibleLook(p),
            fashionGlow: fashionGlow(p),
            weapon: p.weapon,
            form: weaponForm(p.weapons[p.weapon]!), weaponLevel:p.weapons[p.weapon]!.level,
            level: p.level,
            pet: p.pet,
            petLevel: p.pets[p.pet]?.level,
          };
        }),
      };
      for(const bot of r.duel?.bots??[]) room.seats.push({
        ...makeSeat(bot.id,bot.name),team:bot.team,slot:bot.slot,ready:true,loaded:true,online:true,
        eligible:true,gender:bot.gender,level:bot.level,weapon:bot.weapon,...botAppearance(bot),
        outfit:bot.outfit,look:presetLook(bot.outfit)});
      // A long battle can outlast a trial. Refresh the public title without changing combat stats.
      if (room.arena) for (const player of room.arena.players) {
        const seat=room.seats.find(member=>member.id===player.id);
        if (!seat) continue;
        if (seat.vipLevel) player.vipLevel=seat.vipLevel;
        else delete player.vipLevel;
      }
      if (r.lastMatch && (r.phase === 'result' || r.phase === 'lobby')) {
        const row = this.db
          .prepare('SELECT won,stars,rounds,reward FROM results WHERE user=? AND match=?')
          .get(id, r.lastMatch);
        if (row) room.result = {
          won: Boolean(row.won),
          stars: Number(row.stars),
          rounds: Number(row.rounds),
          reward: String(row.reward),
        };
      }
    } else {
      for (const {r:item,host} of this.listedRooms()) {
        rooms.push({...checkpoint(item),code:item.code,...host,count:item.seats.length,locked:Boolean(item.secret)});
      }
    }
    const serverTime=this.clock();
    return { version: CONTENT_VERSION, serverTime, questRevision:questRevision(this.store),
      questClaimable:questClaimable(this.store,id),overflow:latestOverflow(this.store,id),marketRevision:playerCatalog(this.store,serverTime).data.revision,pvpUntil:until(this.store,id,'pvp'),self: id, profile, profileKey: digest(profile), journey:journey(this.store,id), room, rooms };
  }
}
