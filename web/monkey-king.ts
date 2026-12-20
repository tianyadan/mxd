import type { PetPose } from './pet-motion';

type Ink=string|CanvasGradient;
const outline='#542131', honey='#9e481b', wine='#7e1f32';
const {cos,sin,PI,abs,min,max}=Math;
const sides=[-1,1] as const;
const shapes=new Map<string,Path2D>();

/** A hand-drawn monkey rig in the same 320-unit coordinate system as the pet stage.
 * The hands follow the cheeks or the peach. The elbow joint is solved from the grip. */
export function monkeyKing(c:CanvasRenderingContext2D,stage:number,p:PetPose) {
  const {run,play,step,sway,sleep,cuddle,breath,eat,beat,bite,lift}=p;
  const king=stage===3, pilgrim=stage>1;
  const bob=sin(beat*2-.35), drive=cos(step)*run;
  const at=(x:number,y:number,rotation:number,paint:()=>void,sx=1,sy=sx)=>{
    c.save();c.translate(x,y);c.rotate(rotation);c.scale(sx,sy);paint();c.restore();
  };
  function path(d:string,fill?:Ink,stroke?:Ink,w=2) {
    let a=shapes.get(d);
    if(!a) {a=new Path2D(d);shapes.set(d,a)}
    if(fill) {c.fillStyle=fill;c.fill(a)}
    if(stroke) {c.strokeStyle=stroke;c.lineWidth=w;c.stroke(a)}
  }
  function dot(x:number,y:number,a:number,b:number,fill:Ink,stroke?:Ink,w=2) {
    c.beginPath();c.ellipse(x,y,a,b,0,0,PI*2);c.fillStyle=fill;c.fill();
    if(stroke) {c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
  }
  function blend(g:CanvasGradient,colors:string[]) {
    colors.forEach((k,i)=>g.addColorStop(i/(colors.length-1),k));return g;
  }
  const silk=(a:number,b:number,...colors:string[])=>blend(c.createLinearGradient(0,a,0,b),colors);
  const orb=(x:number,y:number,r:number,...colors:string[])=>blend(c.createRadialGradient(x,y,0,x,y,r),colors);
  const gold=(a:number,b:number)=>silk(a,b,'#ffffec','#fff18c','#ffb52a','#e06d12','#ffcc47');
  const ruby=(a:number,b:number)=>silk(a,b,'#ff9870','#ff3b2a','#bf102f','#700e32');
  const shine=(x:number,y:number,size:number)=>at(x,y,.15,()=>path('M0 -1 Q.1 -.12 .78 0Q.07 .09 0 1Q-.09 .11 -.78 0 Q-.09 -.12 0 -1','#fffde3'),size);
  function jade(x:number,y:number,r:number) {
    at(x,y,0,()=>{
      path('M0 -12Q18 -1 0 12Q-18 -1 0 -12Z',gold(-12,11),honey,1.5);
      path('M0 -8Q10 0 0 8Q-10 0 0 -8Z',silk(-7,7,'#004355','#00bfaa','#8cffe6'),'#804619',1);
      dot(-1,-3,1.7,1.6,'white');
    },r/12);
  }
  function fur() {
    for(const s of sides) at(0,0,0,()=>{
      dot(68,5,23,25,orb(73,-11,36,'#ffd076','#ca5123','#913021'),outline,2.6);
      dot(70,6,16,18,orb(78,9,23,'#ffcb8f','#ff955c','#a73227'),honey,1.7);
      path('M67 13 Q84 14 75 3 Q67 -5 65 7',undefined,'#bd502b',3);
      path('M73 -14Q86 -13 87 -1',undefined,'#ffe699',2.7);
      if(pilgrim) {
        dot(78,24,6,7,gold(17,31),honey,1.6);dot(78,24,3,3,'#973b2d');
      }
    },s,1);
    path('M-2 54Q-43 58 -64 38L-58 38Q-72 35 -79 20L-70 23Q-81 9 -76 -1L-71 4Q-81 -24 -66 -40L-73 -36Q-66 -53 -46 -58L-55 -64Q-28 -60 -13 -80L-13 -71Q8 -77 17 -94Q26 -80 18 -67Q39 -69 48 -78Q50 -65 41 -59Q61 -57 70 -42L64 -43Q79 -25 71 5L78 -4Q79 13 70 22L79 20Q74 33 59 38L64 39Q42 55 -2 54Z',
      orb(-18,-62,122,'#ffd779','#f49323','#db5414','#7b1b28'),outline,2.7);
    path('M-63 -41Q-48 -47 -37 -43Q-54 -36 -60 -17Q-61 -27 -56 -32Q-64 -30 -68 -23M-32 -55Q-18 -55 -1 -66Q-4 -54 -19 -49L-11 -49Q-26 -42 -43 -48M-1 -60 Q17 -73 16 -84Q25 -68 11 -60M21 -54Q33 -54 43 -63Q42 -55 33 -50Q52 -52 61 -40Q40 -48 32 -40','#ffdb69');
    path('M-46 -45Q-16 -17 2 -57Q10 -43 2 -34Q24 -39 33 -48Q22 -25 10 -26Q-2 -19 -6 -8Q-18 -20 -46 -45','#bf341d');
    for(const s of sides) at(0,0,0,()=>{
      path('M50 -22 Q63 -17 62 1 L65 -5 Q71 10 59 24 L66 22 Q57 34 48 32L51 36Q44 40 34 37Z','#ffb435');
      path('M58 -10Q66 9 54 16 M63 18L54 28',undefined,'#ffe893',1.7);
    },s,1);
    path('M0 -11C-18 -45 -61 -31 -55 6Q-63 21 -46 33Q-36 49 0 53Q36 49 46 33Q63 21 55 6C61 -31 18 -45 0 -11Z',
      orb(0,19,65,'#fffbdc','#ffe3ac','#f5a46e'),'#91341d',2);
    path('M-54 6C-52 -33 -23 -30 -1 -8Q-31 -27 -54 6M54 6C52 -33 23 -30 1 -8Q31 -27 54 6','#fff8cf');
    dot(0,31,33,20,orb(-4,23,37,'#fff5cf','#ffd49e','#ffc27a55'));
    path('M-23 46Q-2 55 22 46',undefined,'#fff3c4',2);
  }
  function face() {
    const shut=max(p.blink,sleep,bite*.88,play*.95);
    for(const s of sides) at(0,0,0,()=>{
      const smile=play>.4 || eat>.6;
      dot(40,25,17+4*play,12+3*play,orb(40,24,17,'#ff6889e6','#ff807488','#ff998000'));
      path('M37 27l2 -4M42 27l2 -4M47 26l2 -4',undefined,'#f8766d',1.3);
      at(29,7+sleep*3,.06*sway,()=>{
        if(shut>.75) path(smile?'M-14 5Q-2 -11 14 0L18 -2':'M-13 0Q0 12 14 0L16 -3',undefined,'#4c1926',3.8);
        else at(0,0,0,()=>{
          dot(0,0,15,17,orb(-4,7,22,'#fff','#fff9e8','#efc291'),'#813d22',1.2);
          const look=(3*sway+4*run)*s-2;
          dot(look,.3,12,16.6,orb(look,12,27,'#fff994','#ffaf20','#862334','#280e29'),'#441727',1.2);
          dot(look,-2.5,9.1,12.1,orb(look,4,14,'#732739','#2a0f25','#120c22'));
          dot(look-5*s,-8,4.4,4.8,'#ffffff');
          dot(look+5*s,-3,2,1.7,'#fffddc');
          shine(look,11,3.4);
          path('M-15 -1Q-10 -20 12 -14L19 -19Q18 -11 13 -9Q17 -6 16 1Q5 -18 -15 -1','#411122');
        },1,1-shut*.95);
        at(0,-18-3*sleep-4*play,-.07*sway+.24*sleep+.34*play,()=>{
          path('M-18 2Q-9 0 0 -6Q8 -10 16 -5Q8 -5 3 -1Q-7 6 -18 2','#6a2120','#621f26',.9);
        });
      });
    },s,1);
    dot(0,21,6,3.6,orb(-1,19,7,'#b64a2d','#601922'));
    dot(-1.5,19,2.1,.9,'#fff8dd');
    if(sleep>.5) dot(0,33,3+breath,2.9+breath,'#a14335',outline,1.4);
    else if(eat>.45 && bite<.55) {
      path('M-12 31Q-5 37 0 31Q6 37 12 31',undefined,outline,2.3);
      dot(13,35,5,3,'#ffb08c77');
    } else at(0,30,-.045+.09*sway,()=>{
      path('M-13 -1Q-3 3 13 -3C9 14 -8 16 -13 -1Z',ruby(-10,12),outline,1.9);
      path('M-7 7Q0 1 7 6Q1 13 -7 7','#ff91a0');
      path('M-10 1L-5 2L-7 5Z','#fff');
    },1+play*.23,.61+.62*play+.25*run+eat*bite);
  }
  function crown() {
    if(!pilgrim) {
      path('M-32 -51Q-13 -33 9 -53Q2 -27 -17 -28Q-9 -25 -7 -19Q-26 -24 -32 -51',gold(-52,-17),'#a73919',1.6);
      return;
    }
    path('M-71 -13Q-7 -48 71 -15L67 -29Q-2 -63 -67 -28Z',gold(-43,-18),honey,2.4);
    path('M-67 -24Q-8 -59 66 -24',undefined,'#fffcc0',2.4);
    for(const s of sides) at(0,0,0,()=>{
      if(king) {
        path('M1 -39Q29 -68 62 -60Q57 -47 44 -43L56 -42Q40 -30 24 -33L18 -23Z',gold(-60,-23),honey,2);
        path('M14 -37L48 -55L22 -35M20 -34L42 -41L23 -30','#b04b13');
      }
      path('M-2 -26C6 -52 33 -37 24 -24C18 -15 4 -23 13 -30Q8 -18 22 -20Q7 -11 -3 -21Z',gold(-40,-16),honey,1.5);
      shine(20,-35,4+.9*sway);
    },s,1);
    if(king) {
      path('M0 -88L12 -74L11 -61L24 -70 Q31 -52 9 -35L0 -27L-10 -34Q-30 -49 -26 -70L-12 -60L-13 -72Z',gold(-86,-33),honey,2.3);
      path('M0 -79L5 -60L0 -50L-6 -61Z','#ab3532');
      jade(0,-51,15);shine(3,-59,5.2);
    }
    jade(0,-28,king?12:8);
  }
  function plume(s:number) {
    at(14*s,-59,s*(.05*bob+.20*run+.09*cuddle+.18*sleep),()=>{
      path('M-5 5C22 -66 110 -64 127 33L119 22L121 32L111 20Q82 -59 -4 9Z',
        silk(-44,22,'#ffec6e','#fb4924','#b81147','#641b4e'),wine,2.2);
      path('M3 -8C48 -73 116 -21 123 24C96 -46 37 -45 3 -8','#ffe373');
      for(let i=0;i<5;i++) at(36+15*i,-34+1.2*(i-1)*(i-1)*2,.3+i*.18,()=>{
        path('M-4 -4Q5 -10 7 -4L6 2Q2 4 -4 -4',i%2?'#ffea8f':'#8f2342');
      });
      at(120,22,.2*sway,()=>jade(0,0,7));
    },s*.88,.95);
  }
  function staff() {
    const tube=blend(c.createLinearGradient(-6,0,6,0),['#72202a','#fc3c2d','#ffad55','#be151f','#710f28']);
    path('M-5 -110H5V81H-5Z',tube,outline,2);
    for(const [y,length] of [[-122,44],[43,40]] as const) at(0,y,0,()=>{
      const metal=blend(c.createLinearGradient(-8,0,8,0),['#b44b10','#ffb42d','#fffeb4','#ffaf27','#a94517']);
      c.fillStyle=metal;c.strokeStyle=outline;
      c.beginPath();c.roundRect(-7,0,14,length,4);c.fill();c.stroke();
      for(const stop of [2,8,length-8,length-2]) at(0,stop,0,()=>path('M-7 -2H7V2H-7Z',metal,honey,1.2));
      jade(0,length/2,8);
      shine(-3,6,5);
    });
  }
  function tail() {
    const d='M-14 37C-83 92 -146 39 -119 -3C-98 -37 -66 -2 -82 14Q-92 24 -99 13';
    path(d,undefined,outline,15);
    path(d,undefined,silk(-5,58,'#ffe476','#ff9822','#e04314'),10.5);
    path('M-48 53C-94 68 -137 34 -118 0',undefined,'#ffce56',2.8);
    dot(-99,13,5.5,5,'#ffd36a');
  }
  function armor() {
    path('M-39 -8Q-39 -38 0 -36Q36 -39 39 -11L32 30L0 53L-32 30Z',
      pilgrim?ruby(-32,42):silk(-30,40,'#68ecda','#0fa19a','#08577a','#09264b'),outline,2.4);
    for(const s of sides) at(0,0,0,()=>{
      path('M0 -8L32 -27L27 -13L-1 11L0 5',gold(-21,10),honey,1.5);
      if(pilgrim) {
        for(let j=0;j<3;j++) at(0,j*7,0,()=>path('M0 0L31 -16L30 -5L1 8',gold(-11,8),honey,1.25));
        path('M15 20Q37 9 39 11L49 38L23 42Z',gold(15,40),outline,1.8);
        path('M23 24L40 20M26 31L43 27M27 38L46 34',undefined,honey,2);
      }
    },s,1);
    path('M-33 16Q0 24 33 16L33 26Q0 33 -33 26Z',silk(16,29,'#593051','#311832'),outline,1.8);
    path('M-20 24Q0 30 21 24L16 50L0 56L-16 50Z',gold(28,54),honey,2.1);
    path('M-13 29L13 29L10 46L0 51L-10 46Z',ruby(27,51));
    path('M-7 36L0 43L8 35L0 39Z','#ffeb95');
    jade(0,23,11);
    path('M-49 -32Q-32 -48 -7 -39L38 -39Q48 -37 48 -23Q29 -8 -8 -12L-20 -4L-41 -17Z',ruby(-41,-11),wine,2);
    path('M-35 -27Q-6 -14 26 -27L38 -30Q15 -12 -28 -17Z','#ff6734');
    path('M-36 -30Q-14 -23 20 -30',undefined,'#ffa546',2.5);
    if(king) {
      for(const s of sides) at(0,0,0,()=>path('M0 -13Q20 -27 31 -15Q25 -13 15 -13L22 -9Q15 -6 9 -7L15 -4L0 3Z',gold(-20,3),honey,1.7),s,1);
      jade(0,-9,11);
    }
  }
  function leg(s:number) {
    const stride=s*drive;
    const tuck=run*max(0,s*sin(step));
    const x=s*(25+11*sleep)+28*stride, y=60-23*tuck+4*stride;
    const hipX=s*17;
    at(hipX,28,-Math.atan2(x-hipX,y-28),()=>{
      path('M-15 0Q-25 20 -13 34Q-7 46 12 36Q20 33 16 21L13 0',silk(5,36,'#130b33','#6b4a68','#21213c'),outline,2.4);
    },1,Math.hypot(x-hipX,y-28)/30);
    at(x,y,s*(.12+sleep*.7)+.59*stride,()=>{
      path('M-14 -6L12 -6L14 6Q29 4 26 18Q24 25 -13 21L-16 15Z',silk(0,22,'#fb5330','#8b1528','#401630'),outline,2.4);
      path('M-15 14Q0 20 13 14Q17 5 24 10Q30 14 23 20Q8 24 -14 21Z',gold(10,23),honey,1.6);
      path('M-18 -7H16V-1L-2 5L-17 0Z',gold(-8,5),honey,1.6);
      if(king) jade(4,0,6);
    },s,1);
  }
  function peach() {
    path('M-2 20Q-34 16 -23 -11Q-13 -24 -9 -18Q0 -18 5 -26Q13 -15 19 -14Q36 11 10 20Z',
      orb(-6,-3,24,'#fffbdc','#ffce9a','#ff8a74','#ed3150'),wine,2);
    path('M4 -21Q14 -7 6 2',undefined,'#ec5762',1.8);
    path('M-16 -11Q-23 -2 -17 3',undefined,'#fffbe7',3.2);
    path('M2 20Q-20 6 -31 11Q-24 29 -1 24Q23 28 29 7Q9 8 2 20',silk(7,23,'#dfff62','#5bac27','#27744e'),'#345621',1.5);
    const bites=Math.max(0,Math.floor(p.u*4-.45)+1);
    for(let i=0;i<bites;i++) {
      at(7-(i%2)*12,-19+i*3,.14,()=>{
        path('M-9 -2Q0 -9 9 -2Q11 4 6 5Q3 10 -2 7Q-11 9 -9 -2','#fff3cc','#ffa780',1.4);
      });
    }
  }
  function arm(s:number,x:number,y:number) {
    const ax=34*s, ay=-8;
    const dx=x-ax,dy=y-ay, d=Math.hypot(dx,dy);
    const bend=Math.sqrt(max(0,31*31-d*d*.25));
    const ex=ax+dx*.5+s*bend*.66, ey=ay+dy*.5+bend*.83;
    function bone(x0:number,y0:number,x1:number,y1:number,hand:boolean) {
      at(x0,y0,Math.atan2(y1-y0,x1-x0)-PI/2,()=>{
        path('M-12 0Q-20 23 -9 34Q0 40 11 32Q18 20 12 0Z',
          hand?gold(0,36):silk(1,34,'#fba64c','#cd4325','#9f171f'),outline,2.3);
        if(hand) {
          path('M-13 9L12 17M-14 16L12 24',undefined,honey,2);
          path('M-15 24H15V32H-15Z',ruby(24,32),outline,1.4);
        }
      },1,max(.33,Math.hypot(x1-x0,y1-y0)/32));
    }
    bone(ax,ay,ex,ey,false);
    if(pilgrim) at(ax,ay,-s*(.28+.2*run),()=>{
      path('M-14 -11 Q12 -29 31 -11L22 -12L29 -3L18 -5L24 5Q10 14 -17 4Z',gold(-16,9),honey,1.9);
      path('M-8 0L18 3L10 -7L22 -5Q7 -14 -8 -7Z',silk(-9,2,'#ec7826','#be4017'));
      path('M-6 -10Q7 -15 17 -11',undefined,'#fffdb4',1.8);
      if(king) jade(0,-4,7);
    },s,1);
    bone(ex,ey,x,y,true);
  }
  function palm() {
    path('M-10 -6C-10 -17 4 -15 9 -10Q16 -5 12 5Q12 12 1 13Q-10 12 -12 5Q-17 -4 -10 -6Z',
      orb(-4,-5,19,'#fff6c8','#ffd685','#ff9954'),outline,2);
    path('M-10 -6Q-3 -13 0 -5L-5 0M9 -6L5 -4M11 0L6 1M9 5L4 6',undefined,'#b95a2c',1.6);
  }

  const cx=152+6*sway+9*cuddle+run*8;
  const cy=201-2.4*breath-15*lift-10*abs(cuddle)+4*bite+10*sleep;
  const headX=5*sway+13*run+12*cuddle,headY=-65+breath*2+9*sleep+3*bite;
  const angle=.044*sway+.13*run+.17*cuddle-.17*sleep;
  const mouth={x:headX-29*sin(angle),y:headY+29*cos(angle)};
  const peachY=mouth.y+46-bite*29;
  const peachSize=(1-.36*p.u)*eat;
  const stow=max(play,eat,sleep);
  at(cx,cy,0,()=>{
    at(0,0,.11*bob+.13*sleep-.05*drive,tail,.92);
    for(const s of sides) leg(s);
    at(0,1,.07*cuddle+.04*drive,()=>{
      at(-26,-26,.14+.11*breath+.08*drive,()=>{
        path('M0 6C-42 -20 -49 39 -111 14Q-104 31 -90 33L-105 35C-44 57 -36 -4 1 20Z',ruby(5,43),wine,1.8);
        path('M-97 24Q-65 44 -29 13Q-61 47 -97 24Z','#ff943e');
      },king?1:.72,1);
      armor();
    });
    const grips=sides.map(s=>{
      const reach=1-stow;
      const swing=s===1 && pilgrim?0:drive*31;
      return {
        s,
        x:(s*(s===1&&pilgrim?83:55)+swing)*reach+(headX+s*47)*play+
          (mouth.x+s*(20*peachSize+4))*eat+(headX+s*16)*sleep,
        y:((s===1&&pilgrim?4:24)+s*(6*bob-13*drive))*reach+
          (headY+26+3*s*cuddle)*play+(peachY+6)*eat+(headY+52)*sleep
      };
    });
    if(pilgrim && stow<1) {
      const hand=grips[1]!;
      at(hand.x,hand.y,.264+.091*bob+.125*run,staff,1-stow);
    }
    // Forearms come forward when the animal cuddles, eats or curls up.
    if(stow<.45) for(const g of grips) arm(g.s,g.x,g.y);
    at(headX,headY,angle,()=>{
      if(king) for(const s of sides) plume(s);
      fur();face();crown();
    },king?.975:pilgrim?1:1.08);
    if(stow>=.45) for(const g of grips) arm(g.s,g.x,g.y);
    if(eat>0) {
      at(mouth.x,peachY,.2*sway,peach,peachSize);
      const t=(p.u*4+.55)%1;
      for(const s of sides) dot(mouth.x+s*(9+t*17),mouth.y+4+21*t-12*sin(PI*t),eat*2.7*(1-t),eat*3*(1-t),'#ff9f36');
    }
    for(const g of grips) at(g.x,g.y,g.s*(.16+.28*play-.52*eat),palm,g.s,1);
  },king?.96:1);
}
