import type { DuelMap, Solid } from '../assets/scripts/online/duel-shapes';

type Canvas = CanvasRenderingContext2D;
type Ink = string | CanvasGradient;
const tau = 2 * Math.PI;
const cream = '#fff5af', gold = '#ffb83b', bronze = '#97421c', umber = '#512038', navy = '#172250';
const metals = ['#572738','#db701c','#ffdd69','#fffdda','#ffca40','#a3400d','#5b2341'];
const aqua = ['#fffde5','#61ffff','#328bce','#2454a7','#241343'];

// Draw into a local 100 × 100 design box, always clipped to the collider.
// Small fixtures use the same palette as the large emblems on their deck.
class Paint {
  constructor(readonly c:Canvas,readonly ratio:number) {}
  grad(colors:string[],across=false) {
    const g=this.c.createLinearGradient(0,0,across?100:0,across?0:100);
    colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));
    return g;
  }
  wash(...colors:string[]) { this.box(this.grad(colors),-1,-1,102,102); }
  tube(...colors:string[]) { this.box(this.grad(colors.length?colors:metals,true),-1,-1,102,102); }
  box(ink:Ink,x:number,y:number,w:number,h:number) {
    this.c.fillStyle=ink;this.c.fillRect(x,y,w,h);
  }
  private points(x:number,y:number,xy:number[]) {
    const c=this.c;
    c.beginPath();c.moveTo(x,y);
    for(let i=1;i<xy.length;i+=2)c.lineTo(xy[i-1]!,xy[i]!);
  }
  poly(ink:Ink,x:number,y:number,...xy:number[]) {
    this.points(x,y,xy);this.c.closePath();this.c.fillStyle=ink;this.c.fill();
  }
  stroke(ink:Ink,w:number,x:number,y:number,...xy:number[]) {
    this.points(x,y,xy);this.c.strokeStyle=ink;this.c.lineWidth=w;this.c.stroke();
  }
  oval(ink:Ink,x:number,y:number,r:number,ry=r,angle=0) {
    const c=this.c;c.beginPath();c.ellipse(x,y,r,ry,angle,0,tau);c.fillStyle=ink;c.fill();
  }
  orb(x:number,y:number,r:number,colors:string[]) {
    const g=this.c.createRadialGradient(x-r*.31,y-r*.45,r*.06,x,y,r);
    colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));
    this.oval(g,x,y,r);
  }
  star(x:number,y:number,r:number,ink:Ink='#fffde3',ry=r) {
    this.poly(ink,x,y-ry,x+r*.24,y-ry*.24,x+r,y,x+r*.24,y+ry*.22,x,y+ry,x-r*.24,y+ry*.22,x-r,y,x-r*.24,y-ry*.24);
  }
  bolt(x:number,y:number,r:number) {
    this.oval(umber,x,y,r,r*this.ratio);
    this.oval(gold,x,y-r*.15,r*.79,r*this.ratio*.79);
    this.oval(cream,x-.21*r,y-r*.28,r*.39,r*this.ratio*.34);
  }
  stripe(y:number,h:number) {
    this.box(umber,0,y,100,h);this.box(gold,0,y+.1*h,100,h*.62);this.box(cream,0,y+.12*h,100,h*.19);
  }
  gem(x:number,y:number,r:number,ry=r) {
    this.poly(umber,x-r,y,x,y-ry,x+r,y,x,y+ry);
    this.poly(cream,x-.92*r,y,x,y-.92*ry,x+.92*r,y,x,y+.92*ry);
    this.poly('#1b879e',x-.68*r,y,x,y-.72*ry,x+.68*r,y,x,y+.72*ry);
    this.poly('#6cfff2',x-.68*r,y,x,y-.72*ry,x,y+.12*ry);
    this.poly('#80dfff',x+.68*r,y,x,y+.72*ry,x,y+.12*ry);
    this.star(x,y-ry*.1,r*.46,cream,ry*.46);
  }
}

function fixture(b:Paint,part:string) {
  switch(part) {
    case 'rope':
      b.tube('#7d4418','#ffe289','#7f2c13');
      for(let y=0;y<110;y+=10)b.stroke('#663517',3,0,y,100,y-9);
      break;
    case 'pier':case 'mast':case 'bollard':
      b.tube('#552439','#b4481c','#f79342','#ffb962','#893118','#5d1724');
      b.stripe(4,7);b.stripe(90,7);
      if(part!=='mast')for(let i=0;i<4;i++)b.stripe(26+i*9,8);
      break;
    case 'bamboo':case 'column':case 'pagodaPole':
      if(part==='bamboo')b.tube('#214634','#74b632','#edfe75','#4e912c','#163934');
      else b.tube('#360d30','#b73616','#ff9970','#de241f','#640a27','#340c27');
      for(const y of [6,13,74,82])b.stripe(y,5);
      break;
    case 'beam':case 'trim':case 'rail':case 'rod':case 'lintel':case 'bracket':case 'cabRoof':
      b.wash(...metals);
      b.box(part==='rail'?navy:'#832e29',0,36,100,38);b.box('#ffce53',0,36,100,7);
      for(let x=3;x<100;x+=9)b.bolt(x,58,Math.min(2.5,17/b.ratio));
      break;
  }
}

function marina(b:Paint,part:string) {
  if(part==='flag') {
    b.wash('#f99528','#ea2333','#801048');b.stripe(15,8);
    b.star(24,51,15,cream,31);b.star(52,66,7,gold,17);
  } else if(part==='sail') {
    b.tube('#7b131a','#fd4927','#ffc18a','#fd522b','#b0093c','#881129');
    for(const y of [17,79])b.stroke(cream,3,-10,y-5,28,y+1,68,y+3,110,y-1);
    for(const x of [18,45,74])b.stroke('#7017353d',1.2,x,0,x-4,44,x,105);
    b.oval('#a51d2b',57,49,20,25);b.oval(gold,57,47,19,24);
    b.oval('#d92920',57,47,15,19);b.star(57,47,15,cream,22);
    b.star(57,47,6,'#fd5f0a',8);
    for(const i of [21,27,87,91])b.stroke('#ffec98a8',1,i,0,i-4,45,i+4,99);
    b.star(31,22,4);b.star(80,62,3);

  } else if(part==='hull') {
    b.wash('#773529','#e6822a','#99521e','#692045','#38183c');
    for(let i=1;i<8;i++)b.stroke('#481e34aa',1.2,0,14*i,100,14*i);
    for(const y of [0,22,67,78]){
      b.stroke(umber,6,-3,y-15,26,y+3,78,y+3,104,y-18);
      b.stroke(gold,3.3,-3,y-15,26,y+3,78,y+3,104,y-18);
      b.stroke(cream,1.2,-3,y-16,26,y+2,78,y+2,104,y-19);
    }
    for(const x of [17,31,45,59,73,87]){
      b.oval(umber,x,48,5.8,19);b.oval(gold,x,46,5.1,17);b.oval(cream,x,44,4.7,16);
      b.oval(navy,x,46,3.8,13);b.oval('#2899a3',x,46,3.3,10);b.oval('#ccffff',x-.8,41,1.6,3);
    }
    for(const x of [24,38,52,66,80]){b.bolt(x,31,1.1);b.bolt(x,62,1.1);}
    b.star(29,36,2.3,cream,8);b.star(72,37,1.4,cream,5);
  } else fixture(b,part);
}

function reef(b:Paint,part:string) {
  if(part==='pearl'||part==='pagodaOrb'){
    b.orb(50,50,50,part==='pearl'?['#fffef6','#aaffff','#53ebfa','#3184c7','#863caa','#ffd7fe']:
      ['#fffed7','#fdca44','#ff631e','#ac1726']);
    b.oval('#ffffffcb',35,22,19,9,-.47);b.oval('#ffffffaa',60,19,5,4,.53);
    b.oval('#9cfdff8c',73,76,17,4,-.72);b.star(25,33,12);b.star(71,61,6);
  } else if(part==='shell') {
    b.wash('#fff19c','#ff8b87','#cd3283','#59115a');
    for(const sign of [-1,1]){
      for(const dy of [0,17,33]){
        const x=50+sign*51;
        b.poly('#85204e',50,100,x,25+dy,x,32+dy);
        b.poly('#ffbb6c',50,100,x,34+dy,x,40+dy);
      }
    }
    for(let i=-4;i<=4;i++) {
      const x=i*14+50;
      b.poly('#78215d',50,100,x-5,-4,x,0);
      b.poly('#fffaad99',50,100,x,-3,x+4,1);
      b.oval('#f5ffff',50+i*10.5,12+4*i*i,1.6,2.6);
    }
  } else if(part==='lip') {
    b.wash('#fcedce','#eb79ac','#992258','#6b2487');
    for(let i=-4;i<=4;i++){
      const x=50+i*11;
      b.poly('#ffcd80aa',x-3,-4,x+3,-5,50,110);
      b.oval(umber,x,17,4,14);b.oval(cream,x,15,3.7,12);b.oval(gold,x,17,3,10);
      b.oval('#fff8ce',x-.75,12,1.7,4);
    }
    b.gem(50,45,9,37);
  } else if(part==='coral') {
    b.wash('#fff798','#ff745c','#d51a65','#7b1660');
    b.stroke('#ffcea6c9',4,17,96,31,63,56,27,58,2);
    b.stroke('#ffcea6c9',4,30,55,10,41,4,22);
    b.stroke('#ffcea6c9',4,47,58,75,67,93,49,94,35);
    for(const [x,y] of [[6,24],[58,7],[93,39],[36,51],[22,80]] as const) {
      b.oval(cream,x,y,4);b.oval('#bb1a56',x+.4,y-.5,2.4);
    }
  }
}

function pagoda(b:Paint,part:string) {
  if(part==='lantern') {
    b.tube('#870b2e','#ef2113','#ffbc36','#ffe880','#ff9926','#f6210a','#890936');
    b.box('#721936',0,0,100,18);b.stripe(15,7);b.stripe(73,7);
    b.stroke('#fff3aa',3,33,24,23,51,33,73);b.stroke('#fff3aa',3,67,24,77,51,67,73);
    b.star(50,50,23,cream,14);
  } else if(part==='roof'||part==='eaves') {
    const tile=part==='roof'?'#1e7668':'#aa1d31';
    b.wash('#48122f',tile,part==='roof'?'#55d5a7':'#ffc35c',tile,umber);
    for(let x=-3;x<104;x+=4){
      const out=x-50;
      b.stroke('#311033bd',1.25,x,101,x-out*.4,2);
      b.stroke('#ffee998f',.56,x+.7,98,x+.7-out*.4,3);
    }
    for(const [y,weight] of [[48,11],[80,14]] as const){
      for(const [ink,w] of [[umber,1.3],[gold,.78],[cream,.32]] as const)
        b.stroke(ink,w*weight,-3,y-48,10,y-5,29,y,71,y,90,y-5,103,y-48);
    }
    b.gem(50,58,6.6,36);
    for(const x of [14,21,28,35,42,58,65,72,79,86])b.bolt(x,82,1.1);
  } else if(part==='tower'){
    b.wash('#5a1231','#ad142a','#d94127','#690d36');
    for(const x of [4,36,68]){
      b.box(umber,x,20,28,73);
      b.box('#fe9628',x+2,25,24,60);b.box(cream,x+3,37,22,43);
      for(let i=1;i<4;i++)b.box('#b03f1d',x+2+i*6,25,1.4,61);
      b.box('#b03f1d',x+2,42,24,3);
    }
    b.stripe(87,12);
    for(const x of [3,36,67,98])b.box('#eb8a29',x,19,1,68);
    for(const x of [10,90])b.star(x,38,2.7,'#fff',10);
  } else if(part==='bridge') {
    b.wash('#fe9d49','#bf2813','#d75620','#86252c');
    for(const i of [10,40,70])b.stroke(i===40?'#c63b13':gold,5,0,i+27,32,i,68,i,100,i+27);
    for(let i=2;i<100;i+=6){
      const y=Math.max((Math.abs(i-50)-17)*.8,0);
      b.stroke(umber,1,i,y,i,y+53);
      b.stroke('#ffbb41',1,i-.5,y,i-.5,y+49);
    }
  } else if(part==='pagodaOrb') reef(b,part);
  else fixture(b,part);
}

function frost(b:Paint,part:string,right:boolean) {
  b.wash('#feffff','#57eeff','#549de4','#6535b6');
  if(part==='prism') {
    b.poly('#faffff',40,0,14,39,17,92,4,94,0,35);
    b.poly('#cafaff',40,0,44,42,12,36);b.poly('#3896d5',40,0,92,34,44,42);
    b.poly('#ae6dff',40,0,100,36,82,27);b.poly('#caedff',44,42,91,33,51,76);
    b.poly('#1c62a4',91,33,77,96,48,98);b.poly('#934aff',92,35,100,35,98,91,76,98);
    b.poly('#18bff1',12,36,51,76,42,96,17,91);
    b.stroke('#ffffff9d',2.6,40,0,43,42,51,76);b.stroke('#ffffff7d',2,11,35,43,42,93,31);
    b.gem(51,51,18,13);
    for(const [x,y,r] of [[25,33,4],[57,16,6],[69,62,3],[89,47,6],[38,67,3]] as const)b.star(x,y,r,'#fbffff',r*.7);
    b.stroke('#ffffff93',1,20,31,39,5);b.stroke('#ffffff99',.7,37,40,17,38,23,67);
  } else if(part==='shards') {
    for(let i=0;i<6;i++){
      b.poly(i%2?'#771cc0':'#3879c5',i*18,4,i*18+13,11,50,106);
      b.poly('#bdffff',i*18,6,i*18+2,6,50,106);
    }
    b.stroke('#56acf5',2.2,10,37,27,47,46,49,52,60,58,50,75,45,89,32);
    b.stroke('#ebffff',1.1,10,35,27,45,46,47,52,58,58,48,75,43,89,30);
    b.star(30,24,4,cream,10);b.star(68,31,3,cream,8);b.star(48,62,4);
  } else {
    if(right){b.c.translate(100,0);b.c.scale(-1,1);}
    b.poly('#f2fdff',0,0,46,37,21,66);b.poly('#38affb',0,0,35,8,46,37);
    b.poly('#3566d6',46,37,58,63,100,99,23,84,18,69);
    b.stroke('#fff7ef',1.6,0,0,46,37,102,101);
  }
}

function carnival(b:Paint,part:string) {
  const c=b.c;
  if(part==='balloon'){
    b.tube('#801351','#fe4f62','#ff4252','#ffca75','#fd5a3f','#ff565f','#9d1148');
    // Alternate taut cream gores and translucent shadows across the canopy.
    for(const k of [-1,1]){
      c.save();if(k===-1){c.translate(100,0);c.scale(-1,1);}
      c.beginPath();c.moveTo(46,-4);c.bezierCurveTo(1,2,-6,67,40,106);
      c.lineTo(47,106);c.bezierCurveTo(19,67,21,14,51,-3);
      c.fillStyle=b.grad(['#ffe3a6','#fffad8','#fff4b1','#ff982b','#b54d18']);c.fill();
      c.strokeStyle='#b31e4e';c.lineWidth=.85;c.stroke();
      c.beginPath();c.moveTo(46,-4);c.bezierCurveTo(13,13,8,66,46,105);
      c.strokeStyle='#ffffffab';c.stroke();c.restore();
    }
    for(let i=0;i<5;i++){
      const x=i*20;
      c.beginPath();c.moveTo(x,52);c.quadraticCurveTo(x+10,76,x+20,52);
      c.strokeStyle=umber;c.lineWidth=2.6;c.stroke();c.strokeStyle=gold;c.lineWidth=1.8;c.stroke();
      b.gem(x,54,4,6);
    }
    b.oval('#591241',50,42,17,20);b.oval(gold,50,41,16,19);
    b.oval(cream,50,40,15,18);b.oval('#1987c2',50,41,13,16);
    // A gilded festival heart instead of a compass.
    for(const [ink,dy] of [[umber,1.8],[gold,0],[cream,-.7]] as const){
      b.oval(ink,45,38+dy,5,6);b.oval(ink,55,38+dy,5,6);
      b.poly(ink,40,38+dy,60,38+dy,59,42+dy,50,53+dy,41,42+dy);
    }
    b.oval('#f93642',47,39,3,4);b.oval('#f93642',53,39,3,4);b.poly('#f93642',44,39,56,39,50,49);
    b.star(53,38,2);
    b.oval('#ffffff8c',36,17,14,4,-.65);b.star(28,20,5);
    b.stripe(83,5);b.stripe(89,4);
  } else if(part==='candyStick'){
    b.tube('#a0144b','#ffe4c0','#f54c59','#971b53');
    for(let y=0;y<112;y+=15)b.stroke(cream,7,0,y+7,100,y-7);
  } else if(part==='candy'){
    b.orb(50,50,50,['#fff7b8','#ffe6e9','#fcf0d6','#fee29b','#db651a']);
    for(let j=0;j<6;j++){
      const band=['#dd255e','#ed7183','#de3519','#fead2b','#47d9ce','#6c48ca'][j]!;
      c.save();c.translate(50,50);c.rotate(j*tau/6);
      c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-25,-4,-37,-36,-16,-51);
      c.lineTo(9,-53);c.bezierCurveTo(-20,-38,-19,-12,0,0);c.fillStyle=band;c.fill();
      c.restore();
    }
    b.oval('#ffffff9c',31,22,16,6,-.6);b.star(19,35,7);b.star(76,66,4);
  } else if(part==='basket'){
    b.wash('#80353d','#d6711c','#9b4a18','#5d2423');
    for(let y=0;y<90;y+=15)for(let x=0;x<=100;x+=20){
      const dx=x+(y%2?-10:0);
      b.box(y%2?'#ffd049':'#e7952e',dx,y,19,13);
      b.box('#fff4a9',dx+1,y,17,3);
    }
    b.stripe(0,16);b.stripe(86,13);
    for(const x of [18,82])b.box('#80332a',x,0,6,105);
    b.gem(50,49,21,38);
    for(const x of [21,85])b.bolt(x,8,4);
  } else fixture(b,part);
}

function engine(b:Paint,part:string) {
  if(part==='wheel' || part==='turbine') {
    const power=part==='turbine';
    b.wash(cream,gold,bronze,umber);b.oval(umber,50,50,46);b.oval(power?'#236d94':'#832233',50,50,42);
    const c=b.c;
    for(let i=0;i<12;i++){
      c.save();c.translate(50,50);c.rotate(i*tau/12);
      b.poly(power?'#63e4ff':gold,-4,-13,-7,-42,7,-42,5,-13);
      b.poly(power?'#3d44a4':'#af5728',2,-13,-3,-42,6,-42,6,-13);
      b.stroke(cream,1,-4,-13,-7,-42);c.restore();
    }
    if(power)for(let i=0;i<12;i++){
      const angle=(i+.5)*tau/12;
      b.bolt(50+45*Math.cos(angle),50+45*Math.sin(angle),2);
    }
    b.oval(umber,50,50,25);b.oval(cream,50,50,21);b.oval(gold,50,50,19);
    b.orb(50,50,14,aqua);
  } else if(part==='carriage') {
    b.wash('#851c49','#dd2846','#831733');b.stripe(4,13);b.stripe(83,10);
    for(let i=0;i<4;i++) {
      const x=5+23*i;
      b.box(umber,x,21,21,50);b.box(cream,x+.7,24,19,43);
      b.box('#187199',x+2,27,16,36);b.poly('#61e7fc',x+2,60,x+10,27,x+18,27,x+10,60);
    }
  } else if(part==='boiler') {
    b.wash('#0e2233','#107576','#39ced1','#06979e','#123751','#251537');
    b.box('#a9ffff',0,18,100,2);
    for(const x of [4,44,75,93]){
      b.box(umber,x-1,0,6.5,105);b.box(gold,x,0,5,105);b.box(cream,x+.7,1,1.5,100);
      for(let y=10;y<96;y+=25)b.bolt(x+2.5,y,1.45);
    }
    for(const y of [22,34,46,58,70]){
      b.box('#113446',26,y,13,7);b.box('#ffeb99',26,y+5,13,1);
    }
    b.oval(umber,62,48,11,26);b.oval(gold,62,47,10,24);b.oval(cream,62,46,8,19);
    b.oval('#ad2e25',62,47,7,16);b.star(62,47,6,cream,16);
  } else if(part==='cabin') {
    b.tube('#591037','#f14225','#b92126','#bc541a','#471032');
    b.stripe(16,7);b.stripe(73,6);
    for(const x of [27,72]) {
      b.oval(umber,x,46,21,21);b.oval(cream,x,45,19);
      b.oval('#125274',x,45,16);b.oval('#31b2b3',x,45,14);
      b.oval('#d8ffff',x-5,38,9,4,-.45);b.bolt(x,26,2.4);
    }
    b.gem(50,77,13,14);
  } else if(part==='stack'||part==='hood'){
    b.tube('#5b1844','#ec3522','#ffc75b','#c5221a','#601933');
    b.stripe(8,19);b.stripe(82,14);
  } else if(part==='coil') {
    b.tube('#1c194b','#4575ba','#9afcff','#4799cd','#262049');
    b.stripe(67,8);
    for(const x of [17,50,83])b.gem(x,82,14,9);
  } else if(part==='coilBand') {
    b.wash('#34247e','#2aeaff','#fffff9','#37d4ff','#206dc0','#24165d');
  } else if(part==='charge') {
    b.orb(50,50,50,['#ffffff','#54ffff','#0d9bff','#254ada','#231967','#80fff9']);
    b.poly('#d6ffff',58,11,23,53,46,53,39,88,76,42,54,42);
    b.poly('#fadd56',54,25,33,49,51,49,45,75,69,46,50,46);
    b.star(25,32,14);b.star(79,69,6);
  } else fixture(b,part);
}

function library(b:Paint,part:string) {
  const page=['#86603a','#ffe79f','#fff8d1','#ffedab','#ffce67','#9d4018'];
  if(part==='folio'){
    b.wash(...page);
    for(let y=25;y<90;y+=9)b.box('#81392166',0,y,100,2);
    for(const y of [0,81]){
      b.box('#81246b',0,y,100,19);b.box('#ffbb20',0,y+7,100,6);
    }
    b.box('#432493',0,0,20,100);
    for(const x of [4,7,15])b.box(cream,x,0,1,100);
    b.poly('#d33047',63,5,72,5,72,97,67,68,63,97);
  } else if(part==='openBook'){
    b.wash('#ffb652','#5b208f','#4e1a82','#ab297f');b.stripe(70,8);
    for(const [y,ink] of [[7,umber],[5,gold],[3,bronze],[0,b.grad(page)]] as const) {
      b.poly(ink,1,0,99,0,97,62+y,80,55+y,65,61+y,50,83+y,35,61+y,20,55+y,3,62+y);
    }
    for(let i=0;i<2;i++) {
      const c=b.c;c.save();
      if(i===1){c.translate(100,0);c.scale(-1,1);}
      b.poly('#6e2b196e',50,20,50,81,46,74,42,7);
      for(let y=13;y<45;y+=7)b.stroke('#a15730a4',1.2,14,y+2,25,y,35,y+4,43,y+12);
      for(const x of [18,21,28,34,42])b.stroke('#7a2a32',.55,x,30,x-2,36,x+1,41);
      b.gem(24,23,6,15);b.star(18,41,2,cream,7);c.restore();
    }
    b.gem(50,78,6,20);
    b.star(42,21,3,cream,10);
  } else if(part==='feather'){
    b.wash('#ffef9b','#13e3b1','#126f8c','#38327a');
    b.poly('#7cfff5',-5,106,95,-3,119,18,35,96);
    for(let i=1;i<7;i++) {
      const x=i*13,y=100-x;
      b.stroke('#007da6',1.1,x-12,y-16,x,y,x+25,y-6);
      b.stroke(cream,.65,x-12,y-19,x,y-2,x+25,y-8);
    }
    b.stroke(umber,6,1,102,50,45,96,2);b.stroke(cream,3,1,102,50,45,96,2);
  }
}

function sundial(b:Paint,part:string,segment:number) {
  if(part==='obelisk'){
    b.tube('#b44317','#fff169','#ffba37','#c2441a','#902238');
    b.poly('#ffef9e',0,48,50,0,50,70);b.box(navy,0,48,100,41);
    b.stripe(46,5);b.stripe(84,8);b.gem(50,56,44,18);
    b.star(50,21,15,cream,7);
  } else {
    b.wash('#fff178','#e17c21','#a3282e','#b84c24','#fddd65');
    const c=b.c;
    const r=14;
    for(const x of [26,74])for(const y of [26,74])b.bolt(x,y,2.8);
    b.oval(umber,50,50,28);b.oval(cream,50,50,24);b.oval(navy,50,50,21);
    switch(segment%4){
      case 0:b.gem(50,50,21,21);break;
      case 1:b.star(50,50,18,cream,18);b.oval(gold,50,50,5);break;
      case 2:b.oval('#ffd548',48,50,r);b.oval(navy,54,45,r-2);b.star(59,52,5);break;
      case 3:
        for(let i=0;i<8;i++){
          c.save();c.translate(50,50);c.rotate(i*tau/8);b.poly(gold,0,-19,4,-8,-4,-8);c.restore();
        }
        b.orb(50,50,10,[cream,'#ff8b19']);break;
    }
  }
}

export function lateArt(c:Canvas,map:DuelMap,solid:Solid,index:number) {
  const part=solid.part;
  if(!part)return;
  const xs=solid.points.map(p=>p[0]),ys=solid.points.map(p=>p[1]);
  const x=Math.min(...xs),y=Math.min(...ys);
  const w=Math.max(...xs)-x,h=Math.max(...ys)-y;
  const right=x+w/2>map.width/2;
  c.save();c.translate(x,y);c.scale(w/100,h/100);c.lineJoin='round';c.lineCap='round';
  const b=new Paint(c,w/h);
  if(part==='coral' && right){c.translate(100,0);c.scale(-1,1);}
  switch(map.id) {
    case '11': marina(b,part);break;
    case '12': reef(b,part);break;
    case '13':case '14': pagoda(b,part);break;
    case '15': frost(b,part,right);break;
    case '16': carnival(b,part);break;
    case '17':case '18': engine(b,part);break;
    case '19': library(b,part);break;
    case '20': sundial(b,part,index);break;
  }
  c.restore();
}
