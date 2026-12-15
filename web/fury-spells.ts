import { type Fury, Brush, PI, sin, cos, tau, candy, unit, ease } from './fury-paint';

function nut(p:Brush) {
  const rim='#733216';
  p.shape('M-17 -6Q-19 14 0 23Q19 14 17 -6Z',p.gradient(-6,22,'#da6a15','#ffce58','#bf541c'),rim,2);
  p.shape('M-13 -3Q-14 9 -5 15Q-10 5 -7 -3Z','#fffbb5');
  p.shape('M-2 -19Q-5 -26 6 -26Q0 -21 2 -18Z','#91471c',rim);
  p.shape('M-19 -4C-21 -28 21 -28 19 -4Q15 1 0 -2Q-15 1 -19 -4Z',
    p.gradient(-21,0,'#ffcf61','#b86a28','#793814'),rim,2);
  for(let i=-2;i<=2;i++){
    p.push(i*6,1.1*Math.abs(i));
    p.shape('M-3 -11L0 -8L3 -11','','#ffca57',1.7);
    p.pop();
  }
}

export const acorn:Fury={
  launch(p,t) {
    for(const side of [-1,1])for(let i=0;i<3;i++){
      p.leaf(6+29*t,12*side*t,(34+i*5)*ease(4*t),PI/2+side*(.37*i+t),'#a9ef30');
    }
  },
  trail(p,w,s) {
    p.band(w,'#5bc628',10,0,6,s);
    p.band(w,'#fff973',3,0,6,s);
    for(let i=1;i<=9*p.detail;i++){
      const f=1-i/(10*p.detail);
      if(p.along(w,f,sin(f*10-s)*6,sin(s+i)*.4,.48+f*.45)){
        p.leaf(0,0,10+f*10,i%2?-.81:-2.7,i%2?'#a7fd2b':'#47e884');p.pop();
      }
    }
  },
  model(p,s,a,img) {
    p.push(0,0,a-PI/2+.09*sin(s*4));
    for(const side of [-1,1])p.leaf(0,-14,32,side*(1.06+.38*sin(4*s)),'#a4f529');
    nut(p);p.emblem(img,27,1,5);p.pop();
  },
  burst(p,t) {
    // The first acorn sprouts at contact. The outer seeds fall later,
    // growing a pair of leaves as each one lands.
    for(let i=-3;i<=3;i++) {
      const f=unit((t-Math.abs(i)*.073)*2.6);
      const x=30*i,y=sin(i*3.9)*13;
      if(!f)continue;
      const up=1-f*f;
      p.push(x+up*23,y-up*87);
      if(up>0){
        p.shape('M-6 0L8 -53L7 0Z',p.gradient(-53,0,'#eeff5200','#fff568'));
        p.star(0,0,15);
      }
      p.push(0,0,-.41+i*.6+up*3,.59+.13*cos(i*3));
      nut(p);p.pop();p.pop();
      if(f>.9){
        const grow=ease((t-.073*Math.abs(i)-.346)*2.8);
        for(const side of [-1,1])p.leaf(x,y+4,31*grow,side*.86,'#adeb32');
        p.star(x,y-24*grow,9);
      }
    }
    // A seedling punches through the first impact and catches the shower.
    const grow=ease(t*2.5);
    p.push(0,-3,0,.31+.69*grow,.17+grow);
    for(let i=-2;i<=2;i++) {
      p.leaf(0,0,i%2?51:62,.49*i,i%2?'#48a821':'#86ca12');
    }
    p.pop();
    p.push(0,-34*grow,.15*cos(t*11),1.12+.31*grow);
    nut(p);p.star(-8,5,6);p.pop();
  },
};

function sunwheel(p:Brush,r:number,a:number,n:number) {
  p.push(0,0,a,r/36);
  const flame=p.gradient(-36,-12,'#ff361c','#ffad0a','#fffeb1');
  for(let i=0;i<n;i++){
    p.c.rotate(tau/n);
    p.shape('M-7 -13Q-9 -30 10 -36Q2 -29 3 -17Z',flame,'#fffab4',.9);
  }
  p.oval(0,0,18,18,'#ff8319','#fffab0',1.5);
  p.pop();
}
export const sun:Fury={
  launch(p,t){
    p.push(22+t*13,0,0,.67,1);
    sunwheel(p,59*ease(.05+3*t),t*2,10);
    p.pop();
  },
  trail(p,w,s){
    for(const side of [-1,1]){
      p.band(w,'#de230f',11,side*4,7*side,s*3);
      p.band(w,'#ff890a',7,side*4,5*side,s*3);
    }
    p.band(w,'#fff3a4',4);
    for(let i=1;i<15*p.detail;i++){
      const f=i/(15*p.detail);
      if(p.along(w,f,sin(i*7+s*2)*21,.43*i,f)){
        p.oval(0,0,2,6,i%2?'#ff6518':'#ffef66');p.pop();
      }
    }
  },
  model(p,s,a,img){
    sunwheel(p,36+2*sin(7*s),s,10);
    p.oval(0,0,16,16,p.gradient(-16,16,'#fffdb5','#ff8c10','#e12416'));
    p.emblem(img,47);
    p.star(17*cos(-2*s),17*sin(-2*s),9);
  },
  burst(p,t){
    const flare=ease(t*2);
    for(let i=0;i<10;i++){
      const a=tau*i/10+.7*t;
      p.push(cos(a)*flare*83,sin(a)*flare*72-12);
      const r=10+14*sin(PI*t);
      p.halo(0,0,r*1.77,'#ff470c');
      p.oval(0,0,r,r,p.gradient(-r,r,'#fff684','#fc5b03','#ca2316bb'),'#ffb414');
      p.pop();
    }
    p.push(0,-26*flare);
    sunwheel(p,16+87*flare,2*t,15);
    sunwheel(p,12+55*flare,-4*t,8);
    p.oval(0,0,25*flare,25*flare,'#ffae10','#fff59d',3);
    p.halo(0,0,59,'#ffffcc');
    p.star(0,0,47-12*flare,PI/4+t);
    for(let i=0;i<8*p.detail;i++){
      p.push(0,0,i*.79-t*.39,.35,1);
      p.shape('M0 -17L-8 -57L0 -118L8 -57Z',p.gradient(-117,-17,'#ffac2500','#fffcb2','#ffffd7'));
      p.pop();
    }
    p.pop();
  },
};

function blade(p:Brush) {
  p.shape('M0 0L-13 -45L0 -79L13 -45Z',p.gradient(-78,0,'#fff','#46e4fe','#3031bc'),'#ebffff',1.8);
  p.shape('M0 0L-13 -45L0 -79L-4 -43Z','#304ccbba');
  p.shape('M0 -79L13 -45L0 -28L4 -43Z M-13 -45L0 -28L5 -37L-5 -40Z','#eaffff');
  p.shape('M-5 -40L0 0L5 -37Z','#edffffac');
}
function snow(p:Brush,x:number,y:number,r:number,angle:number){
  p.push(x,y,angle,r*.05);
  for(let i=0;i<6;i++) {
    p.c.rotate(PI/3);
    p.shape('M0 0V-20M-5 -15L0 -10L5 -15','','#e4ffff',2.4);
  }
  p.pop();
}
export const lotus:Fury={
  launch(p,t) {
    p.push(14+29*t,0,0,.68,1);
    snow(p,0,0,19+50*t,t);
    p.oval(0,0,12+36*t,12+36*t,'','#53deff',3);
    p.pop();
  },
  trail(p,w,s){
    p.band(w,'#3159cf',13);
    for(const i of [-1,0,1])p.band(w,i?'#88f5ff':'#ffffff',2,i*9);
    for(let i=1;i<7*p.detail;i++){
      const f=1-i/(7*p.detail);
      if(p.along(w,f,19*sin(i*4),i*3,.5+f*.7)){snow(p,0,0,10,s);p.pop()}
    }
  },
  model(p,s,a,img) {
    p.push(0,0,a+PI/2);
    for(let i=-1;i<=1;i++){
      p.push(12*i,24,2.95*i,.58,.77-Math.abs(i)*.32);blade(p);p.pop();
    }
    p.pop();
    snow(p,0,0,23,s);
    p.emblem(img,45);
  },
  burst(p,t) {
    for(let i=-4;i<=4;i++){
      const u=ease((t-.033*Math.abs(i))*2.4);
      if(!u)continue;
      p.push(0,4,i*.358*(.6+.4*u),1.22,u*(1.58-.1*Math.abs(i)));
      blade(p);
      p.pop();
    }
    for(let i=-2;i<=2;i++){
      const u=ease((t-.2)*2.9);
      if(!u)continue;
      p.push(0,9,i*.54,1.4,u*.89);
      blade(p);p.pop();
    }
    const r=88*ease(t*1.5);
    for(let i=0;i<7*p.detail;i++)snow(p,r*cos(i*2.4),r*sin(i*2.4)-23,7+i,t*2);
    p.halo(0,-11,46,'#e6feff');
  },
};

function chime(p:Brush,col:string) {
  p.oval(0,-14,4,6,'','#fff4a2',3);
  p.oval(0,12,4.7,5,'#ffe864','#92421a');
  p.shape('M-16 11C-7 5 -16 -14 0 -14C16 -14 7 5 16 11Z',
    p.gradient(-14,11,'#fff3b1','#ffaf15','#ea7012'),'#8a3f1d',1.9);
  p.shape('M-11 0Q0 7 11 0L12 5Q0 10 -12 5Z',col,'#fffec6',1);
  p.oval(0,11,16,2.7,'#ac4f1d','#fff68a');
  p.oval(-5,-7,2.3,4,'#fffedc',undefined,1,.65);
}
function puff(p:Brush,x:number,y:number,f:number) {
  p.push(x,y,0,f);
  p.shape('M-20 9C-34 1 -23 -12 -12 -10C-10 -27 12 -25 14 -9C26 -12 33 6 21 10Z',
    p.gradient(-20,10,'#ffffff','#fff0ff','#ee92df'),'#fffbff',2);
  p.shape('M-6 6C-17 -9 11 -14 7 1Q4 6 1 1','','#ffb0e4',2);
  p.pop();
}
export const bell:Fury={
  launch(p,t) {
    for(let i=0;i<3;i++){
      const x=16+i*19+16*t,r=(22+31*t)*(1-.19*i);
      p.oval(x,0,r*.38,r,'',candy[2*i],6);
      p.oval(x,0,r*.38,r,'','#ffffeb',2);
    }
    for(const side of [-1,1])puff(p,11,side*(15+t*30),.69);
  },
  trail(p,w,s){
    for(let i=0;i<6;i++)p.band(w,candy[i]!,3.1,(i-2.5)*3.7,3,s);
    for(let i=1;i<5*p.detail;i++){
      const f=i/(5*p.detail);
      if(p.along(w,f,13*cos(i*3),0,1)){
        puff(p,0,0,.32*f);p.star(0,14,f*7);p.pop();
      }
    }
  },
  model(p,s,a,img){
    puff(p,0,11,1.04);
    p.push(0,-5,.42*sin(4*s),1.19);
    chime(p,candy[(p.branch%3)*2]!);
    p.emblem(img,21,2,-4);p.pop();
    p.star(22,-14,8,s);p.star(-18,-8,6,-s);
  },
  burst(p,t){
    const r=22+65*ease(t*2),c=p.c;
    c.lineWidth=5;
    for(let i=0;i<6;i++){
      c.beginPath();c.arc(0,-5,r-i*4,PI,PI+PI*ease(t*3));c.strokeStyle=candy[i]!;c.stroke();
    }
    for(let i=-1;i<=1;i++){
      const x=i*r*.64;
      const fall=unit((t-.06*Math.abs(i))/.8);
      p.push(x,-r*.75+fall*fall*89,.43*sin(t*12+i),i?.67:1.21);
      chime(p,candy[(i+1)*2]!);p.pop();
      p.star(x,-r+12,9,5*t);
    }
    for(const side of [-1,1])puff(p,(r-7)*side,-1,1.1);
  },
};

function petal(p:Brush) {
  p.shape('M0 0Q-20 -26 -4 -23L0 -19L4 -23Q20 -26 0 0Z',
    p.gradient(-23,0,'#ffafc8','#f42055','#8d0649'),'#fff7c8',1);
}
function blossom(p:Brush,x:number,y:number,angle:number,scale:number) {
  p.push(x,y,angle,scale);
  for(let layer=0;layer<3;layer++){
    p.c.scale(.71,.71);p.c.rotate(.5);
    for(let i=0;i<6;i++){p.c.rotate(PI/3);petal(p)}
  }
  p.star(0,0,6);
  p.pop();
}
export const rose:Fury={
  launch(p,t) {
    for(const side of [-1,1]){
      p.push(3,0,0,ease(t*4)+.03,side*(.6+.5*t));
      const vine='M0 0Q25 -7 15 -29C-2 -56 50 -63 43 -36Q39 -26 30 -35';
      p.shape(vine,'','#1f4e32',5);p.shape(vine,'','#c1fd64',2);
      p.leaf(14,-23,20,1.3,'#9dde37');
      blossom(p,38,-43,t,1.14);p.pop();
    }
  },
  trail(p,w,s){
    p.band(w,'#e61660',8);
    for(const sign of [-1,1]){
      p.band(w,'#195f33',3,2*sign,11*sign,s);
      p.band(w,'#dfff60',1,2*sign,11*sign,s);
    }
    for(let i=1;i<9*p.detail;i++){
      const f=i/(9*p.detail);
      if(p.along(w,f,sin(10*f-s)*13,s+3*i,.42+f*.25)){
        if(i%3===0)blossom(p,0,0,s,.84);
        else petal(p);
        p.pop();
      }
    }
  },
  model(p,s,a,img){
    p.push(0,0,.11*sin(3*s),1.08);
    for(const side of [-1,1]){
      p.push(0,0,0,side,1);
      p.shape('M0 -8Q9 -19 23 -11L29 16Q18 9 0 19Z','#ba1644','#731331',2.4);
      p.shape('M0 -12Q6 -22 22 -16L26 10Q14 6 0 15Z',p.gradient(-17,14,'#ffe06a','#ffffca','#ee972c'),'#a36012');
      p.shape('M5 -8Q10 -13 17 -12 M6 -4Q11 -9 18 -8 M6 0Q11 -5 18 -4','','#b36036',1);
      p.pop();
    }
    p.emblem(img,40,0,-7);
    p.pop();
    for(let i=0;i<3;i++){
      const a=tau*i/3+s;
      p.push(cos(a)*27,sin(a)*22,a,.46);petal(p);p.pop();
    }
  },
  burst(p,t) {
    const r=ease(2.33*t);
    p.push(0,-23*r,t*.46,r+.09);
    p.oval(0,0,72,72,'#75033991','#94204a',7);
    for(let i=0;i<12;i++){
      p.c.rotate(PI/6);
      p.shape('M0 -10Q-34 -35 0 -68Q34 -35 0 -10Z',i%2?'#f1006387':'#c1249096','#ffdf65',2);
      p.shape('M0 -65L6 -51L0 -43L-6 -51Z','#fffa9e');
      p.shape('M0 -74Q3 -88 13 -87Q7 -78 18 -74Z','#577a22','#f6e677');
    }
    p.oval(0,0,70,70,'','#fffacc',2);
    blossom(p,0,0,-t,2.59);
    p.pop();
    for(let i=0;i<14*p.detail;i++){
      p.push(sin(i*2.4)*r*103,cos(i*2.4)*r*97+45*t*t-38*t,i+t*4,.76);
      petal(p);p.pop();
    }
  },
};

function note(p:Brush,angle:number,scale:number,color:string) {
  p.push(0,0,angle,scale);
  const d='M-3 6V-9L11 -12V4M-3 -5L11 -8';
  p.shape(d,'','#193068',5);
  p.shape(d,'',color,3);
  for(let i=0;i<=1;i++){
    p.oval(-7+14*i,7-2*i,6,4,color,'#332469',1,-.49);
    p.oval(-8+14*i,6-2*i,2,1,'#fff',undefined,1,-.49);
  }
  p.pop();
}
function lyre(p:Brush,s:number){
  for(let i=-3;i<=3;i++){
    const c=p.c;
    const x=i*4;
    c.strokeStyle='#fff99c';c.lineWidth=1.43;
    c.beginPath();c.moveTo(x,-19);
    c.quadraticCurveTo(x+3.2*sin(s*6+i),0,x,21);c.stroke();
  }
  const gold=p.gradient(-32,29,'#ffad35','#fff58a','#ffcd3b','#c65a22','#fbdf60');
  for(const side of [-1,1]){
    p.push(0,0,0,side,1);
    p.shape('M-1 16Q22 22 20 3C20 -10 10 -28 25 -32Q18 -18 34 -21Q21 -14 29 -1Q40 30 0 31Z',gold,'#994909',1.7);
    p.shape('M19 17Q30 11 23 -8Q35 9 19 17Z','#fffef0');
    p.pop();
  }
  p.shape('M-20 -19Q0 -23 20 -19','',gold,5);
  p.star(0,22,9);
}
export const harp:Fury={
  launch(p,t){
    const r=17+51*t;
    for(let i=0;i<5;i++)p.oval(12,0,r*.52-i*2,r-i*3,'',i%2?'#fff5a4':'#9deaff',2);
    for(let i=-1;i<=1;i++){
      p.push(25+t*45,r*i,i*.55);note(p,t,1.2,'#61b4ff');p.pop();
    }
  },
  trail(p,w,s){
    p.band(w,'#4123b1',17);
    for(let i=-2;i<=2;i++)p.band(w,i%2?'#ffdf5d':'#adfeff',1.35,i*7,4,s*.45);
    for(let i=1;i<6*p.detail;i++){
      const f=i/(6*p.detail);
      if(p.along(w,f,13*sin(i*2.4),0,1)){
        note(p,.23*sin(s+i),.7+f*.17,i%2?'#ffd93a':'#84faff');p.pop();
      }
    }
  },
  model(p,s,a,img){
    p.oval(0,0,22,22,p.gradient(-23,23,'#44bcff','#301a96','#4282f7'),'#ffed7a');
    p.push(0,0,.12*sin(s),.87);
    lyre(p,s);p.pop();
    p.emblem(img,33);
    p.oval(0,0,38,9,'','#ffe26e',2,.52);
    p.star(cos(2*s)*33,sin(2*s)*9+cos(2*s)*18,8);
  },
  burst(p,t){
    const r=ease(2*t);
    p.push(0,-23*r);
    for(let i=0;i<5;i++){
      const rad=19+92*r-i*4;
      p.oval(0,0,rad,rad*.46,'',i%2?'#5b8cff':'#fff074',1.7,-.41);
    }
    p.push(0,0,0,.43+r*1.36);lyre(p,t*7);p.pop();
    for(let i=0;i<8*p.detail;i++){
      const a=tau*i/8+2*t;
      p.push(95*r*cos(a),r*(68*sin(a)-31*cos(a)));
      note(p,.54*cos(3*a),1,i%2?'#ffe345':'#86f8ff');
      p.pop();
    }
    p.pop();
  },
};
