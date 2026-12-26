import type { FestivalMotif } from './projectile';

type Canvas=CanvasRenderingContext2D;
const {sin,cos,PI}=Math;
const turn=PI*2;
export const sweets=['#ff589a','#3bceff','#ffd356','#58fbc0','#cb8aff'];

export function haze(c:Canvas,x:number,y:number,r:number,color:string) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);
  g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
export function ring(c:Canvas,x:number,y:number,r:number,h:number,angle:number,color:string,width:number) {
  c.strokeStyle=color;c.lineWidth=width;
  c.beginPath();c.ellipse(x,y,r,h,angle,0,turn);c.stroke();
}
export function disc(c:Canvas,x:number,y:number,r:number,color:string|CanvasGradient) {
  c.fillStyle=color;
  c.beginPath();c.arc(x,y,r,0,turn);c.fill();
}
export function glint(c:Canvas,x:number,y:number,r:number,color:string) {
  c.fillStyle=color;c.beginPath();
  c.moveTo(x-r,y);
  c.quadraticCurveTo(x,y,x,y-r*1.4);c.quadraticCurveTo(x,y,x+r,y);
  c.quadraticCurveTo(x,y,x,y+r*1.4);c.quadraticCurveTo(x,y,x-r,y);c.fill();
}
export function star(c:Canvas,r:number,fill:string,edge:string) {
  c.beginPath();
  for(let i=0;i<10;i++){
    const a=i*PI/5, d=i%2?r*.54:r;
    c.lineTo(sin(a)*d,-cos(a)*d);
  }
  c.closePath();c.lineJoin='round';
  c.strokeStyle=edge;c.lineWidth=r*.22;c.stroke();
  c.fillStyle=fill;c.fill();
  c.fillStyle='#fffced9e';c.beginPath();
  c.moveTo(0,-r);c.lineTo(.316*r,-.435*r);c.lineTo(0,0);
  c.lineTo(-.51*r,.167*r);c.lineTo(-.952*r,-.309*r);c.lineTo(-.316*r,-.435*r);c.fill();
  glint(c,-.23*r,-.25*r,.27*r,'white');
}

export function bubble(c:Canvas) {
  const g=c.createRadialGradient(-.14,-.2,.15,0,0,1);
  g.addColorStop(0,'#aafaff1c');g.addColorStop(.75,'#99edff52');g.addColorStop(1,'#ffadffe0');
  disc(c,0,0,1,g);
  ring(c,0,0,1,1,0,'#e7ffff',.084);
  c.lineCap='round';
  for(const [a,b,col] of [[3.56,4.45,'#ffffff'],[5.01,6.05,'#72edff'],[.72,1.89,'#ffec96']] as const) {
    c.beginPath();c.arc(0,0,.84,a,b);c.strokeStyle=col;c.lineWidth=.14;c.stroke();
  }
  disc(c,-.47,-.31,.16,'white');disc(c,.65,.36,.082,'white');
}
export function parcel(c:Canvas,col:string) {
  c.fillStyle=col;c.strokeStyle='#8b3c62';c.lineWidth=.1;
  c.fillRect(-.8,-.48,1.6,1.3);c.strokeRect(-.8,-.48,1.6,1.3);
  c.fillStyle='#67093955';c.fillRect(-.8,-.48,1.6,.31);
  c.fillStyle=col;c.fillRect(-.92,-.65,1.84,.32);c.strokeRect(-.92,-.65,1.84,.32);
  c.fillStyle='#ffe458';c.fillRect(-.18,-.64,.36,1.46);
  for(const side of [-1,1]) ring(c,.31*side,-.89,.35,.16,-.58*side,'#ffdb34',.16);
  glint(c,-.23,-.62,.36,'#fff');
}
export function feather(c:Canvas,color:string) {
  c.beginPath();c.moveTo(-1,.59);
  c.quadraticCurveTo(-.57,-.22,.98,-.73);
  c.quadraticCurveTo(.84,-.12,.51,.08);c.lineTo(.18,.12);c.lineTo(.33,.2);
  c.quadraticCurveTo(-.23,.64,-1,.59);
  c.fillStyle=color;c.fill();
  c.strokeStyle='#f4fff6';c.lineWidth=.08;c.stroke();
  c.beginPath();c.moveTo(-1.12,.73);c.quadraticCurveTo(-.68,.4,.68,-.42);c.stroke();
}
export function harvest(c:Canvas,i:number) {
  if(i%2){
    disc(c,0,.07,.985,'#bd5121');
    disc(c,0,0,.94,'#ffbd28');
    disc(c,0,0,.77,'#fb7f25');ring(c,0,0,.79,.79,0,'#fffad2',.115);
    disc(c,-.34,-.32,.16,'#ffe497');disc(c,-.56,-.14,.061,'#fffbd3');
    c.strokeStyle='#fffad2';c.lineWidth=.072;c.beginPath();
    for(let j=0;j<6;j++){
      c.moveTo(0,0);c.lineTo(.76*cos(j*PI/3),.76*sin(j*PI/3));
    }
    c.stroke();
  }else{
    disc(c,-.2,.08,.66,'#b42142');disc(c,.23,.08,.66,'#b42142');
    const skin=c.createRadialGradient(-.38,-.32,0,-.25,-.2,1.12);
    skin.addColorStop(0,'#ffc266');skin.addColorStop(.45,'#ff4750');skin.addColorStop(1,'#bd114f');
    disc(c,-.2,0,.64,skin);disc(c,.23,0,.64,skin);
    c.beginPath();c.moveTo(.04,-.36);c.lineTo(-.13,-.93);
    c.lineWidth=.1;c.strokeStyle='#7b3829';c.stroke();
    c.fillStyle='#4caa39';c.beginPath();c.ellipse(.22,-.7,.43,.2,-.55,0,turn);c.fill();
    c.fillStyle='#bfff35';c.beginPath();c.ellipse(.18,-.77,.37,.074,-.55,0,turn);c.fill();
    disc(c,-.4,-.27,.125,'#fff6eb');
    disc(c,.43,.37,.067,'#ffbc74');
  }
}

// The same emblem travels from the player's charge into the wake, then
// reappears as a larger, independently tumbling piece at the landing.
export function festivalMote(c:Canvas,m:FestivalMotif,x:number,y:number,r:number,a:number,i:number,color:string) {
  if(r<=0)return;
  c.save();c.translate(x,y);c.rotate(a);c.scale(r,r);
  switch(m){
    case 'bubble':
      if(i%4===3)parcel(c,sweets[i%5]!);
      else bubble(c);
      break;
    case 'porcelain':
      if(i%2){
        c.beginPath();c.moveTo(.88,-.95);c.lineTo(.37,.43);c.lineTo(-.55,.75);c.lineTo(-.75,-.33);
        c.closePath();c.fillStyle='#565ac1';c.fill();
        c.lineWidth=.11;c.strokeStyle='#bcfcff';c.stroke();
        c.beginPath();c.moveTo(-.75,-.33);c.lineTo(.88,-.95);c.lineTo(.28,-.21);
        c.fillStyle='#adedfd';c.fill();
        c.beginPath();c.moveTo(.73,-.54);c.quadraticCurveTo(-.08,.35,-.68,-.19);c.stroke();
      }else{
        c.beginPath();c.moveTo(0,-1.23);c.bezierCurveTo(1.23,.27,.58,.88,0,.88);
        c.bezierCurveTo(-.58,.88,-1.23,.27,0,-1.23);
        c.fillStyle=color;c.fill();c.strokeStyle='#e9ffff';c.lineWidth=.084;c.stroke();
        disc(c,-.23,.23,.16,'white');
      }
      break;
    case 'scalpel':
      glint(c,0,0,1.15,color);glint(c,0,0,.64,'#fff');
      if(i%3===1) ring(c,0,0,.63,.63,0,'#c4ffff',.075);
      break;
    case 'orchard': harvest(c,i);break;
    case 'gale': feather(c,color);break;
    case 'bloom':
      if(i%2) {
        c.beginPath(); c.moveTo(0,1); c.bezierCurveTo(-1.1,.39,-.72,-.66,.25,-1.1);
        c.quadraticCurveTo(1.34,.31,0,1); c.fillStyle='#4dca89'; c.fill();
        c.lineWidth=.1; c.strokeStyle='#fbffb7'; c.stroke();
      } else {
        for(let j=0;j<5;j++) {
          c.rotate(turn/5);
          c.beginPath(); c.ellipse(0,-.55,.34,.61,0,0,turn);
          c.fillStyle='#fffdf1'; c.fill();
          c.lineWidth=.056; c.strokeStyle='#e49a52'; c.stroke();
        }
        disc(c,0,0,.31,'#ffa638');
      }
      break;
    case 'kiln':
      if(i%2){
        c.beginPath();c.moveTo(-.87,0);c.lineTo(0,-.49);c.lineTo(1,0);c.lineTo(0,.51);c.closePath();
        c.fillStyle=color;c.fill();c.lineWidth=.11;c.strokeStyle='#fff2ae';c.stroke();
        glint(c,.07,-.04,.33,'#fff');
        break;
      }
      // A chipped square of hot clay with a gilded edge.
      c.beginPath();c.moveTo(-1,-.37);c.lineTo(-.7,-.64);c.lineTo(.96,-.64);
      c.lineTo(.96,.42);c.lineTo(.73,.61);c.lineTo(-1,.61);c.closePath();
      c.fillStyle='#c5321f';c.fill();c.lineJoin='round';c.lineWidth=.13;c.strokeStyle='#fff0aa';c.stroke();
      c.fillStyle=color;c.fillRect(-.68,-.54,1.58,.29);
      c.fillStyle='#ffb12a';c.fillRect(-.64,-.27,.17,.8);c.fillRect(.52,-.27,.17,.8);
      glint(c,0,.08,.32,'#fffadc');
      break;
    case 'comet': star(c,1,'#fff4a6',color);break;
  }
  c.restore();
}

// A tapered crescent. Rotating around the centre rather than stretching
// a sprite keeps the pointed tips crisp on both sides of a spiral.
export function sweep(c:Canvas,r:number,width:number,angle:number,color:string) {
  c.save();c.rotate(angle);
  c.beginPath();c.arc(0,0,r,-2.65,-.42);
  c.bezierCurveTo(r*.28,-r-width*.38,-r*.19,-r+width,-r*.882,-r*.472);
  c.fillStyle=color;c.fill();c.restore();
}
