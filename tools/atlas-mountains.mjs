import { bronze, gold, jade, tau } from './atlas-paint.mjs';
import { gem } from './atlas-deck.mjs';

const spring = ['#174958','#278460','#a7d946'];
const maple = ['#88323c','#e5492f','#ffad39'];
const peach = ['#5b326b','#ec77a1','#ffe3bb'];
const lanternRed = ['#681e40','#c13937','#ff7541','#c02b2d','#572044'];

function bamboo(p,x,y,s,angle) {
  const { at, across, path, rect, line, repeat, random } = p;
  at(x,y,s,() => {
    for (let j=0;j<9;j++) at(0,-j*93,1,() => {
      rect(-13,-94,26,98,across(-13,13,'#173f45','#408547','#b8d957','#429664','#174955'),'#164438',1,6);
      line(-15,-90,15,-90,'#224b38',5);
      line(-13,-92,14,-92,'#e3f995',2);
      if(random()<.61) at(0,-90,1,() => {
        path('M0 0Q25 -46 108 -51M42 -34L72 -63M73 -46L132 -38',null,'#214f43',3);
        repeat(10,i => {
          const u = 17+i*10;
          at(u,-15-Math.min(u*.5,32),random(.48,1.18),() => {
            path('M0 0Q43 -17 82 23Q47 12 0 0',across(0,83,'#1b5b4a','#83bf40','#dafd79'),'#21643e',1.4);
            path('M2 0Q34 0 74 19',null,'#fffcc578',1);
          },random(-1.4,.89));
        });
      },0,random()<.5 ? -1:1);
    });
  },angle);
}

function roof(p,x,y,s,color) {
  const { at, path, line, vertical, rect, jewel } = p;
  at(x,y,s,() => {
    path('M-159 -18Q-25 32 159 -18L103 24H-103Z',vertical(-16,26,...bronze),'#532040',4);
    for(let i=-7;i<=7;i++) line(i*16,3,i*15,22,'#f4b55b',4);
    path('M-177 -37Q-91 -19 0 -85Q96 -16 177 -37Q143 11 0 11Q-149 11 -177 -37',vertical(-78,10,...color),'#552544',4);
    for(let i=-11;i<=11;i++) {
      const u=i*15, h=Math.abs(i);
      path(`M${u} ${8-h*h*.28}Q${u*.67} -19 ${u*.34} ${-78+h*3.9}`,null,'#fff6c960',2);
    }
    path('M-177 -37Q-149 11 0 11Q143 11 177 -37',null,'#ffda75',5);
    for(const i of [-1,1]) jewel(i*177,-37,7);
    jewel(0,-85,9);
    rect(-124,17,248,9,vertical(17,26,...gold),'#712537',2,3);
  });
}

function pagoda(p,x,y,s,n,color=jade) {
  const { at, across, line, rect, vertical, jewel, glow } = p;
  at(x,y,s,() => {
    let v=0;
    for(let i=0;i<n;i++) {
      const z = 1-i*.13;
      at(0,v,z,() => {
        rect(-105,-91,210,91,across(-105,105,'#743341','#fff4b6','#fffac5','#f3a363','#823545'),'#602044',3);
        for(let u=-90;u<=90;u+=45) {
          rect(u-8,-78,16,81,across(u-8,u+8,...lanternRed),'#602044',1);
          if(u===90) continue;
          rect(u+8,-72,29,62,vertical(-72,-10,'#ff972c','#fff586'),'#722e46',2);
          line(u+23,-71,u+23,-8,'#ad5842',2);
          for(const y of [-49,-27]) line(u+7,y,u+37,y,'#ad5842',2);
          glow(u+21,-33,38,'#ffe66b',.48);
        }
        rect(-119,-4,238,13,vertical(-4,9,...bronze),'#62243d',3);
        roof(p,0,-104,1,color);
      });
      v-=101*z;
    }
    const top = v-85*(1.13-.13*n);
    line(0,top,0,top-46,'#643049',6);
    for (const d of [0,11,23,36]) jewel(0,top-d,10-.16*d);
  });
}

function bridge(p,x,y,s,color) {
  const { at, path, line, vertical, jewel, rect } = p;
  at(x,y,s,() => {
    for (const d of [-1,1]) {
      rect(d*349-52,-19,104,88,vertical(-19,58,...bronze),'#632733',3,8);
      rect(d*349-58,-26,116,17,vertical(-26,-8,...gold),'#632733',3,5);
    }
    const arch = 'M-390 3Q0 -284 390 3L387 57Q0 -241 -387 57Z';
    path(arch,vertical(-144,12,...color),'#603340',4);
    for(let i=-8;i<=8;i++) {
      const u=i*46, h=1-(u/390)**2;
      line(u,-142*h,u,-142*h-59,'#74293d',10);
      line(u-2,-140*h,u-2,-140*h-54,'#f59f61',2.5);
      jewel(u,-142*h-58,8);
    }
    path('M-390 -48Q0 -345 390 -48M-390 -19Q0 -313 390 -19',null,'#8f293a',10);
    path('M-390 -51Q0 -348 390 -51M-390 1Q0 -285 390 1',null,'#ffde86',3);
  });
}

function forest(p,boss) {
  const { sky, fade, repeat, random, mist, rays, verge, dust, water, outcrop, path, vertical, lantern, moon } = p;
  sky(...(boss ? ['#0d2658','#1d8f94','#d0f7bd']:['#0c99b4','#76f9cb','#fff9bc']));
  if(boss) moon(480,145,64,'#dafff5',true);
  for(let j=0;j<3;j++) {
    fade(.16+.09*j,()=>repeat(13,()=>bamboo(p,random(0,1280),420,random(.52,.95),random(-.26,.26))));
    fade(.53,()=>mist(365,'#bbffe3',186));
  }
  for(const x of [134,1022]) {
    outcrop(x,210,241,234,'#286979','#66cdc2','#1d345b');
    verge(x,211,198,spring);
    path(`M${x} 216h118q-14 162 24 224h-167q42-146 25-224`,vertical(216,430,'#effffb','#6ddfec','#eafffc'));
    repeat(14,()=> {
      const u = x+random(2,114);
      path(`M${u} 217q-13 110 7 ${random(165,217)}`,null,'#ffffffa4',random(1,6));
    });
  }
  if(boss) {
    outcrop(793,349,173,96,'#27637a','#5dd3b6','#244675');
    pagoda(p,793,355,.84,3,lanternRed);
  }
  bridge(p,boss?527:633,408,boss?.71:1.07,boss?lanternRed:bronze);
  if(!boss) pagoda(p,635,263,.51,1);
  rays(boss?503:740,'#fffbc1',.24);
  water(407,'#a5ffd4','#087490','#fffed4');
  for (const x of [0,1280]) {
    repeat(5,()=>bamboo(p,x+random(-119,110),526,random(.8,1.78),random(-.35,.35)));
    lantern(x?1090:205,boss?103:165,.78);
    verge(x,486,320,spring,boss?['#e588e2','#bbf4ff']:['#fff799','#fffadf']);
  }
  dust(117,boss?'#ffeb83':'#efffa6',110,465);
}

function wheel(p,x,y,s) {
  const { at, line, rect, oval, vertical, jewel, repeat } = p;
  at(x,y,s,() => {
    for(const sign of [-1,1]) line(0,0,sign*90,168,'#742d25',23);
    repeat(14,i => at(0,0,1,() => {
      line(0,0,0,-136,'#532442',14);
      line(0,0,0,-132,'#cf7043',8);
      rect(-15,-139,31,27,vertical(-139,-112,...bronze),'#59213c',2,6);
    },i*tau/14));
    for(const r of [36,106,122]) {
      oval(0,0,r,r,null,'#623142',16);
      oval(0,0,r,r,null,vertical(-r,r,...bronze),10);
    }
    jewel(0,0,27);
    gem(p,0,0,15,'#20ebc4');
  });
}

function paddies(p,boss) {
  const { sky, clouds, ridge, birds, moon, at, mist, rays, oval, line, rect, random, repeat, vertical, fade, verge, path, star } = p;
  sky(...(boss?['#833f9a','#ff8b52','#ffdd96']:['#0f80df','#9ae5fe','#fffac2']));
  moon(boss?832:453,boss?162:131,boss?62:39);
  clouds(159,boss?'#df7182':'#81c4f9',boss?'#ffeba2':'#ffffee');
  ridge(296,167,boss?'#985679':'#508bd6',boss?'#ffb783':'#c0efe8');
  birds(530,147,'#4c455c',.81);
  for (const x of [191,413,929,1084]) {
    pagoda(p,x,265,random(.32,.47),x===929?2:1,bronze);
    verge(x,271,92,spring);
  }
  rect(0,271,1280,230,vertical(271,501,'#95af4e','#4c7131'));
  repeat(6,i => {
    const x=(i%2?913:145)+random(-80,80), y=292+i*34;
    oval(x,y,803,23,'#49744a','#365443',3);
    oval(x,y-6,803,21,vertical(y-47,y+52,boss?'#ffdf69':'#ecf97b',boss?'#df7735':'#88bc3b'),'#ddfa7f',5);
    oval(x,y-7,648,15,vertical(y-44,y+25,boss?'#ec975b':'#61bbc5',boss?'#ffe780':'#daebbc'));
    repeat(115,()=> {
      const u = random(-600,600), v = y+13*Math.sqrt(1-(u/661)**2)+random(-6,4);
      for(let j=-1;j<=1;j++) line(x+u,v,x+u+j*4,v-random(3,11),j?'#568434':'#e5d43b',2.7);
    });
  });
  if(boss) {
    verge(525,372,168,spring);
    pagoda(p,525,365,.96,2,lanternRed);
    wheel(p,346,372,.49);
    wheel(p,707,382,.62);
  } else {
    verge(662,481,111,spring);
    wheel(p,662,308,1);
    verge(1040,360,117,spring);
    pagoda(p,1040,356,.64,1);
  }
  fade(.34,()=>mist(448,'#fffba3',87));
  rays(boss?873:486,'#fff9be',.22);
  for (const x of [2,1274]) {
    repeat(38,()=>at(x+random(-270,270),505,random(.41,1.02),()=> {
      path('M0 0Q-18 -94 15 -143M-2 -17Q18 -109 63 -113Q28 -81 -2 -17', '#90a203','#758426',3);
      repeat(8,i=>oval(17+i*5,-143+1.21*i*i,5,12,i%2?'#fff674':'#ecae2e','#c17126',1,-.6));
    },random(-.7,.5)));
    verge(x,486,323,['#427544','#9eab2a','#ffe543'],['#ff8b37','#ffffcc']);
  }
  // Lotus beds catch the low light in the nearest flooded terrace.
  for(const u of [307,388,864,960]) at(u,458+random(-4,6),random(.71,1.06),()=>{
    path('M1 3L-60 -10C-94 20 74 31 67 0Q56 -25 -57 -14Z',vertical(-16,20,'#caf780','#409844','#266452'),'#39593e',2);
    for(let j=-3;j<=3;j++) p.line(1,3,j*18,14-Math.abs(j)*2,'#dfec8099',1.5);
    path('M-4 5Q12 -21 0 -38',null,'#467031',4);
    for(let j=-3;j<=3;j++) oval(j*6,-41+Math.abs(j)*4,6,19,vertical(-53,-26,'#fffce0','#fb91ad','#ed4b86'),'#b54d71',.8,j*.41);
    p.jewel(0,-31,6);
  });
  repeat(24,()=>star(random(20,1260),random(264,431),random(3,9)));
}

function tree(p,x,y,s,leaves) {
  const { at, path, repeat, random, foliage, across } = p;
  at(x,y,s,() => {
    path('M-129 0C21 -71 -61 -193 -29 -275Q-25 -311 -113 -415Q-38 -383 -12 -333Q41 -442 160 -436Q78 -420 39 -331Q144 -387 280 -337C123 -370 44 -291 30 -226C5 -77 109 -25 178 0Z',across(-68,99,'#3f2043','#602841','#b86336','#673145','#311e39'),'#39203f',4);
    for(let j=0;j<8;j++) {
      const u=random(-11,36);
      path(`M${u} -263Q${u-46} -61 ${u+random(5,119)} -12`,null,'#fcb45e70',random(1,5));
    }
    repeat(30,()=>foliage(random(-166,285),random(-461,-327),random(51,124),leaves));
  },0,x<640?1:-1);
}

function shrine(p,boss) {
  const { sky, moon, ridge, clouds, water, at, repeat, random, across, path, rect, vertical, jewel, lantern, verge, oval, dust } = p;
  sky(...(boss?['#371365','#c94762','#fdb455']:['#d75459','#ffb755','#fff3ac']));
  moon(boss?412:859,191,boss?92:60,'#fff5b7');
  clouds(186,boss?'#b34c71':'#ef9b5b','#fff1c8');
  ridge(359,184,'#954259','#fec37c');
  p.outcrop(boss?712:884,348,151,88,'#a3313c','#df7650','#4f2150');
  pagoda(p,boss?712:884,357,boss?.87:.52,boss?3:2,lanternRed);
  bridge(p,607,412,.87,lanternRed);
  water(388,'#ffc583','#a0374a','#fff5c2');
  tree(p,114,482,1.05,maple);
  tree(p,1207,490,1.17,maple);
  const gate = (x,y,s) => at(x,y,s,() => {
    for (const d of [-1,1]) at(125*d,0,1,() => {
      rect(-20,-325,40,330,across(-20,20,...lanternRed),'#632034',3);
      for (const v of [-315,-65,-41]) rect(-24,v,48,16,vertical(v,v+16,...gold),'#632034',2,4);
      rect(-28,-39,56,48,across(-28,28,...bronze),'#642740',3,5);
      jewel(0,-258,10);
    },-d*.065);
    rect(-181,-265,362,20,vertical(-265,-245,...lanternRed),'#612a38',3);
    path('M-211 -359Q0 -306 211 -359L179 -319Q0 -281 -179 -319Z',vertical(-355,-299,...lanternRed),'#521632',4);
    path('M-217 -358Q0 -309 217 -358',null,'#3a1c42',17);
    path('M-217 -366Q0 -317 217 -366',null,'#ffbb54',3);
    path('M-111 -254Q0 -171 111 -254',null,'#7a3e2d',9);
    path('M-111 -254Q0 -171 111 -254',null,'#ffd761',5);
    for (let u=-80;u<=80;u+=40) {
      const v = -215-u*u*.0033;
      path(`M${u} ${v}l-4 15 9 4 -7 15`, null,'#fff3d1',8);
    }
    gem(p,0,-281,35,'#fe7064');
  });
  if(boss) { gate(308,486,.87); gate(1053,488,.7); }
  else gate(601,486,1.05);
  for(const x of [127,298,967,1176]) lantern(x,random(123,222),random(.76,1.11));
  for(const side of [0,1280]) verge(side,490,284,maple,['#fff7a4','#ff7443']);
  repeat(78,()=>oval(random(0,1280),random(49,472),random(4,11),3.5,p.pick(['#ffaf30','#ff673e','#fff3c5']),null,1,random(-2,2)));
  dust(52,'#ffef93',221,468);
}

function village(p,boss) {
  const { sky, dust, ridge, moon, mist, fade, repeat, line, lantern, path, verge, water, random, glow, oval, star } = p;
  sky(...(boss?['#0d154d','#6444a9','#ff97ac']:['#201374','#2869bf','#ffc89f']));
  dust(205,'#fffac2',0,285);
  moon(boss?644:813,177,boss?114:77,'#fff7ba',true);
  ridge(372,146,'#5c3f91','#fcabb3');
  p.rect(0,375,1280,44,p.vertical(375,419,...bronze));
  for (let i=0;i<10;i++) pagoda(p,120+i*114,381,random(.43,.64),i%3+1,i%2?jade:lanternRed);
  fade(.56,()=>mist(361,'#fa83a6',109));
  if (boss) {
    bridge(p,640,397,.91,lanternRed);
    pagoda(p,284,396,.94,3);
    pagoda(p,977,395,.9,3,lanternRed);
    for(const x of [397,910]) {
      repeat(16,i=>{
        const u = Math.cos(i*tau/16), v = Math.sin(i*tau/16);
        line(x+u*17,125+v*17,x+u*71,125+v*71,'#ffd8a8a6',1.4);
        star(x+u*79,125+v*79,random(3,10));
      });
    }
  } else {
    pagoda(p,549,375,.9,3,lanternRed);
    pagoda(p,823,379,.76,2);
    tree(p,1169,485,.89,peach);
  }
  water(398,'#ef9fbc','#293684','#ffe585');
  for(const side of [0,1280]) verge(side,491,310,peach,['#ff97c9','#fff0d1']);
  path('M525 99L644 103',null,'#47233d',3);
  for(let i=-5;i<=5;i++) {
    const x = 644+i*119, y = 103-i*i*4;
    if(i===0) continue;
    line(x-119,103-(i-1)**2*4,x,y,'#47233d',3);
    lantern(x,y,i%2?.94:.59,i%2?'#ff692d':'#ff448c');
  }
  repeat(33,() => {
    const x = random(112,1175), y = random(407,473);
    glow(x,y,35,'#ff9853',.73);
    oval(x,y+3,11,3,'#e56f5c');
    oval(x,y-3,4,7,'#ffff9a');
  });
}

function dragon(p,boss) {
  const { sky, clouds, ridge, moon, outcrop, fade, rays, mist, dust, lantern, verge, at, random, repeat, path, oval, poly, vertical, across, jewel, glow } = p;
  sky(...(boss?['#1b266a','#0fae8e','#fee283']:['#1b89c7','#8ae9da','#fffaa4']));
  moon(boss?765:432,165,boss?97:79,'#fff9b3');
  clouds(176,boss?'#4a95ab':'#9bdff2');
  ridge(435,323,boss?'#276c95':'#3891a7','#c8f5df',true);
  for(const x of [108,348,946,1201]) {
    const y = x===348 ? 338 : random(204,322);
    outcrop(x,y-23,110,319,'#407584','#9aded5','#1c4163');
    verge(x,y,81,spring);
    if(x>900 || x===108) pagoda(p,x,y,.42,3);
  }
  at(boss?682:601,boss?250:233,boss?.97:.85,() => {
    const skin = boss ? gold : jade;
    // The dragon winds around the summit, with its pearl held just below the jaw.
    const coil = 'M-252 53C-480 336 274 179 292 35C305 -88 205 -174 90 -87C-13 -6 196 45 65 113Q-63 169 -73 35';
    path(coil,null,'#263551',62);
    path(coil,null,vertical(-116,137,...skin),55);
    path(coil,null,'#fff2879c',7);
    repeat(14,i=>{
      const angle = -1.42+i*.137, u=159+129*Math.cos(angle), v=27+129*Math.sin(angle);
      at(u,v,.81,()=>{
        path('M-17 -10Q1 8 16 -10M-15 1Q2 18 15 1',null,'#fffab681',2.6);
      },angle);
    });
    for(let j=0;j<15;j++) {
      const a=tau*j/41-1.17, u=160+124*Math.cos(a), v=25+127*Math.sin(a);
      at(u,v,1,()=>poly([18,-14,51,6,22,12],vertical(-15,19,...gold),'#543342',2),a);
    }
    at(-100,1,1.17,() => {
      path('M-126 27L-83 3L-32 38L-63 49L-139 42Z','#291935','#263450',3);
      path('M-94 -4Q-110 -95 0 -57Q75 -71 113 -113L75 -45L100 -27L54 -11L90 7L38 19L72 39L19 50L30 67Q-35 69 -59 42Q-120 77 -155 41L-127 37Q-99 44 -66 19Q-123 35 -151 16Q-169 -21 -123 -15Z',across(-156,99,...skin),'#254054',4);
      path('M-78 25Q-55 24 -84 53Q-75 36 -96 34M-137 18L-132 32L-114 26','#ffffb0','#543f34',1.5);
      path('M-33 -22Q31 -24 68 -51M-40 7Q15 3 44 42M-29 -8Q30 -4 72 -24',null,'#fff496a8',3);
      path('M-156 40Q-115 60 -71 36Q-90 61 -122 64Z','#ffc660','#724239',1.5);
      oval(-128,1,10,5,'#153046',null,1,-.2);
      path('M-94 -36Q-67 -79 -7 -99L-24 -74L59 -114Q32 -70 -29 -47Z',vertical(-124,-39,...gold),'#673844',3);
      path('M-107 -18Q-61 -29 -16 -56Q-45 -12 -69 2Z',vertical(-45,0,'#ffb146','#fff56a'),'#294060',4);
      oval(-75,-19,5,12,'#492242');
      path('M-142 -3Q-126 -18 -101 -3M-157 18Q-92 31 -48 19M-124 26Q-206 100 -260 54T-352 47',null,'#ffec95',5);
      path('M-133 18Q-199 -43 -257 -16T-342 -34',null,'#ffe269',4);
      oval(-76,-24,3,4,'#ffffff');
    });
    glow(-244,113,82,'#ffff9a');
    jewel(-244,113,32,'#fb7440');
  },boss?-.21:.04,boss?-1:1);
  fade(.85,()=>mist(421,'#edffdf',145));
  clouds(461,boss?'#77a4cf':'#afd5ee');
  rays(boss?780:471,'#fffec5',.22);
  for(const x of [0,1280]) {
    lantern(x?1137:153,171,1.24);
    verge(x,490,335,spring,['#f880be','#fff2cd']);
  }
  dust(90,'#fffadb',40,462);
}

export function scene(p,id,boss) {
  [forest,paddies,shrine,village,dragon][id-14](p,boss);
}
