import type { Actor, WeaponConfig } from '../types/GameTypes';
import type { Renderer } from './Renderer';
type Art = Pick<Renderer, 'ellipse' | 'circle' | 'rect' | 'polygon' | 'line'>;

/** 角色采用脚底锚点。外观比例与碰撞半径分离，换衣服不改变战斗命中范围。 */
function localArt(renderer: Art, x: number, y: number, scale: number, rotation = 0): Art {
  const cosine = Math.cos(rotation), sine = Math.sin(rotation);
  const point = (px: number, py: number) => ({ x: x + (px * cosine - py * sine) * scale, y: y + (px * sine + py * cosine) * scale });
  return {
    ellipse: (px, py, rx, ry, color, light) => { const p = point(px, py); renderer.ellipse(p.x, p.y, rx * scale, ry * scale, color, light); },
    circle: (px, py, radius, color) => { const p = point(px, py); renderer.circle(p.x, p.y, radius * scale, color); },
    rect: (rect, color, radius = 0) => {
      if (rotation === 0) renderer.rect({ x: x + rect.x * scale, y: y + rect.y * scale, width: rect.width * scale, height: rect.height * scale }, color, radius * scale);
      else renderer.polygon([point(rect.x, rect.y), point(rect.x + rect.width, rect.y), point(rect.x + rect.width, rect.y + rect.height), point(rect.x, rect.y + rect.height)], color);
    },
    polygon: (points, color) => renderer.polygon(points.map(p => point(p.x, p.y)), color),
    line: (points, color, width = 1) => renderer.line(points.map(p => point(p.x, p.y)), color, width * scale)
  };
}
export function drawWeapon(renderer: Art, x: number, y: number, scale: number, weapon: WeaponConfig, angle = 0): void {
  const r = localArt(renderer, x, y, scale, angle);
  const edge = '#343345';
  r.rect({ x: -7, y: 0, width: 15, height: 26 }, edge, 5);
  r.rect({ x: -3, y: 3, width: 8, height: 19 }, '#ad754b', 3);
  if (weapon.effect === 'fire') {
    r.ellipse(17, -6, 28, 25, edge);
    r.ellipse(16, -8, 25, 22, '#d66548', '#ffdb82');
    r.rect({ x: 0, y: -15, width: 40, height: 13 }, '#f9d890', 5);
    r.rect({ x: 34, y: -19, width: 12, height: 26 }, edge, 4);
    r.ellipse(41, -7, 8, 12, '#6e4049', '#a96d5c');
    r.circle(9, -17, 5, '#fff3c6');
  } else if (weapon.effect === 'crystal') {
    r.polygon([{ x: -13, y: -10 }, { x: 17, y: -24 }, { x: 48, y: -9 }, { x: 22, y: 10 }, { x: -13, y: 7 }], edge);
    r.polygon([{ x: -9, y: -8 }, { x: 17, y: -20 }, { x: 44, y: -9 }, { x: 21, y: 5 }, { x: -9, y: 4 }], '#879edb');
    r.polygon([{ x: 4, y: -10 }, { x: 27, y: -29 }, { x: 51, y: -10 }, { x: 27, y: -4 }], '#d4e9ff');
    r.polygon([{ x: 27, y: -29 }, { x: 33, y: -9 }, { x: 51, y: -10 }], '#a6bbf2');
    r.rect({ x: -13, y: -12, width: 15, height: 23 }, '#f2d79c', 4);
  } else {
    r.rect({ x: -13, y: -23, width: 62, height: 36 }, edge, 12);
    r.rect({ x: -10, y: -20, width: 55, height: 30 }, '#578c7d', 10);
    r.rect({ x: -7, y: -19, width: 48, height: 10 }, '#c4dec1', 4);
    r.rect({ x: 1, y: -24, width: 10, height: 38 }, '#e7be76', 3);
    r.rect({ x: 34, y: -24, width: 17, height: 38 }, '#eacb8a', 5);
    r.ellipse(47, -5, 9, 14, edge);
    r.ellipse(47, -6, 5, 9, '#1d4552', '#7cbaac');
    r.circle(-6, -5, 5, '#eacb8a');
  }
}

export function drawChibi(renderer: Art, actor: Actor, time: number, active: boolean, reducedMotion: boolean): void {
  const look = actor.appearance!;
  const scale = actor.radius / 28;
  const ground = actor.y + actor.radius;
  renderer.ellipse(actor.x, ground + 3, 35 * scale, 8 * scale, '#26385055');
  if (active && actor.hp > 0) renderer.ellipse(actor.x, ground + 4, 40 * scale, 8 * scale, '#ffdc7750');
  const bob = reducedMotion || actor.hp <= 0 ? 0 : Math.sin(time * 2.5) * 1.2;
  let r = localArt(renderer, actor.x, ground + bob * scale, scale);
  const bodyArt=r;
  const edge = '#393249', skin = '#ecc0a2';
  // 后发、披风、腿与衣服先绘制，再叠加大头、前发与帽子。
  if (look.hair.style === 'twin') {
    for (const sign of [-1, 1]) {
      r.ellipse(sign * 36, -78, 18, 30, look.hair.trim);
      r.ellipse(sign * 38, -81, 14, 27, look.hair.color, look.hair.light);
      r.ellipse(sign * 43, -64, 11, 17, look.hair.color, look.hair.light);
      r.circle(sign * 36, -96, 6, look.clothes.trim);
    }
  }
  r.ellipse(0, -88, 42, 42, look.hair.trim);
  r.polygon([{ x: -17, y: -54 }, { x: 17, y: -54 }, { x: 33, y: -12 }, { x: 11, y: -18 }, { x: 0, y: -6 }, { x: -29, y: -14 }], edge);
  r.polygon([{ x: -15, y: -52 }, { x: 15, y: -52 }, { x: 29, y: -15 }, { x: 10, y: -21 }, { x: 0, y: -10 }, { x: -25, y: -17 }], look.clothes.color);
  for (const sign of [-1, 1]) {
    r.rect({ x: sign * 10 - 5, y: -21, width: 10, height: 16 }, '#ead1b3', 4);
    r.ellipse(sign * 11, -7, 13, 8, edge);
    r.ellipse(sign * 12, -9, 11, 6, '#664a52', '#bd8572');
    r.rect({ x: sign * 11 - 8, y: -17, width: 16, height: 8 }, look.clothes.trim, 3);
  }
  r.ellipse(0, -35, 21, 27, edge);
  r.ellipse(-1, -36, 18, 24, look.clothes.color, look.clothes.light);
  r.polygon([{ x: -15, y: -56 }, { x: 0, y: -43 }, { x: 15, y: -56 }, { x: 8, y: -35 }, { x: -8, y: -35 }], look.clothes.trim);
  r.rect({ x: -18, y: -27, width: 36, height: 7 }, '#514152', 3);
  r.rect({ x: -5, y: -29, width: 10, height: 11 }, '#ffe7a5', 2);
  if (look.clothes.style === 'mage') {
    r.polygon([{ x: -16, y: -38 }, { x: -26, y: -13 }, { x: 25, y: -13 }, { x: 15, y: -38 }], look.clothes.color);
    r.line([{ x: -24, y: -13 }, { x: 24, y: -13 }], look.clothes.trim, 3);
    r.circle(0, -30, 3, '#fff4c7');
  } else if (look.clothes.style === 'captain') {
    for (const sign of [-1, 1]) { r.rect({ x: sign * 10 - 4, y: -45, width: 8, height: 17 }, '#ffe0a1', 2); }
  }
  r.ellipse(-23, -36, 9, 13, edge);
  r.ellipse(-23, -38, 7, 11, look.clothes.color, look.clothes.light);
  r.ellipse(-24, -27, 7, 8, skin, '#ffe5c6');
  r=localArt(localArt(bodyArt,0,-88,1,actor.characterPose?.headRotation ?? 0),0,88,1);
  r.ellipse(-33, -85, 9, 12, '#c18b83'); r.ellipse(34, -85, 9, 12, '#c18b83');
  r.ellipse(-33, -87, 7, 9, '#ffd9b9'); r.ellipse(34, -87, 7, 9, '#ffd9b9');
  r.ellipse(0, -88, 37, 36, edge);
  r.ellipse(0, -89, 34, 33, skin, '#fff0d7');
  for (const sign of [-1, 1]) {
    const eyeOpen=Math.max(0.04,actor.characterPose?.eyeOpen ?? 1);
    r.ellipse(sign * 14, -86, 11, 15*eyeOpen, '#fffdf1');
    r.ellipse(sign * 14 + 1, -86+2*eyeOpen, 7.5, 12*eyeOpen, '#384868', '#8bb5cd');
    r.ellipse(sign * 14 + 2, -86+3*eyeOpen, 4, 9*eyeOpen, '#252b48');
    r.ellipse(sign * 14 - 2, -86-4*eyeOpen, 3.5, 4*eyeOpen, '#ffffff');
    r.circle(sign * 14 + 4, -86+6*eyeOpen, 1.8*eyeOpen, '#ffffff');
    const brow=(actor.characterPose?.eyebrow ?? 0)/4*sign;
    r.line([{ x: sign * 14 - 10, y: -98-brow }, { x: sign * 14, y: -101 }, { x: sign * 14 + 9, y: -97+brow }], edge, 2.6);
    const blushAlpha=Math.round(Math.max(0,Math.min(1,actor.characterPose?.blush??0.5))*255).toString(16).padStart(2,'0');
    r.ellipse(sign * 25, -71, 7, 3, `#ed9d9f${blushAlpha}`);
  }
  const mouth=actor.characterPose?.mouth;
  if(mouth==='open')r.ellipse(0,-66,4,6,'#9d5362');
  else r.line([{ x: -4, y: -68 }, { x: 0, y: mouth==='sad'?-71:mouth==='smile'?-62:-65 }, { x: 5, y: -69 }], '#a65d67', 1.8);
  r.ellipse(0, -116, 36, 17, look.hair.color, look.hair.light);
  const fringes = look.hair.style === 'short' ? [-27, -12, 4, 21] : [-28, -15, 0, 16, 27];
  for (const [index, x] of fringes.entries()) {
    r.polygon([{ x: x - 12, y: -119 }, { x: x + 13, y: -115 }, { x: x + (index % 2 ? 5 : -4), y: -94 - index % 3 * 3 }], look.hair.color);
    r.line([{ x: x - 3, y: -117 }, { x: x + 1, y: -104 }], `${look.hair.light}99`, 2);
  }
  r.ellipse(-35, -90, 7, 22, look.hair.color, look.hair.light);
  r.ellipse(35, -92, 6, 21, look.hair.color, look.hair.light);
  if (look.hair.style === 'wave') { r.ellipse(-35, -68, 10, 13, look.hair.color, look.hair.light); r.ellipse(35, -67, 10, 13, look.hair.color, look.hair.light); }
  if (look.hat.style === 'beret') {
    r.ellipse(0, -123, 43, 16, edge);
    r.ellipse(-3, -127, 40, 16, look.hat.color, look.hat.light);
    r.rect({ x: -31, y: -122, width: 61, height: 7 }, look.hat.color, 3);
    r.polygon([{ x: 21, y: -125 }, { x: 31, y: -154 }, { x: 38, y: -148 }, { x: 29, y: -125 }], look.hat.trim);
    r.circle(-20, -126, 5, look.hat.trim);
  } else if (look.hat.style === 'witch') {
    r.polygon([{ x: -33, y: -125 }, { x: -6, y: -176 }, { x: 28, y: -152 }, { x: 8, y: -160 }, { x: 31, y: -121 }], edge);
    r.polygon([{ x: -29, y: -125 }, { x: -5, y: -170 }, { x: 21, y: -152 }, { x: 8, y: -156 }, { x: 27, y: -123 }], look.hat.color);
    r.ellipse(0, -123, 48, 10, look.hat.color, look.hat.light);
    r.line([{ x: -18, y: -140 }, { x: 19, y: -137 }], look.hat.trim, 7);
    r.circle(3, -151, 4, look.hat.trim);
  } else if (look.hat.style === 'goggles') {
    r.rect({ x: -39, y: -122, width: 78, height: 9 }, look.hat.color, 4);
    for (const sign of [-1, 1]) { r.ellipse(sign * 16, -118, 16, 12, look.hat.color); r.ellipse(sign * 16, -119, 12, 8, '#40718a', look.hat.trim); r.line([{ x: sign * 16 - 7, y: -121 }, { x: sign * 16 + 4, y: -123 }], '#efffff', 2); }
  }
  r=bodyArt;
  const gunAngle = -(actor.aimAngle ?? 12) * Math.PI / 180;
  drawWeapon(r, 24, -43, 0.8, look.weapon, gunAngle);
  r.ellipse(23, -36, 7, 8, skin, '#fff0d0');
  if (actor.statuses.some(status => status.kind === 'shield')) {
    const points = Array.from({ length: 33 }, (_, index) => ({ x: Math.cos(index / 32 * Math.PI * 2) * 52, y: -76 + Math.sin(index / 32 * Math.PI * 2) * 81 }));
    r.line(points, '#adf4ff', 2);
  }
  if (actor.hp <= 0) r.line([{ x: -22, y: -84 }, { x: -8, y: -84 }, { x: 8, y: -84 }, { x: 22, y: -84 }], '#6c5c72', 3);
}

export function drawMonster(renderer: Art, actor: Actor, time: number, active: boolean, reducedMotion: boolean): void {
  const scale = actor.radius / 28;
  const ground = actor.y + actor.radius;
  renderer.ellipse(actor.x, ground + 3, 34 * scale, 7 * scale, '#26385060');
  const r = localArt(renderer, actor.x, ground + (reducedMotion ? 0 : Math.sin(time * 2 + actor.x) * 2), scale);
  const edge = '#45405d', tint = actor.hp > 0 ? actor.color : '#8a8b9b';
  if (active && actor.hp > 0) r.ellipse(0, 2, 37, 6, '#ffdd7a80');
  r.ellipse(-13, -8, 13, 8, edge); r.ellipse(13, -8, 13, 8, edge);
  r.ellipse(0, -27, 22, 25, edge); r.ellipse(-2, -29, 19, 22, tint, '#fff2d2');
  r.ellipse(0, -65, 37, 32, edge); r.ellipse(-1, -67, 34, 29, tint, '#fff3dd');
  if (actor.boss) {
    r.polygon([{ x: -31, y: -88 }, { x: -35, y: -124 }, { x: -14, y: -107 }, { x: 0, y: -134 }, { x: 14, y: -107 }, { x: 35, y: -124 }, { x: 31, y: -88 }], '#4c4561');
    r.polygon([{ x: -28, y: -90 }, { x: -30, y: -117 }, { x: -12, y: -101 }, { x: 0, y: -127 }, { x: 13, y: -101 }, { x: 30, y: -117 }, { x: 28, y: -90 }], '#edb95d');
    r.ellipse(0, -102, 5, 7, '#9c739c', '#fff2b7');
    r.rect({ x: -22, y: -33, width: 44, height: 8 }, '#a97853', 3);
  } else {
    r.ellipse(0, -92, 44, 16, edge);
    r.ellipse(-2, -96, 41, 16, actor.kind === 'stone' ? '#8274b2' : '#d57c8e', actor.kind === 'stone' ? '#cfbef7' : '#ffd1b7');
    for (const x of [-20, 2, 22]) r.ellipse(x, -99 - (x === 2 ? 4 : 0), 6, 4, '#fff4d9');
  }
  for (const sign of [-1, 1]) {
    r.ellipse(sign * 12, -65, 8, 11, '#fffcf2'); r.ellipse(sign * 12 - 2, -64, 5, 8, '#434364', '#8a8cb8');
    r.circle(sign * 12 - 4, -68, 2.5, '#ffffff'); r.ellipse(sign * 24, -53, 5, 2.5, '#e08e9b80');
  }
  r.line([{ x: -5, y: -48 }, { x: 0, y: -44 }, { x: 5, y: -48 }], '#875263', 2);
  if (actor.statuses.some(status => status.kind === 'burn')) { r.ellipse(37, -86, 8, 13, '#ef8b49', '#ffec9e'); r.ellipse(37, -82, 4, 7, '#ffd98a'); }
}
