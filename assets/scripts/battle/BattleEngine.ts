import { Actor, DungeonConfig, GameContent, GameEvent, Loadout, MapConfig, Phase, Point, Projectile, SkillConfig, WeaponConfig } from '../types/GameTypes';
import { EventBus } from '../core/EventBus';
import { StateMachine } from '../core/StateMachine';
import { Random } from '../core/Random';
import { createPlayer } from '../player/PlayerFactory';
import { createMonster } from '../monster/MonsterFactory';
import { actorCollisionVolumes, advance, collision, FIXED_STEP, launchVelocity } from '../terrain/Trajectory';
import { solveAim } from '../ai/MonsterAI';
import { applyStatus, availableSkill } from '../skill/SkillSystem';

const phases: Record<Phase, readonly Phase[]> = {
  aiming: ['projectile', 'settling', 'victory', 'defeat'],
  projectile: ['settling', 'victory', 'defeat'],
  settling: ['aiming', 'enemyThinking', 'victory', 'defeat'],
  enemyThinking: ['projectile', 'settling', 'victory', 'defeat'],
  victory: [], defeat: []
};
export class BattleEngine {
  readonly events = new EventBus<GameEvent>();
  readonly state = new StateMachine<Phase>('aiming', phases);
  readonly actors: Actor[];
  readonly map: MapConfig;
  readonly player: Actor;
  readonly cooldowns: Record<string, number> = {};
  readonly skills: SkillConfig[];
  round = 1;
  mana: number;
  angle = 45;
  power = 650;
  selectedSkill = 'seed';
  projectile: Projectile | null = null;
  activeActorId = 'player';
  readonly weapon: WeaponConfig;
  wind = 0;
  movementLeft = 90;
  private readonly random: Random;
  private timer = 0;
  private accumulator = 0;
  private enemyQueue: string[] = [];
  private afterPlayer = false;

  constructor(readonly content: GameContent, readonly dungeon: DungeonConfig, seed = Date.now(), loadout?: Loadout) {
    const map = content.maps[dungeon.mapResource];
    if (!map) throw new Error(`地图缺失 ${dungeon.mapResource}`);
    this.map = map;
    this.random = new Random(seed);
    this.player = createPlayer(content, dungeon.playerPosition, loadout);
    this.weapon = this.player.appearance!.weapon;
    this.rollWind();
    this.actors = [this.player, ...dungeon.monsters.map((spawn, index) => {
      const config = content.monsters.find(monster => monster.id === spawn.type);
      if (!config) throw new Error(`怪物缺失 ${spawn.type}`);
      return createMonster(config, spawn.position, index);
    })];
    this.skills = content.player.skills.map(id => content.skills.find(skill => skill.id === id)!);
    this.selectedSkill = this.skills[0]!.id;
    this.mana = content.player.mana;
    this.aimAt(this.actors[1]!);
  }
  get phase(): Phase { return this.state.current; }
  get finished(): boolean { return this.phase === 'victory' || this.phase === 'defeat'; }
  get currentSkill(): SkillConfig { return this.skills.find(skill => skill.id === this.selectedSkill)!; }
  get livingMonsters(): Actor[] { return this.actors.filter(actor => actor.team === 'monster' && actor.hp > 0); }
  get activeActor(): Actor { return this.actors.find(actor => actor.id === this.activeActorId) ?? this.player; }
  setAim(angle: number, power: number): void {
    if (this.phase !== 'aiming' || !Number.isFinite(angle) || !Number.isFinite(power)) return;
    this.angle = Math.max(15, Math.min(80, angle));
    this.power = Math.max(280, Math.min(840, power));
  }
  aimAt(target: Point): void {
    const aim = solveAim(this.origin(this.player), target);
    this.setAim(aim.angle, aim.power);
  }
  /** 每轮有限移动，地图障碍和敌方占位会阻止移动；消耗实际位移而非按键次数。 */
  movePlayer(distance: number): number {
    if (this.phase !== 'aiming' || !Number.isFinite(distance)) return 0;
    const delta = Math.sign(distance) * Math.min(Math.abs(distance), this.movementLeft);
    let remaining = Math.abs(delta), moved = 0;
    while (remaining > 0) {
      const step = Math.sign(delta) * Math.min(remaining, 2);
      const next = this.player.x + step;
      if (next < 65 || next > 500 || this.livingMonsters.some(actor => Math.abs(actor.x - next) < actor.radius + this.player.radius) || this.map.obstacles.some(rect => next + this.player.radius > rect.x && next - this.player.radius < rect.x + rect.width && this.player.y + this.player.radius > rect.y)) break;
      this.player.x = next; moved += Math.abs(step); remaining -= Math.abs(step);
    }
    this.movementLeft -= moved;
    return moved === 0 ? 0 : Math.sign(delta) * moved;
  }
  private rollWind(): void { this.wind = Math.round((this.random.next() * 2 - 1) * (this.dungeon.wind ?? 0)); }
  selectSkill(id: string): boolean {
    if (this.phase !== 'aiming' || !this.skills.some(skill => skill.id === id)) return false;
    this.selectedSkill = id;
    return true;
  }
  canUse(skill = this.currentSkill): boolean { return this.phase === 'aiming' && availableSkill(skill, this.mana, this.cooldowns); }
  fire(): boolean {
    const skill = this.currentSkill;
    if (!this.canUse(skill)) {
      if (this.phase === 'aiming') this.events.emit({ type: 'message', text: '能量不足或技能正在冷却。' });
      return false;
    }
    this.mana -= skill.cost;
    // 冷却在下一次玩家回合开始递减，因此 +1 表示完整跳过指定回合数。
    if (skill.cooldown) this.cooldowns[skill.id] = skill.cooldown + 1;
    this.afterPlayer = true;
    if (skill.type === 'projectile') {
      this.launch(this.player, this.angle, this.power, skill);
    } else {
      if (skill.type === 'heal') {
        const healed = Math.min(skill.damage, this.player.maxHp - this.player.hp);
        this.player.hp += healed;
        this.events.emit({ type: 'heal', actorId: this.player.id, value: healed, position: { x: this.player.x, y: this.player.y - 30 } });
      } else if (skill.status) applyStatus(this.player, skill.status.kind, skill.status.turns, skill.status.value);
      this.events.emit({ type: 'impact', position: this.player, color: skill.color });
      this.settle();
    }
    return true;
  }
  update(dt: number): void {
    if (this.finished || !Number.isFinite(dt) || dt <= 0) return;
    // 后台挂起恢复时不补跑数分钟战斗，避免玩家回来发现已失败。
    this.accumulator += Math.min(dt, 0.25);
    while (this.accumulator >= FIXED_STEP && !this.finished) {
      this.accumulator -= FIXED_STEP;
      this.tick(FIXED_STEP);
    }
  }
  private tick(dt: number): void {
    if (this.phase === 'projectile' && this.projectile) {
      const projectile = this.projectile;
      const before = advance(projectile, dt);
      const hit = collision(before, projectile, this.actors, this.map);
      if (hit) this.impact(projectile, hit.point, hit.actor);
      else if (projectile.age > 6 || projectile.x < -100 || projectile.x > 1380 || projectile.y > 720) {
        this.projectile = null;
        this.events.emit({ type: 'message', text: projectile.team === 'player' ? '种子飞远了，下回合再试试！' : '躲过一击！' });
        this.settle();
      }
    } else if (this.phase === 'settling' || this.phase === 'enemyThinking') {
      this.timer -= dt;
      if (this.timer > 0) return;
      if (this.phase === 'settling') this.advanceTurn();
      else this.enemyAction();
    }
  }
  private origin(actor: Actor): Point {
    return { x: actor.x + (actor.team === 'player' ? 1 : -1) * (actor.radius + 9), y: actor.y - 16 };
  }
  private launch(actor: Actor, angle: number, power: number, skill: Pick<SkillConfig, 'id' | 'damage' | 'color'>): void {
    const velocity = launchVelocity(angle, power, actor.team === 'player' ? 1 : -1);
    const weapon = actor.team === 'player' ? this.weapon : undefined;
    const damage = weapon ? Math.round(skill.damage * weapon.damage / this.skills[0]!.damage) : skill.damage;
    const basic = skill.id === this.skills[0]!.id;
    this.projectile = { ...this.origin(actor), vx: velocity.x, vy: velocity.y,
      radius: weapon?.projectileRadius ?? 8, age: 0, ownerId: actor.id, team: actor.team, skillId: skill.id,
      damage, color: basic && weapon ? weapon.color : skill.color, wind: this.wind,
      effect: weapon?.effect, blastRadius: weapon ? (this.currentSkill.blastRadius + weapon.blastBonus) : 25 };
    this.state.change('projectile');
  }
  private impact(projectile: Projectile, point: Point, direct?: Actor): void {
    const skill = this.content.skills.find(item => item.id === projectile.skillId);
    const radius = projectile.blastRadius ?? skill?.blastRadius ?? 25;
    for (const actor of this.actors) {
      if (actor.hp <= 0 || actor.team === projectile.team) continue;
      if (actor.id === direct?.id || actorCollisionVolumes(actor).some(volume => Math.hypot(volume.center.x - point.x, volume.center.y - point.y) <= radius + volume.radius)) {
        this.damage(actor, projectile.damage);
        if (actor.hp > 0 && skill?.status) applyStatus(actor, skill.status.kind, skill.status.turns, skill.status.value);
      }
    }
    this.projectile = null;
    this.events.emit({ type: 'impact', position: point, color: projectile.color, effect: projectile.effect });
    if (!this.checkResult()) this.settle();
  }
  private damage(actor: Actor, value: number, ignoreShield = false): void {
    const shield = ignoreShield ? 0 : actor.statuses.find(status => status.kind === 'shield')?.value ?? 0;
    const actual = Math.min(actor.hp, Math.max(1, Math.round(value * (1 - shield))));
    actor.hp -= actual;
    this.events.emit({ type: 'damage', actorId: actor.id, value: actual, position: { x: actor.x, y: actor.y - actor.radius } });
  }
  private settle(): void { this.state.change('settling'); this.timer = 0.55; }
  private advanceTurn(): void {
    if (this.checkResult()) return;
    if (this.afterPlayer) {
      this.enemyQueue = this.livingMonsters.map(actor => actor.id);
      this.afterPlayer = false;
    }
    let enemy: Actor | undefined;
    while (this.enemyQueue.length && !enemy) {
      const id = this.enemyQueue.shift();
      enemy = this.actors.find(actor => actor.id === id && actor.hp > 0);
    }
    if (enemy) {
      this.activeActorId = enemy.id;
      this.startStatuses(enemy);
      if (this.checkResult()) return;
      if (enemy.hp <= 0) { this.timer = 0.2; return; }
      this.state.change('enemyThinking');
      this.timer = 0.8;
      this.events.emit({ type: 'turn', actorId: enemy.id, round: this.round });
      return;
    }
    this.round++;
    if (this.round > this.dungeon.victory.maxRounds) { this.finish(false); return; }
    this.activeActorId = this.player.id;
    this.movementLeft = 90;
    this.rollWind();
    this.startStatuses(this.player);
    if (this.checkResult()) return;
    this.mana = Math.min(this.content.player.mana, this.mana + 1);
    for (const id of Object.keys(this.cooldowns)) this.cooldowns[id] = Math.max(0, this.cooldowns[id]! - 1);
    // 上回合耗尽的技能不能造成“攻击失效”；自动回到永远可用的基础种子弹。
    if (!availableSkill(this.currentSkill, this.mana, this.cooldowns)) this.selectedSkill = this.skills[0]!.id;
    this.state.change('aiming');
    this.events.emit({ type: 'turn', actorId: this.player.id, round: this.round });
  }
  private startStatuses(actor: Actor): void {
    for (const status of actor.statuses) {
      if (status.kind === 'burn') this.damage(actor, status.value, true);
      status.turns--;
    }
    actor.statuses = actor.statuses.filter(status => status.turns > 0);
  }
  private enemyAction(): void {
    const actor = this.activeActor;
    if (actor.hp <= 0) { this.settle(); return; }
    const config = this.content.monsters.find(monster => monster.id === actor.kind)!;
    const aim = solveAim(this.origin(actor), this.player);
    const enraged = actor.boss && actor.hp <= actor.maxHp * 0.5;
    const spread = (this.random.next() - 0.5) * 2 * config.aimError;
    if (enraged) this.events.emit({ type: 'message', text: '守林者进入暮光狂怒，伤害提升！' });
    this.launch(actor, aim.angle + spread, aim.power, { id: 'monster-shot', damage: actor.damage + (enraged ? 6 : 0), color: actor.color });
  }
  private checkResult(): boolean {
    if (this.finished) return true;
    if (this.player.hp <= 0) { this.finish(false); return true; }
    const victory = this.dungeon.victory.type === 'defeatBoss'
      ? !this.livingMonsters.some(actor => actor.boss)
      : this.livingMonsters.length === 0;
    if (victory) { this.finish(true); return true; }
    return false;
  }
  private finish(victory: boolean): void {
    this.projectile = null;
    this.state.change(victory ? 'victory' : 'defeat');
    this.events.emit({ type: 'finished', victory });
  }
  preview(): Point[] {
    if (this.phase !== 'aiming' || this.currentSkill.type !== 'projectile') return [];
    const velocity = launchVelocity(this.angle, this.power);
    const shot: Projectile = { ...this.origin(this.player), vx: velocity.x, vy: velocity.y,
      radius: this.weapon.projectileRadius, age: 0, ownerId: 'player', team: 'player', skillId: this.selectedSkill, damage: 0, color: '', wind: this.wind };
    const points: Point[] = [];
    for (let index = 0; index < 720; index++) {
      const previous = advance(shot, FIXED_STEP);
      if (index % 10 === 0) points.push({ x: shot.x, y: shot.y });
      const hit = collision(previous, shot, this.actors, this.map);
      if (hit) { points.push(hit.point); break; }
      if (shot.x > 1280 || shot.y > 720) break;
    }
    return points;
  }
}
