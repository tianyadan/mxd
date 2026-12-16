import { festivalMote, glint, haze, sweep } from './festival-paint';
import type { ProjectileStyle } from './projectile';

type Canvas=CanvasRenderingContext2D;
type Paint=Pick<ProjectileStyle,'light'|'shade'|'accent'>;
const {sin,cos,PI}=Math;
const turn=2*PI;
const ease=(t:number)=>1-(1-Math.max(0,Math.min(1,t)))**3;

function edge(c:Canvas,color:string,width:number) {
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}

// Repeat the gilded key pattern from the corners of the brick. Keep the
// square upright at contact, including the outer two branches of a split.
function stamp(c:Canvas,p:Paint,r:number,ornate:boolean) {
  if(r<=0)return;
  c.save();c.scale(r,r);c.lineJoin=c.lineCap='round';
  c.beginPath();c.rect(-1,-1,2,2);
  edge(c,p.shade+'98',.14);edge(c,p.accent,.076);edge(c,'#fffddb',.031);
  if(ornate) {
    c.beginPath();c.rect(-.89,-.89,1.78,1.78);
    edge(c,p.light,.036);
  }
  for(let i=0;i<4;i++){
    c.rotate(PI/2);
    c.beginPath();c.moveTo(-1.09,-.47);c.lineTo(-1.09,-1.09);
    c.lineTo(-.47,-1.09);
    if(ornate){
      c.moveTo(-.89,-.48);c.lineTo(-.48,-.48);c.lineTo(-.48,-.89);
      c.moveTo(-.48,-.78);c.lineTo(-.77,-.78);c.lineTo(-.77,-.6);c.lineTo(-.61,-.6);
    }
    edge(c,p.shade,.074);edge(c,'#fff08c',.041);
    glint(c,-1,-1,.16,'#fffde5');
  }
  c.restore();
}

export function kilnRelease(c:Canvas,p:Paint,r:number,t:number,ultimate:boolean) {
  const size=r*(.35+ease(t)*(ultimate?2.33:1.64));
  c.save();c.globalAlpha*=1-t*t;
  haze(c,0,0,r*2.2,p.light);
  c.scale(.63,1);stamp(c,p,size,ultimate);
  if(ultimate){
    c.rotate(PI/4);stamp(c,p,size*.88,false);
  }
  for(let i=0;i<8;i++){
    const a=i*turn/8;
    festivalMote(c,'kiln',size*cos(a)*1.28,size*sin(a)*1.28,r*.35,a+t*3,i,p.accent);
  }
  c.restore();
}

export function kilnFlight(c:Canvas,fx:Paint,r:number,spin:number,left:boolean,ultimate:boolean,
  img:HTMLImageElement) {
  c.save();
  if(left)c.scale(-1,1);
  if(ultimate){
    c.save();c.rotate(-spin*.65);stamp(c,fx,1.52*r,false);c.restore();
    for(let side=0;side<2;side++){
      const a=side*PI+spin*1.3;
      sweep(c,r*2,r*.54,a,fx.accent);
      sweep(c,r*2,r*.27,a,'#fffde3');
      glint(c,cos(a-.42)*r*2,sin(a-.42)*r*2,r*.29,'#fff');
    }
  }
  c.rotate(spin);
  if(img.naturalWidth){
    const w=r*(ultimate?3.61:3.18),h=w*img.naturalHeight/img.naturalWidth;
    c.imageSmoothingQuality='medium';
    c.drawImage(img,-w/2,-h/2,w,h);
  }else festivalMote(c,'kiln',0,0,r*1.48,-.22,0,fx.light);
  c.restore();
}

// A single seal ignites in the centre. The corners crack outwards as the
// border expands. The finishing move sends tongues of flame up both sides.
export function kilnBurst(c:Canvas,p:Paint,r:number,t:number,ultimate:boolean) {
  if(t<=0)return;
  const size=r*ease(t*3.6)*(ultimate?.73:.65);
  c.save();c.scale(size,size);c.lineCap=c.lineJoin='round';
  const bed=c.createRadialGradient(0,0,.05,0,0,1.22);
  bed.addColorStop(0,p.accent+'97');bed.addColorStop(.67,p.shade+'b0');bed.addColorStop(1,p.light+'53');
  c.fillStyle=bed;c.fillRect(-1,-1,2,2);
  for(let i=0;i<4;i++){
    c.rotate(PI/2);
    const split=ease(t*2.45);
    c.beginPath();c.moveTo(.22,.11);c.lineTo(.68,.34);c.lineTo(.54,.42);
    c.lineTo(.59+.63*split,.49+.13*split);c.lineTo(.48+.63*split,.5+.24*split);
    c.lineTo(.6+.96*split,.5+.37*split);
    c.moveTo(.62,.47);c.lineTo(.71,.77);c.lineTo(.96,1.16);
    edge(c,p.shade,.094);edge(c,p.accent,.049);edge(c,'#fff4b7',.019);
  }
  stamp(c,p,1,ultimate);
  if(ultimate){
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      const rise=ease((t-.04)*3.67)*(1-.38*t);
      const x=.79+.21*sin(t*14+side);
      c.beginPath();c.moveTo(.89,.5);c.bezierCurveTo(1.66,.09,.49,-.8*rise,x,-1.83*rise);
      c.quadraticCurveTo(x,-1.36*rise,1.32,-.87*rise);
      c.quadraticCurveTo(1.54,-.98*rise,1.39,-1.44*rise);
      c.bezierCurveTo(2.03,-.78*rise,1.63,.14,.89,.5);
      const flame=c.createLinearGradient(0,.48,0,-2.2*rise);
      flame.addColorStop(0,p.shade+'00');flame.addColorStop(.43,p.accent);
      flame.addColorStop(.81,p.light);flame.addColorStop(1,'#fffad9');
      c.fillStyle=flame;c.fill();edge(c,'#fff3af',.022);
      c.beginPath();c.moveTo(1.1,.18);c.quadraticCurveTo(1.53,-.16,x+.1,-1.43*rise);
      c.quadraticCurveTo(1.73,-.44*rise,1.1,.18);c.fillStyle='#ffffc6';c.fill();
      c.restore();
    }
  }
  const core=ultimate?.89:.58;
  c.scale(core,core);
  c.beginPath();c.moveTo(-.12,.78);
  c.bezierCurveTo(-.72,.68,-.84,.07,-.59,-.21);
  c.quadraticCurveTo(-.54,-.04,-.38,0);
  c.bezierCurveTo(-.54,-.45,.15,-.54,-.1,-.98);
  c.quadraticCurveTo(.36,-.74,.31,-.18);c.quadraticCurveTo(.52,-.27,.51,-.48);
  c.bezierCurveTo(.86,.16,.58,.74,.12,.78);
  c.quadraticCurveTo(.42,.56,.17,.24);c.lineTo(.09,.39);
  c.quadraticCurveTo(.14,.11,-.13,-.13);c.bezierCurveTo(-.06,.28,-.61,.34,-.12,.78);
  const fire=c.createLinearGradient(0,-1,0,.7);
  fire.addColorStop(0,'#fff');fire.addColorStop(.5,'#fff993');fire.addColorStop(1,p.accent);
  c.fillStyle=fire;c.fill();edge(c,p.shade,.103);edge(c,'#fffde6',.04);
  c.restore();
}
