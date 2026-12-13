import { lookParts, type Look } from '../assets/scripts/online/look';
import { artwork, windows, type Joint, type Pose } from './avatar-art';

export type AvatarExpression = 'idle' | 'blink' | 'charge' | 'hurt' | 'wave' | 'victory';
export interface AvatarOptions {
  x: number;
  y: number;
  height: number;
  width?: number;
  pose?: Pose;
  right?: boolean;
  time?: number;
  charge?: number;
  fire?: number;
  hurt?: number;
  walk?: number;
  spirit?: boolean;
  guard?: number;
  victory?: number;
  aim?: number;
}

const cacheKey = (look: Look, pose: Pose) =>
  [pose, ...lookParts.map(k => look[k]), +look.hideHat, +look.hideBack].join('_');
function remember<T>(cache: Map<string, T>, key: string, value: T, limit: number): T {
  cache.delete(key);
  cache.set(key, value);
  if (cache.size > limit) cache.delete(cache.keys().next().value!);
  return value;
}
const markup = new Map<string, string>();
const frames: Record<string, string> = {
  eyes: '86%,93%{transform:scaleY(1)}89%,90%{transform:scaleY(.04)}',
  closed: '86%,93%{opacity:0}89%,90%{opacity:1}',
  head: '0%,100%{transform:rotate(-2deg)}42%{transform:translateY(-3px) rotate(1.8deg)}76%{transform:rotate(.7deg)}',
  hair: '49%{transform:translateY(-3px) rotate(1.4deg)}',
  wing: '50%{transform:translateY(-5px) scale(1.025)}',
  wave: '52%{transform:rotate(7deg)}',
  arm: '51%{transform:rotate(-8deg)}',
  hat: '46%{transform:translateY(-2px)}',
  skirt: '55%{transform:scaleX(1.025)}',
  breath: '42%{transform:translateY(-1px) scaleY(.985)}',
  lean: '42%{transform:translateY(-3px) rotate(-1deg)}',
  hand: '48%{transform:scaleX(1.045)}',
};
const actions: Partial<Record<AvatarExpression, Record<string, string>>> = {
  blink: {
    eyes: '18%,83%{transform:scaleY(1)}38%,58%{transform:scaleY(.01)}',
    closed: '30%,68%{opacity:0}38%,58%{opacity:1}',
  },
  wave: {
    wave: '20%,68%{transform:translateX(-13px) rotate(44deg)}34%,56%{transform:translateX(-15px) rotate(69deg)}46%{transform:translateX(-12px) rotate(49deg)}',
    head: '28%{transform:rotate(-6deg) translateX(-4px)}64%{transform:rotate(4deg) translateX(4px)}',
    eyes: '20%,49%{transform:translateX(-4px)}64%,76%{transform:translateX(3px)}84%,93%{transform:scaleY(1)}88%,89%{transform:scaleY(.02)}',
    closed: '84%,93%{opacity:0}88%,89%{opacity:1}',
  },
  charge: {
    head: '42%,80%{transform:translate(-5px,6px) rotate(5deg)}',
    eyes: '42%,80%{transform:scaleY(.57)}', brows: '42%,80%{transform:translateY(6px)}',
    mouth: '42%,80%{transform:scaleY(.26)}', arm: '42%,80%{transform:rotate(-47deg)}',
    hand: '42%,80%{transform:translate(-11px,4px) rotate(-9deg)}',
    hair: '59%{transform:translate(-7px,5px) rotate(4deg)}',
  },
  hurt: {
    head: '15%{transform:translate(-12px,6px) rotate(-13deg)}24%{transform:translate(5px,-5px) rotate(5deg)}34%{transform:translate(-5px,2px)}',
    eyes: '9%,42%{opacity:0}', squint: '9%,42%{opacity:1}',
    mouth: '9%,39%{opacity:0}', gasp: '9%,39%{opacity:1}',
    arm: '18%{transform:rotate(-65deg)}', wave: '18%{transform:rotate(65deg)}',
    hand: '15%{transform:translateX(-15px) rotate(-20deg)}',
  },
  victory: {
    arm: '20%,76%{transform:translateX(16px) rotate(-64deg)}', wave: '20%,76%{transform:translateX(-16px) rotate(64deg)}',
    head: '25%{transform:rotate(8deg)}66%{transform:rotate(-8deg)}',
  },
};
// With system motion limits the wardrobe buttons still show the chosen expression.
const stills: Partial<Record<AvatarExpression, Record<string, string>>> = {
  blink: { eyes: 'opacity:0', closed: 'opacity:1' },
  charge: {
    head: 'transform:translate(-5px,6px) rotate(5deg)', eyes: 'transform:scaleY(.57)',
    brows: 'transform:translateY(6px)', mouth: 'transform:scaleY(.26)',
    arm: 'transform:rotate(-47deg)', hand: 'transform:translate(-11px,4px) rotate(-9deg)',
  },
  hurt: {
    head: 'transform:translate(-9px,4px) rotate(-9deg)',
    eyes: 'opacity:0', squint: 'opacity:1', mouth: 'opacity:0', gasp: 'opacity:1',
    hand: 'transform:translateX(-15px) rotate(-20deg)',
  },
};

// Each SVG is complete even in a modal or a standalone profile. Keys are stable
// across snapshots so the room doesn't replace its DOM on every heartbeat.
export function avatarHtml(look: Look, pose: Pose = 'stand', cls = '', action: AvatarExpression = 'idle'): string {
  const key = cacheKey(look, pose) + action + cls;
  const existing = markup.get(key);
  if (existing) return existing;
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (Math.imul(h, 31) + key.charCodeAt(i)) >>> 0;
  const uid = 'av' + h.toString(36) + '-';
  const { defs, parts } = artwork(look, pose);
  const [x, y, w, height] = windows[pose];
  const used = new Set<string>();
  const changed = actions[action] ?? {};
  function draw(part: Joint): string {
    let body = part.children?.map(draw).join('') ?? part.art ?? '';
    const role = part.role;
    if (role && body) {
      used.add(role);
      const hidden = role === 'squint' || role === 'gasp' || role === 'closed';
      body = `<g class="${uid + role}"${hidden ? ' opacity="0"' : ''}>${body}</g>`;
    }
    return part.x || part.y ? `<g transform="translate(${part.x} ${part.y})">${body}</g>` : body;
  }
  const body = draw(parts);
  const still = Object.entries(stills[action] ?? {}).map(([role, rule]) =>
    `.${uid + role}{${rule}}`).join('');
  const css = [...used].map(role => {
    const sequence = changed[role] ?? (role === 'closed' && changed.eyes ? undefined : frames[role]);
    if (!sequence) return '';
    const duration = changed[role] ? action === 'wave' ? 5.2 : action === 'charge' ? 2.1 : 1.42 : 3.8;
    const delay = changed[role] ? 0 : -(h % 24) / 10;
    return `@keyframes ${uid + role}{${sequence}}.${uid + role}{animation:${uid + role} ${duration}s ease-in-out ${delay}s infinite}`;
  }).join('');
  const attrs = cls.replace(/[^a-zA-Z0-9 _-]/g, '');
  const image = `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="冒险家" class="${attrs}" width="100%" height="100%" viewBox="${x} ${y} ${w} ${height}" preserveAspectRatio="xMidYMid meet" stroke-linecap="round" stroke-linejoin="round" focusable="false">
    <style>@media (prefers-reduced-motion:no-preference){${css}}@media (prefers-reduced-motion:reduce){${still}}</style>${defs}${body}</svg>`;
  return remember(markup, key, image.replace(/(id="|url\(#)av-/g, '$1' + uid), 30);
}

// Rasterize a small atlas of transparent limbs once per actual appearance. Canvas
// animates bones on each frame; there is no image decode or DOM access per limb.
interface Atlas {
  root: Joint;
  cells: Map<Joint, [number, number]>;
  canvas: HTMLCanvasElement;
  ready: Promise<void>;
  loaded: boolean;
}
const atlases = new Map<string, Atlas>();

// An SVG used as an Image cannot fetch linked sprites. Inline its few
// dependencies once per look, while DOM portraits use normal HTTP caching.
const textures = new Map<string, Promise<string>>();
async function inlineTextures(source: string): Promise<string> {
  const paths = new Set(source.match(/\/game-art\/doll\/[\w-]+\.webp/g));
  const entries = await Promise.all([...paths].map(async path => {
    let pending = textures.get(path);
    if (!pending) {
      pending = fetch(path).then(async response => {
        if (!response.ok) throw Error('未能读取角色部件');
        const blob = await response.blob();
        return new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(blob);
        });
      }).catch(error => { textures.delete(path); throw error; });
      textures.set(path, pending);
    }
    return [path, await pending] as const;
  }));
  for (const [path, data] of entries) source = source.split(path).join(data);
  return source;
}

function prepare(look: Look, pose: Pose): Atlas {
  const key = cacheKey(look, pose);
  const cached = atlases.get(key);
  if (cached) return remember(atlases, key, cached, 12);
  const { defs, parts } = artwork(look, pose);
  const cells = new Map<Joint, [number, number]>();
  const canvas = document.createElement('canvas');
  canvas.width = 896;
  let x = 0, y = 0, row = 0, sprites = '';
  function pack(part: Joint) {
    if (part.children) return part.children.forEach(pack);
    if (!part.art || !part.box) return;
    const [, , w, h] = part.box;
    if (x + w > canvas.width) { x = 0; y += row + 2; row = 0; }
    cells.set(part, [x,y]);
    sprites += `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${part.box.join(' ')}">${part.art}</svg>`;
    row = Math.max(row, h);
    x += w + 2;
  }
  pack(parts);
  canvas.height = y + row;
  const source = `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}" stroke-linecap="round" stroke-linejoin="round">${defs}${sprites}</svg>`;
  const image = new Image();
  const atlas: Atlas = { root: parts, cells, canvas, ready: Promise.resolve(), loaded: false };
  atlas.ready = new Promise<void>((resolve, reject) => {
    image.onload = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('角色画布未能初始化'));
      ctx.drawImage(image, 0, 0);
      atlas.loaded = true;
      resolve();
    };
    image.onerror = () => {
      if (atlases.get(key) === atlas) atlases.delete(key);
      reject(new Error('角色部件加载失败'));
    };
    inlineTextures(source).then(xml => {
      image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
    }).catch(error => {
      if (atlases.get(key) === atlas) atlases.delete(key);
      reject(error);
    });
  });
  return remember(atlases, key, atlas, 12);
}

export async function preloadAvatar(look: Look): Promise<void> {
  await Promise.all((['prone', 'face', 'stand'] as const).map(pose => prepare(look, pose).ready));
}

const unit = (n = 0) => Math.min(1, Math.max(0, n));

export function drawAvatar(ctx: CanvasRenderingContext2D, look: Look, opts: AvatarOptions): void {
  const pose = opts.pose ?? 'stand';
  const atlas = prepare(look, pose);
  if (!atlas.loaded) return;
  const [vx, vy, w, h] = windows[pose];
  const ms = opts.time ?? 0;
  const phase = ms ? ms + Number(look.frontHair) * 137 + Number(look.backHair) * 79 : 0;
  const wave = Math.sin(phase / 410);
  const inhale = Math.sin(phase / 370);
  const eye = Math.min(1, Math.abs(phase % 3500 - 3100) / 75);
  const walk = Math.sin(unit(opts.walk) * Math.PI * 2);
  const pull = unit(opts.charge);
  const recoil = unit(opts.fire);
  const hurt = unit(opts.hurt);
  const guard = unit(opts.guard);
  const win = unit(opts.victory);
  const squint = hurt > .45;
  const headX = -6 * pull - hurt * 14 - recoil * 16 + walk * 5;
  const headY = pull * 8 - recoil * 9 + guard * 4 - 2 * inhale;
  const headTilt = .02 * wave + .052 * pull - .15 * recoil - .13 * hurt - .06 * unit(opts.aim);
  function animate(role: string) {
    switch (role) {
      case 'lean': ctx.translate(headX, headY); break;
      case 'head': ctx.rotate(headTilt); break;
      case 'hair': ctx.rotate(headTilt * .77 + .017 * inhale); break;
      case 'eyes': ctx.scale(1, Math.max(.025, eye * (1 - .45 * pull))); break;
      case 'brows': ctx.translate(0, 6 * pull); break;
      case 'mouth': ctx.scale(1, 1 - pull * .72); break;
      case 'hat': ctx.translate(0, -3 * Math.abs(walk) - recoil * 4); break;
      case 'breath': ctx.scale(1, 1 + .023 * inhale - .05 * pull); break;
      case 'skirt': ctx.rotate(.02 * wave); break;
      case 'arm': ctx.translate(16 * win, 0); ctx.rotate(-.1 * wave - 1.04 * win); break;
      case 'wave': ctx.translate(-16 * win, 0); ctx.rotate(.11 * wave + 1.04 * win); break;
      case 'wing': ctx.rotate(.03 * wave); break;
      case 'leg': ctx.translate(-9 * walk, -6 * Math.abs(walk)); ctx.rotate(.08 * walk); break;
      case 'legRear': ctx.translate(12 * walk, -8 * Math.abs(walk)); ctx.rotate(-.08 * walk); break;
      case 'elbow': ctx.translate(-8 * walk, 0); ctx.rotate(.15 * walk - .08 * guard); break;
      case 'hand':
        ctx.translate(12 * walk - 10 * pull - 13 * recoil, 4 * pull);
        ctx.rotate(-.12 * walk - .05 * pull - .16 * recoil - .43 * guard - win * (.65 + .16 * wave));
        break;
    }
  }
  function draw(part: Joint) {
    if (part.role === 'closed' && (squint || eye > .22)) return;
    if (squint ? (part.role === 'eyes' || part.role === 'mouth') :
      (part.role === 'squint' || part.role === 'gasp')) return;
    ctx.save();
    ctx.translate(part.x, part.y);
    animate(part.role);
    if (part.children) part.children.forEach(draw);
    else {
      const cell = atlas.cells.get(part);
      if (part.box && cell) {
        const [dx,dy,width,height] = part.box;
        ctx.drawImage(atlas.canvas, cell[0], cell[1], width, height, dx, dy, width, height);
      }
    }
    ctx.restore();
  }
  ctx.save();
  const scale = Math.min(opts.height / h, (opts.width ?? Infinity) / w);
  ctx.translate(opts.x, opts.y);
  ctx.scale(opts.right === false ? -scale : scale, scale);
  ctx.translate(-vx - w / 2, -vy - h);
  if (opts.spirit) {
    ctx.save();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#63dafe';
    ctx.fillStyle = '#efffff';
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.translate(50, 160);
      ctx.rotate(-.38 + Math.sin(phase / 145) * .24);
      ctx.beginPath();
      ctx.moveTo(0,0);
      ctx.quadraticCurveTo(58,-50,160,-53);
      ctx.quadraticCurveTo(152,-16,118,-10);
      ctx.quadraticCurveTo(164,7,85,21);
      ctx.quadraticCurveTo(106,45,0,45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.ellipse(0, -160 + 5 * wave, 81, 16, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffcf56';
    ctx.lineWidth = 13;
    ctx.stroke();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#fffce0';
    ctx.stroke();
    ctx.restore();
  }
  draw(atlas.root);
  ctx.restore();
}
