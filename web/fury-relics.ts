import { type Fury, Brush, PI, sin, cos, tau, candy, unit, ease } from './fury-paint';

function quill(p:Brush) {
  p.shape('M0 0Q-18 -18 -8 -36L-4 -32L-6 -41L6 -57Q12 -34 7 -28L1 -22L6 -23Q6 -12 0 0Z',
    p.gradient(-56,0,'#ffffea',p.fx.light,p.fx.accent),p.fx.shade,1.7);
  p.shape('M1 4Q-4 -30 5 -52Q-2 -30 1 4','#fffef8','#ffffb5',1.4);
}
export const plume:Fury={
  launch(p,t) {
    for(let i=-4;i<=4;i++){
      p.push(8+t*30,0,PI/2+i*(.13+.25*t),.62+t*.54);
      quill(p);p.pop();
    }
  },
  trail(p,w,s) {
    p.band(w,p.fx.shade,11);
    p.band(w,p.fx.light,6);
    for(const side of [-1,1])p.band(w,'#fff9c7',2,side*9,side*7,2*s);
    for(let i=1;i<9*p.detail;i++){
      const f=i/(9*p.detail);
      if(p.along(w,f,21*sin(i*4+s),.49*sin(i+s),.52+f*.42)){
        if(i%2){p.push(0,0,1.4*(i%3)-.92,.4);quill(p);p.pop()}
        else p.star(0,0,13);
        p.pop();
      }
    }
  },
  model(p,s,a,img) {
    p.push(0,0,s*2);
    for(let i=0;i<4;i++){
      p.c.rotate(PI/2);
      p.push(15,-2,.63,.66);quill(p);p.pop();
    }
    p.pop();
    p.halo(0,0,28,'#fffef6');
    p.emblem(img,52);
    p.oval(0,0,30,30,'','#fffba3',1.2);
    p.star(30*cos(s*2),30*sin(s*2),8,s);
  },
  burst(p,t){
    const spread=ease(t*2);
    p.push(0,-18*spread,0,.25+spread*.88);
    for(const side of [-1,1]){
      p.push(0,0,2.8*t+side*PI/2);
      p.shape('M-99 0Q-66 -118 58 -56Q-66 -94 -90 21Z',p.fx.accent,'#ffffef',2);
      p.pop();
      p.wing(11*side,0,.62-spread,side,1.63,p.fx.light,p.fx.shade);
    }
    p.push(0,0,1.3*(1-spread));
    p.shape('M0 -81L15 -19L59 0L15 19L0 70L-15 19L-59 0L-15 -19Z',
      p.gradient(-81,70,'#fffbe9',p.fx.accent,p.fx.shade),'#fff6aa',3);
    p.star(0,0,46);
    p.pop();
    for(let i=0;i<7*p.detail;i++){
      const a=i*tau/7-2*t;
      p.push(92*cos(a),72*sin(a),a+PI,.5);
      quill(p);p.pop();
    }
    p.pop();
  },
};

function paw(p:Brush,s:number) {
  p.push(0,0,-.24,s);
  const jade=p.gradient(-26,25,'#cdff83',p.fx.accent,p.fx.shade);
  for(let i=0;i<4;i++) {
    const a=(i-1.5)*.68;
    p.oval(26*sin(a),-23*cos(a),6,8,jade,'#ffffdd',2,a);
  }
  p.shape('M-19 14C-26 7 -11 -8 0 -8S26 7 19 14S9 14 0 15S-11 21 -19 14Z',jade,'#ffffdf',2);
  p.star(-3,3,8);
  p.pop();
}
function cane(p:Brush,f:number) {
  const bamboo=p.c.createLinearGradient(-7,0,7,0);
  bamboo.addColorStop(0,p.fx.shade);bamboo.addColorStop(.4,'#ceff58');bamboo.addColorStop(1,'#229e46');
  for(let i=0;i<3;i++) {
    p.push(0,-32*i);
    p.shape('M-7 0Q-4 -16 -7 -33H7Q4 -16 7 0Z',bamboo,'#006743');
    p.oval(0,-32,8,2,'#dfff92','#2e7b37',1);
    if(i>0)p.leaf(0,-32,17,(i===2?1:-1)*(1+.28*cos(f+i)),'#b4ef37');
    p.pop();
  }
}
export const bamboo:Fury={
  launch(p,t) {
    for(let i=0;i<3;i++) {
      const x=5+29*i*t;
      p.oval(x,0,11,19+10*i,'','#caff64',3);
      for(const sign of [-1,1])p.leaf(x,(16+i*8)*sign,19,PI/2+sign*t,'#70ff98');
    }
  },
  trail(p,w,s) {
    p.band(w,p.fx.shade,18,0,4,s);
    for(let i=-1;i<=1;i++)p.band(w,i?p.fx.light:'#feff9a',2.5,i*10,6,s+i*.74);
    for(let i=1;i<12*p.detail;i++) {
      const f=i/(12*p.detail);
      if(p.along(w,f,sin(i*4)*18,s+i,.46+.33*f)) {
        if(i%5) p.leaf(0,6,23,.45,p.fx.accent);
        else paw(p,.44);
        p.pop();
      }
    }
  },
  model(p,s,a,img) {
    p.push(0,0,.33*sin(s*2));
    p.push(-29,21,PI*.46,1.19,.63);
    cane(p,s);p.pop();
    p.emblem(img,57,0,-6);
    for(const side of [-1,1]){
      p.oval(side*11,12,5.3,5.1,'#31233d','#ffce81');
      p.star(side*21,-18,8+2*sin(2*s));
    }
    p.pop();
  },
  burst(p,t) {
    // Stagger the nodes growing out from the point of contact.
    for(let i=-3;i<=3;i++) {
      const f=ease((t-.04*Math.abs(i))*2.5);
      if(!f)continue;
      p.push(i*18,4,i*.155+.035*cos(14*t+i),1.14,f*(1.36-.16*Math.abs(i)));
      cane(p,10*t+i);p.pop();
    }
    const stamp=ease((t-.17)*4);
    p.halo(0,-27,64,'#087958f0');
    if(stamp) {
      p.push(0,-25,-.1);
      paw(p,(1.93-.52*ease((t-.38)*3))*stamp);
      p.pop();
    }
    for(let i=0;i<9*p.detail;i++){
      const x=104*ease(2*t)*cos(i*2.4);
      p.leaf(x,-67*sin(t*PI)+34*sin(i*2.4),17,7*t+i,p.fx.accent);
    }
  },
};

function moon(p:Brush) {
  p.shape('M0 -36C-52 -37 -52 37 0 36C-33 26 -33 -26 0 -36Z',
    p.gradient(-36,36,'#fff',p.fx.accent,p.fx.shade,p.fx.light),'#fdfef5',1.65);
  p.star(-32,4,7);
}
function gem(p:Brush) {
  p.shape('M0 -18L13 0L0 18L-13 0Z',p.fx.shade,'#fff8c4',1.7);
  p.shape('M0 -18L-13 0L4 4Z M0 18L13 0L4 4Z',p.fx.light);
  p.shape('M0 -18L13 0L4 4Z','#ffffff');
}
export const crescent:Fury={
  launch(p,t){
    for(const side of [-1,1]){
      p.push(17+16*t,side*(33*t),PI/2+side*(PI/2+t),.8);
      moon(p);p.pop();
    }
    p.push(16,0,2*t,1.31);gem(p);p.pop();
  },
  trail(p,w,s){
    p.band(w,p.fx.shade,11);
    for(const side of [-1,1]) {
      p.band(w,p.fx.accent,6,0,16*side,2*s);
      p.band(w,'#fffffa',2,0,16*side,2*s);
    }
    for(let i=1;i<7*p.detail;i++){
      const f=i/(7*p.detail);
      if(p.along(w,f,0,s+i,.22+.31*f)){gem(p);p.pop()}
    }
  },
  model(p,s,a,img){
    for(const side of [-1,1]){
      p.push(0,0,side*PI/2+s*2,.84+.13*cos(s*4));
      moon(p);p.pop();
    }
    p.oval(0,0,22,22,p.fx.shade+'a1','#e5faff');
    p.emblem(img,55);
  },
  burst(p,t){
    const grow=ease(t*3), clash=ease((t-.27)*3.5);
    p.push(0,-18*grow);
    for(const side of [-1,1]){
      p.push(-side*grow*43*(1-clash),0,(1-grow)*2,side*(.75+grow*.76),1.65);
      moon(p);p.pop();
    }
    if(clash>0){
      const count=Math.ceil(14*p.detail);
      for(let i=0;i<count;i++){
        const a=tau*i/count+clash*.33;
        p.push(cos(a)*clash*110,sin(a)*clash*87,a*2+t*3,.58);
        gem(p);p.pop();
      }
      p.push(0,0,.53,clash*1.37,.16);
      p.star(0,0,102,0,p.fx.light);
      p.star(0,0,91,0,'#fff');
      p.pop();
    }
    p.push(0,0,.64,.33+.79*grow,1+2*grow);
    gem(p);p.pop();p.pop();
  },
};

function hatchling(p:Brush,t:number){
  const gold=p.gradient(-20,21,'#fff88c','#ffcb2e','#ff8b2d');
  for(const side of [-1,1])p.wing(16*side,6,.4*cos(29*t),side,.94,'#ffdc68','#f49324');
  p.oval(0,0,24,21,gold,'#a94922',2);
  p.shape('M0 -17Q-13 -35 5 -22Q16 -30 8 -17',gold,'#a94922',1.8);
  for(const side of [-1,1]){
    p.oval(10*side,-4,3,4.3,'#41203e');
    p.oval(10*side-1,-6,1.4,1.4,'#fff');
    p.oval(16*side,3,4.7,3,'#ff8364');
  }
  p.shape('M-6 1Q0 -3 6 1L0 8Z','#ff8d2f','#aa441e');
}
export const chick:Fury={
  launch(p,t) {
    for(const side of [-1,1]){
      p.push(8,10*side,0,1,side);
      p.wing(0,0,PI*.56+.28*t,1,1.02,p.fx.light,p.fx.shade);p.pop();
      p.star(38+t*23,side*32*t,9);
    }
  },
  trail(p,w,s){
    p.band(w,'#ffba32',7);
    for(let i=1;i<11*p.detail;i++){
      const f=i/(11*p.detail);
      if(p.along(w,f,8*sin(16*f-s),0,.5+f*.65)) {
        p.oval(0,0,9,7,i%2?'#fff1aeeb':'#fffcffe6','#ffd879',1);
        p.push(0,sin(i)*19,i+s);
        p.shape('M-4 -6L6 0L-4 6Z',candy[i%6]!,'#fff9ef',1);
        p.pop();p.pop();
      }
    }
  },
  model(p,s,a,img){
    p.push(0,0,.18*sin(5*s));
    const side=cos(a)<0?-1:1;
    p.push(0,0,0,side,1);
    p.shape('M-15 2L-35 -8L-43 -20L-47 3L-20 12Z',
      p.gradient(-18,10,p.fx.light,p.fx.accent,p.fx.shade),'#773332',2);
    p.shape('M-42 -14L-43 -2L-39 -5Z','#fff6b1');
    p.shape('M-24 3L34 1Q29 21 1 20Q-15 19 -24 3Z',p.gradient(2,20,'#fff9a4',p.fx.accent,p.fx.shade),'#924628',2);
    p.shape('M-18 9Q10 21 30 5Q11 27 -18 9Z','#ffe06d');
    p.oval(32,1,3,4+16*Math.abs(sin(s*11)),'#fffbda','#aa5423');
    p.oval(32,1,5,5,'#ffb120','#a5422b');
    p.pop();
    p.emblem(img,49,0,-8);
    p.star(-side*33,-10,6,s);
    p.oval(0,15,12,3,'#fff6b7','#93411a',1.2);
    p.pop();
  },
  burst(p,t){
    const open=ease((t-.11)*3.7);
    for(let i=0;i<27*p.detail;i++){
      const a=(i+.5)*2.4;
      const d=ease(t*1.7)*(78+i%4*14);
      p.push(d*cos(a),d*sin(a)-89*t+125*t*t,a+t*9);
      p.shape('M-4 -7Q4 -2 5 -8L4 5Q0 12 -4 5Z',candy[i%6]!,'#fffecc',1);
      p.pop();
    }
    for(const side of [-1,1]){
      p.push(side*62*open,8-14*sin(t*PI),side*(open*1.25),side*1.2,1.2);
      p.shape('M0 -35C36 -35 48 28 0 28L-5 14L4 6L-2 0L5 -9L-2 -17L4 -24Z',
        p.gradient(-35,28,'#fffff6',p.fx.light,p.fx.accent),p.fx.shade,2.4);
      p.oval(15,-9,6,8,'#fff5f7');p.oval(9,14,4,5,'#fff5f7');
      p.pop();
    }
    p.push(0,-36*open,.1*cos(t*11),.25+1.12*open);
    hatchling(p,t);p.pop();
  },
};
