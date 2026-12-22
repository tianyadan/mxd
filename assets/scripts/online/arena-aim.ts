import { flightStride, type TimedFlight } from './flight-clock';
import { availableWalk, walkCost } from './combat';
import { abyss, duelSurface } from './duel-physics';
import type { Player } from './arena';
import { weaponTraits } from './arena-data';
import { FIXED_STEP, GRAVITY, launchVelocity, segmentCircle } from '../terrain/Trajectory';
import type { Aim, Arena, Direction, Flight, Point, Target } from './arena';

export const ground = 510;
const launchHeight = (p: Player) => (p.y ?? ground) - 42;
export function angleRange(weapon: string): [number, number] {
  return [...weaponTraits(weapon).angles];
}

export const screenWidth = 1280;
export const distanceUnit = screenWidth / 10;

export function previewWalk(a: Arena, p: Player, delta: number, reserved = 0) {
  const available = availableWalk(p, reserved);
  if (!available) throw new Error('移动体力不足');
  const direction: Direction = delta < 0 ? -1 : 1;
  const dx = direction * Math.min(Math.abs(delta), available);
  let x = Math.min(a.width - 60, Math.max(60, p.x + dx));
  for (const t of a.targets) {
    if (t.hp <= 0) continue;
    const gap = t.radius + 26;
    if (dx > 0 && t.x > p.x) x = Math.min(x, Math.max(p.x, t.x - gap));
    if (dx < 0 && t.x < p.x) x = Math.max(x, Math.min(p.x, t.x + gap));
  }
  let y=p.y ?? ground;
  if(a.terrain) {
    // Check every traversed column, not just the endpoint of a batched
    // network move. Small steps and slopes are walkable, walls and gaps
    // require another approach or a flight.
    const surface=duelSurface(a.terrain),end=x;
    x=p.x;
    while(direction*(end-x)>0) {
      const step=x+direction*Math.min(1,Math.abs(end-x));
      const next=surface.floor(step,y-72);
      if(next===undefined || next<y-5 || next>y+12 || !surface.fits(step,next)) break;
      x=step;
      y=next;
    }
  }
  const distance = Math.abs(x - p.x);
  return { x, ...(a.terrain ? {y} : {}), direction, distance, cost: walkCost(p.moved + distance) - walkCost(p.moved) };
}

// A single power curve for every direction, angle, wind and map. Keep the
// 30° no-wind reference points measured from the player's feet, with a 26 px
// hand offset and 34 px drop to the standard projectile's ground contact.
const powers = [0,14,20,25,29,32,36,39,42,45,48,50,53,55,58,60,63,65,67,69,71];
const speeds = powers.map((_,i) => {
  const dx = i*distanceUnit - 26;
  return i ? dx * Math.sqrt(GRAVITY/(1.5*(34+dx/Math.sqrt(3)))) : 0;
});

// Continue the last segment with the same initial slope, flattening smoothly
// towards 1510 at power 95 (roughly 15 distances at 75°) without a hard cap.
const last = powers.length-1;
const slope = (speeds[last]!-speeds[last-1]!)/(powers[last]!-powers[last-1]!);
const taper = slope/(1510-speeds[last]!) - 1/(95-powers[last]!);
function chartSpeed(power:number) {
  const extra = power-powers[last]!;
  if (extra>0) return speeds[last]! + slope*extra/(1+taper*extra);
  let i = 1;
  while (i < last && powers[i]! < power) i++;
  const t = (power - powers[i-1]!) / (powers[i]!-powers[i-1]!);
  return speeds[i-1]! + t*(speeds[i]!-speeds[i-1]!);
}

// Release power is quantized, so the solver can invert the exact same table.
const launchSpeeds = Array.from({length:101},(_,power)=>chartSpeed(power));
// Keep short throws unchanged. The top half of the charge bar extends
// the maximum level-ground range by 55% on the 24–28 distance maps.
const highlandSpeeds=launchSpeeds.map((v,i)=>v*(1+Math.max(0,i-50)/50*(Math.sqrt(1.55)-1)));
function speedTable(a:Arena) {
  return a.duel && a.partySize===8 ? highlandSpeeds : launchSpeeds;
}
function powerFor(speed:number,table=launchSpeeds) {
  let lo = 0, hi = table.length-1;
  while (hi-lo > 1) {
    const mid = (lo+hi) >> 1;
    if (table[mid]! < speed) lo = mid; else hi = mid;
  }
  return speed-table[lo]! < table[hi]!-speed ? lo : hi;
}

// Same-elevation, zero-wind reference for the in-game power chart.
export function referencePower(angle:number, distance:number,highland=false):number|null {
  const dx=distance*distanceUnit-26;
  const rad=angle*Math.PI/180, cos=Math.cos(rad);
  if (!Number.isFinite(dx) || dx<=0 || !Number.isFinite(rad) || cos<=0 || angle<0 || angle>=90) return null;
  const required=dx*Math.sqrt(GRAVITY/(2*cos*cos*(34+dx*Math.tan(rad))));
  const table=highland ? highlandSpeeds : launchSpeeds;
  return required>table[100]! ? null : powerFor(required,table);
}

// Signed world acceleration per displayed wind unit. A long high arc drifts
// about two distances per unit. A shorter flight experiences less drift.
const windAcceleration = (wind:number) => wind/10*19.5;

// The prone battle sprite is 78 units tall including hair and padding.
export const proneCenter = 37;
export const proneRadius = 24;

// The head and torso share one id. An area effect overlapping both still hits once.
export function volumes(t: Target, duel=false): { id: string; x: number; y: number; radius: number }[] {
  const { id, x } = t;
  const feet=t.footY ?? ground;
  if (duel && t.kind === 'enemy') return [
    { id, x, y: feet - proneCenter, radius: proneRadius }, { id, x, y: feet - 15, radius: 15 },
  ];
  if (t.stance !== undefined) return [t];
  if (t.guarded) return [{ ...t, y: ground-88, radius:65 }];
  if (t.kind === 'boss') return [
    { id, x, y: ground - 175, radius: 86 }, { id, x, y: ground - 78, radius: 78 },
  ];
  if (t.kind === 'enemy') return [
    { id, x, y: feet - 70, radius: 36 }, { id, x, y: feet - 30, radius: 29 },
  ];
  return [t];
}

// Mechanisms and sentinels use no HP. A defeated combatant, however,
// must not block a later shot even if it remains in the replay snapshot.
export function targetable(t:Target) {
  return t.kind!=='plate' && (t.hp>0 || t.kind==='ground' || t.kind==='mechanism' || t.stance!==undefined);
}

// Suppressed sentinels still intercept a shot, but cannot be selected by a tactic.
export function visibleEnemy(t:Target) {
  return !t.hidden && (t.kind==='enemy'||t.kind==='boss') && (t.hp>0 || !!t.stance);
}

// The hand position and hit volumes are independent of the costume and VFX.
export function trajectory(a: Arena, angle: number, power: number, direction: Direction = 1, afterMs=0): Flight {
  const player = a.players.find(p => p.id === a.active);
  if (!player) return { path: [], hit: '', simMs:0 };
  return traceFlight(a,player,angle,power,direction,'shot',afterMs);
}

// Only collision policy differs. The hand, power curve, wind, swept radius,
// integration horizon and replay samples all belong to the same flight.
function traceFlight(a:Arena, player:Player, angle:number, power:number, direction:Direction, mode:'shot'|'plane', afterMs=0):Flight {
  const acceleration = windAcceleration(a.wind);
  const velocity = launchVelocity(angle, speedTable(a)[power] ?? chartSpeed(power), direction);
  const start = { x: player.x + 26 * direction, y: launchHeight(player) };
  const path: Point[] = [start];
  const radius = weaponTraits(player.weapon).radius;
  const floor = ground - radius;
  const surface=a.terrain && duelSurface(a.terrain);
  const barriers=mode==='plane' ? walls(a) : undefined;
  if(!afterMs && (surface || barriers)) {
    // An obstacle close enough to touch the actor can be thinner than
    // the hand offset. Do not start the projectile through that obstacle.
    const body={ x:player.x, y:start.y };
    const contact=surface?.sweep(body,start,radius) ?? Infinity;
    const wall=barriers ? wallContact(body,start,barriers) : Infinity;
    if(wall<=1 && wall<=contact) return {path:[body,{x:body.x+26*direction*wall,y:body.y}],hit:'wall',simMs:0};
    if(contact<=1) return {path:[body,{x:body.x+26*direction*contact,y:body.y}],hit:'',terrainHit:true,simMs:0};
  }
  const circles = mode==='plane' ? [] : a.targets.filter(t => t.kind!=='ground' && targetable(t)).flatMap(t=>volumes(t,!!a.duel));
  // The lower world boundary determines the time horizon, including arcs
  // far above the viewport. One extra step covers a sample exactly on it.
  const drop = (surface ? abyss : floor) - start.y;
  const landing = (Math.sqrt(velocity.y**2 + 2*GRAVITY*drop) - velocity.y) / GRAVITY;
  const steps = Math.ceil(landing/FIXED_STEP)+1;
  // A slower fork branch keeps its launch point and every sample already
  // flown. Test moved bodies and newly exposed surfaces only from contact on.
  const resume=afterMs/(FIXED_STEP*1000);
  // Once within reach, steer towards the nearest visible body. Keep
  // sweeping the curved path at the same frequency, including against walls.
  const seekers=mode==='shot' && (player.guided || player.soulBuff?.guide) ?
    a.targets.filter(visibleEnemy) : [];
  let lock:Target|undefined;
  let tangent:Point|undefined;
  let prev = start;
  for (let i = 1; i <= steps+(lock?40:0); i++) {
    const t = i * FIXED_STEP;
    const next = { x: start.x + velocity.x * t + acceleration * t * t / 2, y: start.y + velocity.y * t + GRAVITY * t * t / 2 };
    if(seekers.length && !lock) {
      let nearest=136;
      for(const target of seekers) {
        const d=Math.hypot(prev.x-target.x,prev.y-target.y);
        if(d<nearest) { lock=target; nearest=d; }
      }
      if(lock) tangent={x:next.x-prev.x,y:next.y-prev.y};
    }
    if(lock && tangent) {
      const dx=lock.x-prev.x, dy=lock.y-prev.y, d=Math.max(1,Math.hypot(dx,dy));
      const step=Math.max(5,Math.hypot(tangent.x,tangent.y));
      tangent.x=.62*tangent.x+.38*step*dx/d;
      tangent.y=.62*tangent.y+.38*step*dy/d;
      next.x=prev.x+tangent.x;
      next.y=prev.y+tangent.y;
    }
    if(i<=resume) {
      if(i%flightStride===0) path.push(next);
      prev=next;
      continue;
    }
    const skip=Math.max(0,resume-(i-1));
    if(skip) prev={x:prev.x+(next.x-prev.x)*skip,y:prev.y+(next.y-prev.y)*skip};
    let first = Infinity, hit = '';
    if (surface) first=surface.sweep(prev,next,radius);
    else if (next.y >= floor) {
      first = (floor - prev.y) / (next.y - prev.y);
      const x = prev.x + first * (next.x - prev.x);
      if(mode==='shot') hit = a.targets.find(item => item.kind === 'ground' && Math.abs(item.x - x) <= item.radius)?.id || '';
    }
    if(barriers) {
      const wall=wallContact(prev,next,barriers);
      if(wall<=1 && wall<=first) { first=wall; hit='wall'; }
    }
    for (const target of circles) {
      // On a player the explosion origin itself must enter the sprite.
      const fraction = segmentCircle(prev, next, target, target.radius + (a.duel ? 0 : radius));
      if (fraction !== null && fraction < first) { first = fraction; hit = target.id; }
    }
    // Keep the first sample outside the world, unless we actually landed or
    // hit something earlier in this step. Neither the viewport nor sky is solid.
    if (next.x < 0 || next.x > a.width || (surface && next.y > abyss)) {
      const edge = Math.min(next.x<0 || next.x>a.width ?
        ((next.x < 0 ? 0 : a.width) - prev.x) / (next.x - prev.x) : Infinity,
        surface && next.y>abyss ? (abyss-prev.y)/(next.y-prev.y) : Infinity);
      if (edge < first) {
        path.push(next);
        return { path, hit: '', offMap: true, simMs:t*1000 };
      }
    }
    if (first <= 1) {
      path.push({ x: prev.x + (next.x - prev.x) * first, y: prev.y + (next.y - prev.y) * first });
      const simMs = (i-1+skip+first*(1-skip))*FIXED_STEP*1000;
      return surface && !hit ? { path, hit, terrainHit:true, simMs } : { path, hit, simMs };
    }
    if (i % flightStride === 0) path.push(next);
    prev = next;
  }
  return {path,hit:'',offMap:true,simMs:steps*FIXED_STEP*1000};
}

// Solve for flight time at each angle, then verify the quantized shot against the
// same swept collision checks as the server. A hint cannot bypass a nearer target.
export function aim(a: Arena, targetId = a.recommended): Aim | null {
  const player = a.players.find(p => p.id === a.active);
  const target = a.targets.find(t => t.id === targetId);
  if (!target || !player || !targetable(target) || a.status !== 'playing') return null;
  const direction = target.x < player.x ? -1 : 1;
  const [min, max] = angleRange(player.weapon);
  const acceleration = windAcceleration(a.wind);
  // Probe a shallow arc first when already inside the target volume.
  if (target.kind==='enemy' && Math.abs(target.x-player.x)<190 &&
      trajectory(a,min,25,direction).hit===target.id) return {angle:min,power:25,direction};
  // 邻近目标可能遮住中心点。先试中线，再尝试圆内的边缘点，所有解都要通过完整碰撞复验。
  const edge = target.radius * .86;
  const offsets = target.kind === 'ground' ? [[0, 0], [edge, 0], [-edge, 0]] as const :
    [[0, 0], [edge, 0], [-edge, 0], [0, -edge], [0, edge]] as const;
  for (const [offsetX, offsetY] of offsets) {
    const dx = Math.abs(target.x - player.x) - 26 + offsetX;
    const dy = (target.kind === 'ground' ? ground - weaponTraits(player.weapon).radius : target.y + offsetY) - launchHeight(player);
    if (dx <= 0) continue;
    // Prefer a medium arc so both the target and the apex stay in view.
    for (let offset = 0; offset <= 2 * (max - min); offset++) {
      const angle = 48 + (offset % 2 ? -1 : 1) * Math.ceil(offset / 2);
      if (angle < min || angle > max) continue;
      const radians = angle * Math.PI / 180;
      const tangent = Math.tan(radians);
      const time2 = 2 * (dy + dx * tangent) / (GRAVITY + direction * acceleration * tangent);
      if (time2 <= 0 || !Number.isFinite(time2)) continue;
      const speed = (dx - direction * acceleration * time2 / 2) / (Math.cos(radians) * Math.sqrt(time2));
      if (speed<0) continue;
      const nearest = powerFor(speed,speedTable(a));
      // An adjacent integer can just clear a ledge blocking the center line.
      for (const power of [nearest,nearest-1,nearest+1]) {
        if (power < 0 || power > 100) continue;
        if (trajectory(a, angle, power, direction).hit === target.id) return { angle, power, direction };
      }
    }
  }
  return null;
}

// Flight uses world coordinates, independent of the phone's crop and zoom.
export const walls = (a: Arena) => [60, a.width - 60] as const;
export const wallTop = ground - 145;

function wallContact(from:Point,to:Point,barriers:ReturnType<typeof walls>) {
  const dx=to.x-from.x;
  if(!dx) return Infinity;
  const x=dx<0 ? barriers[0] : barriers[1];
  const u=(x-from.x)/dx;
  return u>=0 && u<=1 && from.y+(to.y-from.y)*u>=wallTop ? u : Infinity;
}

export interface PlaneRoute extends TimedFlight {
  hit: '' | 'ground' | 'wall';
  // Keep the physical endpoint intact. The character stands on the floor
  // below the projectile's centre, at a whole world column.
  landing?:Point;
  reason?:string;
}

export function planeRoute(a: Arena, angle: number, power: number, direction: Direction): PlaneRoute {
  const player = a.players.find(p => p.id === a.active)!;
  const flight=traceFlight(a,player,angle,power,direction,'plane');
  const route:PlaneRoute={...flight,hit:''};
  const miss=(reason:string):PlaneRoute=>({...route,reason});
  if(flight.offMap) return miss('飞出场地');
  const path=flight.path, contact=path.at(-1)!;
  const [left,right]=walls(a);
  if(contact.x<left || contact.x>right) return miss('越过挡墙');
  const x=Math.round(contact.x);
  const surface=a.terrain && duelSurface(a.terrain);
  let y=ground;
  if(flight.hit==='wall') {
    const bottom=surface ? surface.floor(x,contact.y) : ground;
    if(bottom===undefined || bottom>abyss || bottom<contact.y) return miss('墙下悬空');
    y=bottom;
    route.wallIndex=path.length-1;
    for(let j=1;j<=12;j++) path.push({x,y:contact.y+(bottom-contact.y)*(j/12)**2});
  } else if(surface) {
    // A side, ceiling or obstruction between the character and hand is
    // not a landing. Allow a small rise or drop at a sloped contact.
    const radius=weaponTraits(player.weapon).radius;
    const feet=surface.floor(x,contact.y-radius-1);
    if(!flight.simMs || contact.y<path.at(-2)!.y || feet===undefined || feet<contact.y ||
       feet>abyss || feet>contact.y+radius+7) return miss('撞到障碍');
    y=feet;
  }
  if(surface && !surface.fits(x,y)) return miss('落点空间不足');
  // Units and interactive objects share landing space. Only terrain needs clearance.
  return {...route,hit:flight.hit==='wall'?'wall':'ground',landing:{x,y}};
}
