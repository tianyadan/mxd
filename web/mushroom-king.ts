import { ground } from '../assets/scripts/online/arena-aim';
import { closeRange } from '../assets/scripts/online/arena-enemies';
import type { Arena, Point, Target } from '../assets/scripts/online/arena';
import type { ArtCue } from './battle-art';
import { effectScale } from './preferences';

type Ctx = CanvasRenderingContext2D;
const { PI, sin, cos, abs } = Math;
const tau = PI * 2;
const clamp = (t:number) => Math.max(0,Math.min(1,t));
const linear = (t:number, a:number, b:number) => clamp((t-a)/(b-a));
function ease(t:number, a:number, b:number) {
  const k=linear(t,a,b);
  return k*k*(3-2*k);
}
function pulse(t:number, a:number, b:number, d:number) {
  return ease(t,a,b)*(1-ease(t,b,d));
}

// Joint space follows the trimmed v15/gatekeeper painting (1248 × 1241).
// Each outline follows an existing seam. The exposed sockets, fingers, belt,
// neck and expressions underneath the moving parts are painted separately.
const parts = {
  cap: 'M0 0H725L744 306L776 358L847 416L892 492L840 524C798 469 670 499 545 426C391 326 286 408 192 450Q59 503 88 601L137 640L0 649Z',
  head: 'M67 605L65 501Q480 182 854 515Q798 533 778 584L733 615Q701 578 666 618Q619 668 511 707L408 714Q278 663 199 662L73 663Z',
  torso: 'M162 707Q170 644 267 667C398 691 442 750 586 674L674 611Q704 581 730 616Q681 688 794 829L829 915Q662 983 492 980L228 953L246 905L245 835Q270 754 197 722L176 715Z',
  leftBoot: 'M127 959L200 940L332 965L329 1026L425 1093L339 1242H0V980L95 960Z',
  rightBoot: 'M680 969Q753 953 814 919L946 949L1047 1242H615L578 1087L680 1028Z',
  fist: 'M0 680L157 702L184 722Q257 739 244 814Q259 900 200 936Q156 956 96 955L0 924Z',
  arm: 'M708 648Q725 604 783 584L883 576L954 679Q902 741 786 804Q706 750 708 648Z',
  cuff: 'M779 613Q779 556 852 518Q871 491 896 493L994 571L1002 675L919 765L809 727Q786 672 779 613Z',
  glove: 'M900 517Q869 419 946 394L987 365Q1076 338 1105 431L1149 484L1117 543L1083 575Q1051 480 994 520L987 612Q914 575 900 517Z',
  mallet: 'M722 0H1249V419L1083 390Q1023 338 954 401L900 424L840 414L784 367L749 320L723 261Z',
  handle: 'M992 538C1009 506 1062 503 1070 531L1092 578Q1126 618 1114 683L1007 697Q978 665 986 614Z',
  bell: 'M421 773Q455 752 514 756C626 768 605 891 664 962L682 1001Q677 1035 524 1040H462Q312 1036 332 985L363 927Q379 802 421 773Z',
  tassel: 'M478 1031H528L588 1196H406Z',
};
const paths = new Map<string,Path2D>();
function shape(d:string) {
  let p=paths.get(d);
  if (!p) { p=new Path2D(d); paths.set(d,p); }
  return p;
}
function pivot(c:Ctx,x:number,y:number,a:number) {
  c.translate(x,y); c.rotate(a); c.translate(-x,-y);
}
type Paint = string | CanvasGradient;
function paint(c:Ctx,d:string,color:Paint,edge='',w=6) {
  const path=shape(d);
  c.fillStyle=color; c.fill(path);
  if(edge) { c.strokeStyle=edge; c.lineWidth=w; c.stroke(path); }
}
function oval(c:Ctx,x:number,y:number,w:number,h:number,color:Paint,angle=0) {
  c.beginPath(); c.ellipse(x,y,w,h,angle,0,tau);
  c.fillStyle=color; c.fill();
}
function light(c:Ctx,x:number,y:number,r:number,color:string) {
  if(r<=0) return;
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'#fffae1'); g.addColorStop(.36,color+'bf'); g.addColorStop(1,color+'00');
  oval(c,x,y,r,r,g);
}
function star(c:Ctx,x:number,y:number,r:number,turn=0) {
  c.save(); c.translate(x,y); c.rotate(turn); c.scale(r,r);
  paint(c,'M0 -1Q.15 -.18 .81 0Q.17 .19 0 1Q-.15 .18 -.81 0Q-.15 -.18 0 -1','#fff7ab','#d66113',.09);
  c.restore();
}

type Part = keyof typeof parts;
const crop:Record<Part,[number,number,number,number]> = {
  cap:[0,0,900,654], head:[56,320,808,396], torso:[160,576,672,408],
  leftBoot:[0,932,432,310], rightBoot:[570,910,480,332],
  fist:[0,676,272,284], arm:[700,572,258,240], cuff:[772,490,240,280],
  glove:[864,328,292,288], mallet:[720,0,530,426], handle:[976,488,150,212],
  bell:[304,752,384,292], tassel:[400,1024,192,176],
};
// Cache tightly cropped parts at twice their on-screen resolution. No mask
// work in the frame loop and no additional downloads for the WebView.
const pieces = new WeakMap<HTMLImageElement,Partial<Record<Part,HTMLCanvasElement>>>();
function cut(c:Ctx,tex:HTMLImageElement,name:Part) {
  c.save();
  c.clip(shape(parts[name]));
  if(name==='torso') c.clip(shape('M0 0H1248V1241H0Z'+parts.bell),'evenodd');
  c.drawImage(tex,0,0,1248,1241);
  c.restore();
}
function piece(c:Ctx,tex:HTMLImageElement,name:Part) {
  const page=c.canvas.ownerDocument;
  if(!page) return cut(c,tex,name);
  let layers=pieces.get(tex);
  if(!layers) { layers={}; pieces.set(tex,layers); }
  const [x,y,w,h]=crop[name];
  let layer=layers[name];
  if(!layer) {
    layer=page.createElement('canvas');
    layer.width=w/2; layer.height=h/2;
    const g=layer.getContext('2d');
    if(!g) return cut(c,tex,name);
    g.scale(.5,.5); g.translate(-x,-y);
    cut(g,tex,name);
    layers[name]=layer;
  }
  c.drawImage(layer,x,y,w,h);
}

function hammer(c:Ctx,tex:HTMLImageElement,thrown=false) {
  // Complete the shaft between the two painted ends when the fingers let go.
  if(thrown) {
    const wood=c.createLinearGradient(925,446,1030,426);
    wood.addColorStop(0,'#863515'); wood.addColorStop(.5,'#ffb958'); wood.addColorStop(1,'#9a3811');
    paint(c,'M941 359L1034 337L1085 575L994 610Z',wood,'#4c1810',10);
  }
  piece(c,tex,'mallet'); piece(c,tex,'handle');
}

function face(c:Ctx,hurt:boolean,shout:boolean) {
  if(!hurt && !shout) return;
  if(hurt) {
    paint(c,'M306 611L311 556L372 556L379 624Q333 614 306 611M408 569L511 512L541 523L547 577L436 610Z','#ffe7bd');
    paint(c,'M291 553Q314 518 369 563L361 581Q332 557 291 553M414 555Q526 470 549 519Q491 511 419 573Z','#6c281b','#391114',6);
    paint(c,'M309 558Q338 574 368 599L313 605L347 594ZM435 577L510 533L472 569L525 571L446 589Z','#37151c','#341017',5);
  }
  paint(c,'M351 625L497 589L511 645L443 678L359 675Z','#ffebcc');
  if(hurt) {
    paint(c,'M361 648Q398 590 493 604Q510 622 493 640Q414 627 373 665Z','#fffefa','#591710',9);
    paint(c,'M412 611L424 641L421 610M458 605L463 632L470 604','#e4b49c');
  } else {
    paint(c,'M363 633Q405 637 490 602Q505 672 442 690Q395 698 363 633Z','#651322','#47101a',9);
    paint(c,'M382 639L482 612Q440 651 393 654Z','#fffbef');
    paint(c,'M409 675Q432 645 478 657Q445 700 409 675Z','#ff7574');
  }
}

function back(c:Ctx,tex:HTMLImageElement,arm:number,wrist:number,empty:boolean) {
  c.save(); pivot(c,732,714,arm);
  oval(c,753,705,81,87,'#eead73');
  piece(c,tex,'arm');
  pivot(c,865,634,wrist);
  oval(c,857,628,66,74,'#853416');
  piece(c,tex,'cuff');
  if(empty) {
    paint(c,'M982 499C1082 451 1127 574 1060 598Q981 627 951 565Z','#622418','#3e100d',8);
    paint(c,'M980 531Q1051 497 1080 542Q1041 516 986 546Z','#bb6740');
  } else hammer(c,tex);
  piece(c,tex,'glove');
  c.restore();
}

function torso(c:Ctx,tex:HTMLImageElement,bell:number,tassel:number) {
  // The bell can expose the belt and upper half of the overalls.
  const cloth=c.createLinearGradient(0,751,0,1072);
  cloth.addColorStop(0,'#496335'); cloth.addColorStop(1,'#19291b');
  paint(c,'M265 767H693L739 937L578 977L339 973L245 919Z',cloth);
  paint(c,'M267 903Q457 944 761 891L758 950Q517 1003 250 947Z','#673218','#32120d',7);
  piece(c,tex,'torso');
  c.save(); pivot(c,495,751,bell);
  piece(c,tex,'bell'); pivot(c,502,1040,tassel);
  piece(c,tex,'tassel'); c.restore();
}

function boot(c:Ctx,tex:HTMLImageElement,side:number,swing:number,step:number,jump:number) {
  const x=side<0 ? 251 : 755;
  const up=Math.max(0,step*side);
  c.save();
  c.translate(swing*side, -90*up-45*jump);
  pivot(c,x,1082,.21*up-.23*side*jump);
  piece(c,tex,side<0?'leftBoot':'rightBoot');
  c.restore();
}

const scale=.224;
export function mushroomKing(c:Ctx,tex:HTMLImageElement,a:Arena,unit:Target,cue:ArtCue,now:number,reduced:boolean) {
  const hit=cue.kind==='hit' || cue.kind==='interrupt', dead=cue.kind==='dead';
  const attack=cue.kind==='attack' || cue.kind==='cast', warn=cue.kind==='warn';
  const walk=cue.kind==='move', phase=cue.kind==='phase';
  const hammerThrow=cue.spell==='碎轨重锤', poison=cue.spell==='追踪毒菇';
  const quake=cue.spell==='震地冲击' || cue.proximity;
  const rage=(a.phase===3 || unit.hp<=unit.maxHp/2) && !dead;
  const player=a.players.find(p=>p.id===a.active);
  const target=(!walk && !phase && !dead && cue.to) || player;
  const dir=target && target.x>unit.x ? -1 : 1;
  const t=clamp(cue.t), clock=reduced ? 0 : now/1000;
  const breathe=sin(clock*(rage?5.2:3.4));
  const strain=attack ? pulse(t,0,.23,.41) : warn ? .28+.07*breathe : 0;
  const strike=attack ? pulse(t,.22,.43,.91) : 0;
  const hurt=hit || dead || !!cue.recoil;
  const recoil=hit ? pulse(t,0,.23,1) : dead ? sin(PI*t) : cue.recoil??0;
  const roar=phase ? sin(PI*t) : 0;
  const cycle=walk && !reduced ? t*tau : 0;
  const stride=(cue.walkBy??-136)*dir/scale;
  const step=sin(cycle)*(stride>0?-1:1);
  // Feet close on the passing step, then spread into a firm stance again.
  // A retreat starts with the opposite foot and keeps the king facing the party.
  const swing=cycle ? -abs(stride)*.15*sin(PI*t) : 0;
  const jump = attack && quake && !reduced ? sin(PI * linear(t, 0.14, 0.52)) : 0;
  const landing = attack && quake ? pulse(t, 0.46, 0.55, 0.81) : 0;
  const lift = reduced ? 0 : jump * 63;
  const lean = reduced ? 0 : 0.025 * step + 0.07 * strain - 0.16 * strike + 0.18 * recoil + 0.078 * roar + Number(dead) * 0.55 * t;
  const bodyY = reduced ? 0 : -24 * abs(step) - 9 * breathe + 37 * strain + 50 * landing + 44 * recoil - 29 * roar;
  const bodyX = reduced ? 0 : 19 * strain - 48 * strike + 55 * recoil;
  const arm = reduced ? 0 : 0.052 * breathe + 0.29 * step + 0.36 * strain + 0.32 * recoil - 0.31 * roar + (hammerThrow ? -0.85 : quake ? -0.72 : poison ? 0.59 : 0.28) * strike;
  const wrist = reduced ? 0 : 0.098 * breathe - 0.19 * step + 0.34 * strain + (hammerThrow ? -0.64 : quake ? -0.17 : 0.14) * strike + 0.16 * recoil;
  const empty = attack && hammerThrow && !reduced && t >= 0.31 && t < 0.995;
  const bell = reduced ? 0 : 0.039 * breathe - 0.23 * step + 0.24 * recoil - 0.12 * strain + (poison ? 0.57 : 0.14) * strike + 0.36 * roar;
  const punch = attack && !quake && !hammerThrow && !poison ? strike : 0;
  const reach = reduced ? 0 : -162 * punch - 64 * step + 60 * strain + 41 * recoil;
  const raise = reduced ? 0 : -145 * punch + 59 * step - 142 * roar - 155 * jump + 68 * recoil;
  const loaded = tex.naturalWidth > 0 && tex.naturalHeight > 0;
  c.save();
  if (dead) c.globalAlpha *= 1 - ease(t, 0.31, 1);
  oval(c, unit.x, ground, 101 - lift * 0.5, 12, '#2b092063');
  if (rage || phase) {
    const g = c.createRadialGradient(unit.x, ground - 129, 70, unit.x, ground - 129, 164 + 30 * roar);
    g.addColorStop(0, '#ff8119ad');
    g.addColorStop(1, '#ff220000');
    oval(c, unit.x, ground - 129, 196, 196, g);
  }
  if (loaded) {
    c.save();
    c.translate(unit.x, ground - lift);
    c.scale(dir * scale, scale);
    c.translate(-505, -1241);
    const denim = c.createLinearGradient(0, 939, 0, 1089);
    denim.addColorStop(0, '#153421');
    denim.addColorStop(0.63, '#385432');
    denim.addColorStop(1, '#172519');
    paint(c, 'M222 930Q214 1049 370 1098Q466 1074 614 1094Q775 1073 786 934L596 790Z', denim, '#381810', 9);
    boot(c, tex, 1, swing, step, jump);
    boot(c, tex, -1, swing, step, jump);
    c.translate(bodyX, bodyY);
    pivot(c, 510, 984, lean);
    back(c, tex, arm, wrist, empty);
    const skin = c.createLinearGradient(282, 525, 310, 787);
    skin.addColorStop(0, '#ffc783');
    skin.addColorStop(0.7, '#ffedce');
    skin.addColorStop(1, '#e58654');
    oval(c, 446, 652, 226, 103, skin);
    c.save();
    const nod = reduced ? 0 : -0.045 * step - 0.023 * breathe + 0.18 * recoil - 0.113 * strike + 0.086 * roar;
    pivot(c, 454, 659, nod);
    paint(c, 'M729 614Q890 561 870 475L722 459L641 573Z', '#f8b58d', '#8c3920', 7);
    paint(c, 'M692 577L854 511Q807 586 692 577M694 601L829 555Q783 604 694 601', '#db8c78');
    piece(c, tex, 'head');
    face(c, hurt, attack && strike > 0.43 || roar > 0.1);
    pivot(c, 453, 421, nod * 0.24);
    piece(c, tex, 'cap');
    if (rage || phase) {
      light(c, 563, 143, 63 + 30 * roar, '#ff392c');
      star(c, 567, 147, 39 + 22 * roar);
    }
    c.restore();
    c.save();
    const sleeve = c.createLinearGradient(208, 724 + raise * 0.4, 186, 889 + raise * 0.48);
    sleeve.addColorStop(0, '#e49e64');
    sleeve.addColorStop(0.3, '#fff0ce');
    sleeve.addColorStop(0.71, '#ffd8aa');
    sleeve.addColorStop(1, '#c7734f');
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(244, 786);
    c.quadraticCurveTo(224 + reach * 0.57, 831 + raise * 0.46, 146 + reach, 817 + raise);
    c.lineWidth = 184;
    c.strokeStyle = '#5a2614';
    c.stroke();
    c.lineWidth = 172;
    c.strokeStyle = sleeve;
    c.stroke();
    c.restore();
    torso(c, tex, bell, bell * 0.75 - 0.14 * step);
    c.save();
    c.translate(reach, raise);
    pivot(c, 155, 790, 0.43 * punch - 0.22 * step + 0.42 * roar);
    piece(c, tex, 'fist');
    c.restore();
    c.restore();
  }
  if (hurt || phase) {
    if (!reduced && recoil > 0) light(c, unit.x - 69 * dir, ground - 119, 50 * recoil, '#ff793e');
    const stun = cue.kind === 'interrupt';
    if (!dead) for (let i = 0; i < 3; i++) {
      const theta = (stun && !reduced ? tau * t : 0) + i * tau / 3;
      star(
        c,
        unit.x + (stun ? 64 * cos(theta) : dir * (-113 + 28 * cos(theta))),
        ground - (stun ? 253 : 162) + 21 * sin(theta),
        (stun ? 17 : 12) * (reduced ? 1 : recoil + roar),
        theta
      );
    }
  }
  if (attack || warn) {
    const anchor = hammerThrow ? rotate(rotate({ x: 992, y: 205 }, 865, 634, wrist), 732, 714, arm)
      : poison ? rotate({ x: 504, y: 1018 }, 495, 751, bell)
      : { x: 94 + reach, y: 804 + raise };
    const center = rotate(anchor, 510, 984, lean);
    const from = { x: unit.x + dir * (center.x - 505 + bodyX) * scale, y: ground - lift + (center.y - 1241 + bodyY) * scale };
    kingMagic(c, loaded ? tex : undefined, a, unit, cue, from, dir, lean + arm + wrist, reduced);
  }
  c.restore();
  if (!dead) return { x: unit.x + dir * (bodyX + 60 + 904 * sin(lean)) * scale, y: ground - lift - (1182 - bodyY) * scale };
}

function rotate(p:Point,x:number,y:number,theta:number) {
  const dx = p.x - x, dy = p.y - y;
  return { x: x + dx * cos(theta) - dy * sin(theta), y: y + dy * cos(theta) + dx * sin(theta) };
}

function spore(c:Ctx,x:number,y:number,poison:boolean,angle:number,k:number) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(k, k);
  const cap = c.createLinearGradient(0, -31, 0, 7);
  cap.addColorStop(0, poison ? '#ff8cfa' : '#fff486');
  cap.addColorStop(0.46, poison ? '#a737e9' : '#ff6a1e');
  cap.addColorStop(1, poison ? '#511188' : '#a10d21');
  const dark = poison ? '#441050' : '#6a1522';
  light(c, 0, 0, 60, poison ? '#d561ff' : '#ff8c12');
  paint(c, 'M-13 -4C-42 43 42 43 13 -4Z', poison ? '#bcfc6f' : '#fff1ae', dark, 3);
  paint(c, 'M-35 1C-28 -42 26 -44 35 1Q34 9 20 6Q0 2 -26 7Q-38 9 -35 1Z', cap, dark, 3);
  paint(c, 'M-29 -7Q-17 -30 3 -28Q-12 -24 -29 -7', '#fff3cd');
  oval(c, -9, -17, 7, 4.5, '#fff9c9', -0.48);
  oval(c, 17, -11, 5, 6, '#faf3fa', -0.53);
  oval(c, -23, -2, 4, 2, '#ffefab');
  for (const d of [-1, 1]) oval(c, d * 8, 14, 3, 6, dark, d * 0.46);
  c.restore();
}

function burst(c:Ctx,at:Point,u:number,r:number,poison:boolean,reduced:boolean) {
  if (u <= 0 || u >= 1) return;
  const color = poison ? '#b833f7' : '#ff7324';
  const flash = reduced ? 0.6 : 1 - ease(u, 0.3, 1);
  c.save();
  c.translate(at.x, at.y);
  c.globalAlpha *= flash;
  c.lineWidth = 5;
  c.strokeStyle = color;
  c.beginPath();
  c.ellipse(0, 0, r, r * 0.28, 0, 0, tau);
  c.stroke();
  c.strokeStyle = poison ? '#dfff83' : '#fff9bd';
  c.lineWidth = 2;
  c.stroke();
  light(c, 0, -16, 70 * flash, color);
  if (!reduced) {
    const n = Math.ceil(16 * effectScale());
    for (let i = 0; i < n; i++) {
      const theta = i * 2.4;
      const x = cos(theta) * r * u * 1.5;
      const y = -(42 + 34 * sin(theta)) * sin(PI * u) - 19 * u;
      if (i % 3) {
        oval(c, x, y, 6, 7, poison ? '#c5ff83' : '#ffd53a');
        oval(c, x - 1.6, y - 2, 2.5, 2.5, '#fffcde');
      } else star(c, x, y, 13, u * PI + theta);
    }
  }
  c.restore();
}

// Faults erupt under each player even on a spread-out team.
function quake(c:Ctx,x:number,v:number,reduced:boolean) {
  if (v <= 0) return;
  c.save();
  c.translate(x, ground);
  c.globalAlpha *= 1 - ease(v, 0.66, 1);
  const k = reduced ? 0.58 : Math.max(0.01, sin(v * PI));
  light(c, 0, -22, 95 * k, '#ff8421');
  for (let i = -2; i <= 2; i++) {
    c.save();
    c.translate(i * 24, 0);
    c.rotate(i * 0.22);
    c.scale(1, k * (1.28 - abs(i) * 0.33));
    paint(c, 'M-20 0L-9 -55L2 -78L14 -32L18 0Z', '#b8441a', '#ffcf5d', 3);
    paint(c, 'M-10 -54L2 -78L-3 -25L-20 0Z', '#fff99a');
    paint(c, 'M2 -78L14 -32L18 0L-3 -25Z', '#ff8e17');
    c.restore();
  }
  c.restore();
}

function kingMagic(c:Ctx,tex:HTMLImageElement|undefined,a:Arena,unit:Target,cue:ArtCue,
  from:Point,dir:number,angle:number,reduced:boolean) {
  const t = clamp(cue.t), at = cue.to;
  const slam = cue.spell === '震地冲击' || cue.proximity;
  const heavy = cue.spell === '碎轨重锤', poison = cue.spell === '追踪毒菇';
  const color = poison ? '#d13fff' : heavy ? '#ffab12' : '#ff6c18';
  if (cue.kind === 'warn') {
    const k = reduced ? 0.5 : 0.5 + 0.5 * sin(t * tau);
    if (slam) {
      light(c, unit.x, ground - 9, 31 + k * 17, color);
    } else if (heavy) {
      star(c, from.x - 16 * dir, from.y - 19, 9 + 7 * k);
      if (at) {
        c.lineWidth = 3;
        c.strokeStyle = '#ffbc35';
        c.beginPath();
        c.ellipse(at.x, at.y + 66, 78, 11 + k * 4, 0, 0, tau);
        c.stroke();
      }
    } else {
      light(c, from.x, from.y, 20 + 11 * k, color);
      if (!reduced) for (let j = 0; j < 4; j++) {
        const theta = t * tau + j * PI * 0.5;
        oval(c, from.x + cos(theta) * 26, from.y + sin(theta) * 19, 3, 3, poison ? '#d9ff63' : '#ffe967');
      }
    }
    return;
  }
  if (slam) {
    const u = linear(t, 0.49, 1);
    if (!u) return;
    const distance = cue.proximity ? closeRange : Math.max(...a.players.map((p) => abs(p.x - unit.x)), 60);
    c.save();
    c.globalAlpha *= 1 - ease(u, 0.58, 1);
    c.strokeStyle = '#ff7812';
    c.lineWidth = 9;
    c.beginPath();
    c.ellipse(unit.x, ground, 40+(distance-40)*(reduced ? 1 : ease(u, 0, 0.63)), 16, 0, 0, tau);
    c.stroke();
    c.strokeStyle = '#fffaa6';
    c.lineWidth = 3;
    c.stroke();
    c.restore();
    if (cue.proximity) quake(c, unit.x, u, reduced);
    for (const p of a.players) if (p.hp && (!cue.proximity || abs(p.x - unit.x) <= distance)) {
      quake(c, p.x, linear(u, 0.49 * abs(p.x - unit.x) / distance, 1), reduced);
    }
    return;
  }
  if (!at) return;
  const impact = heavy ? 0.71 : 0.76;
  const u = linear(t, 0.31, impact);
  if (t < 0.31) {
    light(c, from.x, from.y, 50 * ease(t, 0, 0.31), color);
    return;
  }
  const v = linear(t, impact - 0.025, 1);
  if (heavy) {
    if (!reduced && tex && t < 0.995) {
      // Throw and catch join the hand transform at both ends.
      const back = ease(t, 0.79, 0.995), travel = u - back;
      const x = from.x + (at.x - from.x) * travel;
      const y = from.y + (at.y - from.y) * travel - 355 * travel * (1 - travel);
      c.save();
      c.translate(x, y);
      c.scale(dir * scale, scale);
      c.rotate(angle * (1 - travel) - PI * (3 * u + back));
      c.translate(-992, -205);
      hammer(c, tex, true);
      c.restore();
    }
    burst(c, at, v, 73, false, reduced);
    return;
  }
  if (u < 1 && !reduced) {
    const x = from.x + (at.x - from.x) * u;
    const y = from.y + (at.y - from.y) * u - 470 * u * (1 - u) + (poison ? 24 * sin(3 * tau * u) : 0);
    spore(c, x, y, poison, dir * (0.3 - u), 0.64 + 0.52 * u);
  }
  if (v > 0 && v < 1) {
    const where = poison ? at : { x: at.x, y: ground - 3 };
    if (!poison && !reduced) for (const d of [-1, 1]) {
      spore(c, at.x + d * 30, ground - 36 - 35 * sin(v * PI), false, 0.36 * d, 0.58 * sin(v * PI));
    }
    burst(c, where, v, poison ? 41 : 52, poison, reduced);
  }
}
