import { bronze, gold, jade, pearl } from './atlas-paint.mjs';
import { gem } from './atlas-deck.mjs';

function cave(p, boss) {
  const { sky, repeat, path, at, oval, poly, line, glow, star, vertical, across, random, fade, dust, water, rock, verge, rays, mist } = p;
  const glint = boss ? '#ffc7ff' : '#b5ffff';
  const light = boss ? '#d358ff' : '#37f9e3';
  const edge = boss ? '#693cb4' : '#176d98';
  sky('#0c154e',edge,light,'#cefffa');
  glow(boss?767:424,258,315,glint,.7);
  // Multiple cool arches recede into the chamber.
  for (let j = 0; j < 3; j++) {
    const x = boss ? 780-j*31 : 444+j*26, r = 170+j*146;
    const wall = vertical(0,380,'#131044','#27225c',edge);
    fade(.46+j*.18, () => {
      path(`M-10 409V-20H1290V409H${x+r} C${x+r} ${172-j*67} ${x+r*.71} ${156-j*50} ${x} ${150-j*62} Q${x-r} ${127-j*64} ${x-r} 409Z`,wall);
      repeat(43, () => {
        const u = random(-1,1), a = x+u*r;
        const y = 120-j*61+Math.pow(u,6)*82, h = random(24,139);
        poly([a-30,y-81,a+24,y-63,a,y+h],vertical(y-45,y+h,'#202059',edge));
        if (random()<.46) {
          line(a,y+h,a,y+h+42,light+'7f',1);
          glow(a,y+h+42,17,light,.84);
          oval(a,y+h+42,2.6,4.4,glint);
        }
      });
    });
  }
  rays(boss ? 858 : 497, glint, .23);
  // The glowworms descend on silk in loose curtains along the stone lip.
  repeat(58, () => {
    const x = random(2,1278), y = random(20,160)+Math.abs(x-620)*.15;
    line(x,0,x,y,vertical(18,y,light+'00',light),random(.4,1.8));
    const r = random(1,4);
    oval(x,y,r,r*1.65,glint);
    glow(x,y,r*8,light);
  });
  const mushroom = (x,y,s,cap) => at(x,y,s,() => {
    path('M-53 0Q4 -35 -35 -113L13 -113Q8 -43 47 0Z',across(-30,36,edge,glint,light,'#30246e'),'#281b60',3);
    path('M-28 -103Q-5 -34 -22 -22M-16 -97Q8 -37 10 -23',null,'#ffffff61',3);
    glow(0,-124,199,cap,.67);
    oval(0,-108,101,29,vertical(-137,-79,edge,glint,light),'#251964',3);
    for(let u=-90;u<=90;u+=11) line(u,-108,u*.2,-127,edge+'93',2);
    path('M-104 -109C-99 -184 -13 -234 47 -197Q95 -173 104 -109Q61 -142 -104 -109Z',vertical(-210,-113,glint,cap,edge),'#453273',3);
    path('M-104 -109Q64 -143 104 -109',null,glint,6);
    repeat(18, () => {
      const u = random(-76,75), v = random(-179,-139)+Math.abs(u)*.16;
      oval(u,v,random(2,11),random(2,5),glint+'ce');
    });
    star(-49,-182,11);
  },random(-.25,.25));
  if (boss) {
    // A split geode with a floating egg at the centre of the sanctuary.
    for (const side of [-1,1]) {
      at(677,379,1,() => {
        path('M11 0Q165 -80 91 -242L164 -182L148 -137L189 -108L157 -5Z',vertical(-242,0,'#ffcdfd','#9950c2','#181660'),edge,4);
        path('M11 0L111 -99L91 -242L145 -104Z',glint+'91');
      },0,side);
    }
    glow(676,256,156,'#ffbaea');
    oval(676,249,59,78,vertical(175,330,'#fff89d','#ff7bd5','#7a41bd'),glint,3);
    gem(p,676,249,39,'#96ffea');
    for (const side of [-1,1]) mushroom(676+side*217,396,.52,light);
  } else {
    mushroom(734,397,1.32,'#00eada');
    mushroom(584,400,.83,'#ac66ff');
    mushroom(857,397,.56,'#ff77de');
  }
  fade(.62,()=>mist(396,glint,57));
  water(397,light,'#243286',glint);
  for (const side of [0,1280]) {
    repeat(8, () => rock(side+random(-180,180),502,91,random(56,162),edge,light,'#15124c'));
    mushroom(side?1184:92,477,1.14,boss?'#ff8589':'#9474ff');
    mushroom(side?1067:175,490,.55,'#4bfdff');
    verge(side,485,260,['#181353',edge,light],[light,glint]);
  }
  dust(130,glint,134,482);
}

function coral(p, x, y, s, color, tip) {
  const { at, random, line, oval, glow, vertical } = p;
  at(x,y,s,() => {
    const branch = (u,v,h,angle,n) => {
      const a=u+h*Math.sin(angle), b=v-h*Math.cos(angle), w=n*2.8+3;
      line(u,v,a,b,'#3a1e5c',w+2);
      line(u,v,a,b,vertical(v,b,color,tip),w);
      line(u-w*.21,v,a-w*.21,b,'#ffffff73',w*.2);
      if (n>0) {
        branch(a,b,h*.78,angle*.84+random(.21,.95),n-1);
        branch(a,b,h*.75,angle*.82-random(.17,.88),n-1);
      } else {
        oval(a,b,4,5,tip);
        glow(a,b,12,tip,.7);
      }
    };
    for(const a of [-.8,.2,.7]) branch(0,0,random(37,56),a,3);
  });
}

function jelly(p,x,y,s,color) {
  const { at, path, repeat, radial, glow, oval, random } = p;
  at(x,y,s,() => {
    glow(0,0,136,color,.67);
    repeat(8,i=>{
      const u = i*14-50, h = random(70,135);
      path(`M${u} -12q-37 47 -4 69T${u} ${h}`,null,color+'b5',random(2,6));
      oval(u,h,4,6,'#ffffce');
    });
    path('M-81 17C-85 -108 79 -116 81 17Q68 0 54 22Q40 6 24 25Q6 8 -14 24Q-31 4 -46 19Q-67 1 -81 17',radial(-30,-45,111,'#ffffff',color,'#7841ce9f'), '#e8ffff',3);
    path('M-67 -23Q-48 -61 -18 -57',null,'#ffffffd7',6);
    repeat(6,i=>oval(-55+i*22,-7,6,9,'#ffffffc2'));
  },-.12);
}

function reef(p,boss) {
  const { sky, at, clouds, dust, water, rays, moon, random, repeat, ridge, path, vertical, glow, star, rock, oval, fade, mist, outcrop } = p;
  if (boss) {
    sky('#161d5e','#3852b6','#ff99c1','#ffe792');
    dust(146,'#fff6e0',0,246);
    moon(439,195,69,'#ffead2',true);
    clouds(273,'#bc77b9','#ffd5db');
  } else {
    sky('#0a64b9','#14d7fb','#fff0d3');
    clouds(181,'#91d5fe');
    rays(456);
  }
  ridge(365,120,boss?'#725cb3':'#3185bb','#b3e9f8');
  water(348,boss?'#d291ee':'#9bffff','#1963b2','#fffabc');
  for (const side of [0,1280]) {
    outcrop(side,282,295,145,'#6975bb','#919cdf','#233566');
    coral(p,side?1096:201,380,1.08,'#ce2b7d','#ffc4aa');
  }
  if (boss) {
    outcrop(735,386,213,89,'#97529f','#ee91cf','#262667');
    at(739,365,1,() => {
      for(let j=-5;j<=5;j++) {
        oval(100*Math.sin(j*.245),-101*Math.cos(j*.245),43,122,vertical(-213,0,'#ffeeac','#ffacc0','#a13a88'),'#ffdccb',3,j*.245);
      }
      glow(0,-98,166,'#ffc9fd');
      oval(0,-83,74,74,p.radial(-22,-111,105,'#ffffff','#bcfffa','#a987ef','#5648a5'),'#ffeecf',4);
      star(-30,-116,26);
      path('M-209 -38Q-59 -12 0 -25Q73 -13 209 -38Q152 60 0 47Q-152 61 -209 -38',vertical(-26,56,'#ffe6a7','#fb84b8','#753789'),'#ffe195',4);
      gem(p,0,7,31,'#43efd7');
    });
  } else {
    jelly(p,605,171,1.12,'#ff83bb');
    jelly(p,790,229,.73,'#a9f6ff');
    jelly(p,451,263,.45,'#ffb390');
    jelly(p,908,157,.42,'#df9dff');
  }
  fade(.33,()=>mist(423,'#e2c6ff',74));
  repeat(24,i => {
    const x = i%2?random(0,359):random(916,1280);
    rock(x,493,random(38,78),random(42,97),'#6a6093','#ec9aa7','#3d305e');
  });
  for (let x of [38,148,280,990,1151,1255]) {
    coral(p,x,493,random(.59,1.5),x%2?'#8d38ac':'#f34d88',x%2?'#86fffc':'#ffd791');
  }
  dust(102,'#ffffb6',284,480);
}

function ship(p,x,y,s,broken) {
  const { at, path, oval, rect, line, repeat, vertical, across, jewel, glow } = p;
  at(x,y,s,() => {
    const wood = '#522032';
    const cloth = broken ? ['#160e32','#334060','#585d78','#39254a','#140d28'] : ['#b0776d','#ffe2a1','#fffac4','#ffe2a1','#b05e52'];
    path('M-300 -85Q-193 -29 -26 -51L83 -95L222 -94L209 -27L138 4L-206 15Z',vertical(-91,5,'#f7ad5a','#89402d','#461734'),wood,5);
    path('M-300 -85Q-193 -29 -26 -51L83 -95L222 -94M-244 -39Q-88 15 208 -39',null,'#ffc150',6);
    rect(74,-144,136,52,across(74,210,...bronze),wood,5);
    rect(54,-159,171,16,vertical(-159,-143,...gold),wood,4,4);
    repeat(6,i => {
      rect(84+i*20,-138,12,33,vertical(-138,-105,'#ff8f2e','#fffbaa'),wood,2,5);
      glow(90+i*20,-117,18,'#ffdb4c',.5);
    });
    repeat(8,i => {
      const u=-191+i*48;
      oval(u,-29-Math.max(0,i-4)*8,10,10,wood,'#e7aa49',4);
    });
    for(const [u,v,scale] of [[-127,-43,.74],[142,-152,.53],[-6,-49,1]]) at(u,v,scale,() => {
      line(0,0,0,-281,wood,14);
      line(-2,0,-2,-281,'#db914b',5);
      path('M-122 -10Q-23 -108 0 -245Q13 -176 93 -22M-58 -1L0 -116L76 -25',null,'#602839',2);
      if (!broken || u!==-127) for (const [top,z] of [[-228,.72],[-140,1]]) at(0,top,z,() => {
        rect(-100,-6,200,11,vertical(-6,5,...bronze),wood,3,5);
        const hem = broken ? 'L62 98L57 65L46 94L-11 105L-15 82L-23 99L-61 114L-66 75L-82 111L-104 114' : 'Q-10 83 -104 114';
        path('M-81 3L80 3Q23 46 80 100'+hem+'Q-133 56 -81 3',across(-115,84,...cloth),wood,3);
        path('M-84 12H67M-107 93Q-26 72 57 85',null,broken?'#bc692c':'#b63141',6);
        if (u===-6) {
          oval(-21,49,23,23,'#a13042','#f8bd51',3);
          line(-34,36,-8,62,'#fff4a7',5);
          line(-8,36,-34,62,'#fff4a7',5);
          jewel(-21,49,8);
        }
      });
      path('M-3 -279C-39 -304 -52 -256 -104 -284Q-72 -224 -3 -242Z',vertical(-292,-244,'#f2533e','#9e2042'),wood,2);
      jewel(0,-282,8);
    });
  },broken ? -.25 : .035);
}

function beacon(p,x,y,s,boss) {
  const { at, across, vertical, path, line, repeat, rect, glow, poly, jewel, clip } = p;
  at(x,y,s,() => {
    const taper = 'M-75 0Q-48 -48 -41 -199H41Q40 -90 75 0Z';
    path(taper,across(-62,72,...pearl),'#67455a',4);
    clip(taper,() => {
      for(const v of [-43,-122,-198]) poly([-93,v,96,v-78,99,v-34,-94,v+43],across(-60,60,'#883453','#f96445','#c53846','#6d2b4d'));
    });
    for(const v of [-152,-103,-49]) {
      rect(-10,v,20,33,boss?'#ffe77c':'#393268','#c78959',4,9);
      line(-8,v+13,8,v+13,'#6b4053',2);
      line(0,v+3,0,v+31,'#6b4053',2);
      if (boss) glow(0,v+14,36,'#ffe17d',.63);
    }
    rect(-64,-217,128,23,vertical(-217,-194,...bronze),'#633948',4,5);
    rect(-45,-292,90,75,vertical(-292,-217,'#ff8d2f','#fffbd3','#ffc14c'),'#744354',4,8);
    for(let u=-42;u<=42;u+=21) line(u,-290,u,-216,'#62334c',4);
    path('M-61 -289Q-17 -320 0 -348Q21 -314 61 -289Q0 -279 -61 -289',across(-59,60,...jade),'#4d3152',4);
    jewel(0,-348,8);
    rect(-71,-236,142,21,null,'#60304a',4);
    repeat(11,i=>line(-70+i*14,-236,-70+i*14,-217,'#693c50',3));
    glow(0,-263,104,'#ffec72',.88);
    glow(0,-263,40,'#ffffff');
    for(const side of [-1,1]) poly([0,-272,side*1010,-389,side*1010,-121,0,-257],across(0,side*1010,boss?'#ffff9bb2':'#ffffcb82','#fff5ab00'));
  });
}

function harbor(p,id,boss) {
  const { sky, rays, dust, clouds, ridge, water, moon, birds, outcrop, verge, at, path, line, rect, oval, lantern, across, repeat, fade, mist } = p;
  const port = id===11, dark = boss && !port;
  if (dark) {
    sky('#11154f','#4b4bb4','#ff8379','#ffc980');
    dust(168,'#fffed4',0,243);
    moon(860,145,67,'#fffbc4',true);
    clouds(234,'#554a9b','#ffd3df');
  } else if (port!==boss) {
    sky('#8f4ca3','#ff7e63','#ffed90');
    moon(348,213,65);
    clouds(169,'#ec8291','#ffeaa9');
  } else {
    sky('#1973d7','#53d8ff','#fffbd3');
    clouds(173,'#8bcdfd');
    rays(613);
  }
  ridge(353,108,dark?'#463a89':'#5382ba','#b1d8ea');
  birds(boss?677:311,189,dark?'#eedcc8':'#60335f',.77);
  if (port) {
    fade(.72,()=>beacon(p,boss?344:1080,333,.46,true));
    outcrop(boss?344:1080,323,165,85,'#766884','#f2b589','#392952');
    ship(p,boss?817:672,375,boss?1.13:.94,boss);
    water(373,dark?'#c492bf':'#ffcb8e','#155e9c','#fffacc');
  } else {
    const x = boss?467:758;
    outcrop(x,301,225,166,'#666190','#ffc68c','#393868');
    verge(x,304,172,['#29567c','#448d64','#e4d755'],['#ff9657','#ffcedc']);
    beacon(p,x,308,boss?.82:.74,boss);
    ship(p,boss?911:325,397,.41,false);
    water(383,dark?'#798fab':'#6dfdf3','#245987','#fffce8');
    fade(.53,()=>mist(385,'#ddffff',45));
    if (boss) fade(.29,()=>mist(299,'#afc8fa',78));
    for(const x of [0,1280]) {
      outcrop(x,395,272,137,'#756281','#f9b284','#39234c');
      verge(x,446,168,['#243663','#2b8588','#e1d561'],['#ffd972','#f98894']);
      verge(x,493,284,['#293764','#1e8369','#90da4e'],['#fffef4','#ff9591']);
    }
  }
  if(port || boss) {
    for(const side of [0,1280]) at(side,0,1,() => {
      for(const [x,y] of [[57,168],[252,389]]) {
        rect(x-18,y,36,500,across(x-18,x+18,...bronze),'#4b2331',4,8);
        oval(x,y,19,6,'#ffce91','#782e32',3);
        repeat(5,i=>line(x-22,y+15+i*5,x+22,y+13+i*5,i%2?'#683427':'#ffcc79',4));
      }
      path('M57 191Q125 465 252 410M57 246Q154 503 252 427',null,'#64313e',11);
      path('M57 191Q125 465 252 410M57 246Q154 503 252 427',null,'#efba7a',5);
      path('M20 -50Q99 132 344 -10',null,'#462033',4);
      lantern(148,153,1.04);
      lantern(208,104,.52);
    },0,side?-1:1);
  }
}

function abyss(p,boss) {
  const { at, sky, line, path, repeat, vertical, rect, oval, rays, random, across, glow, dust, fade, jewel, mist, outcrop } = p;
  sky('#1db5cd','#267acc','#23216d','#140e52');
  const palace = (x,y,s) => at(x,y,s,() => {
    const tower = (u,v,h) => at(u,v,h,() => {
      rect(-39,-169,78,175,across(-39,39,...pearl),'#31295b',3,9);
      for (const a of [-28,0,28]) {
        path(`M${a-8} -26v-88q8-35 16 0v88Z`,vertical(-125,-22,'#fefff4','#3df4fa','#2d409b'),'#976043',3);
      }
      path('M-55 -165C-112 -228 -18 -245 0 -326C17 -240 115 -230 55 -165Z',across(-60,60,...jade),'#54315c',3);
      for(const w of [-1,1]) path(`M${w*25} -165Q${w*42} -231 0 -299`,null,'#ffe693',3);
      jewel(0,-320,9);
      for (const v of [-176,-159,-24]) rect(-60,v,120,12,vertical(v,v+12,...gold),'#633452',2,4);
    });
    for (let i=-2;i<=2;i++) tower(i*102,-12,1.06-.17*Math.abs(i));
    path('M-275 8H275V-151Q139 -95 0 -206Q-144 -88 -275 -151Z',vertical(-176,8,...pearl),'#62497d',3);
    for(let i=-2;i<=2;i++) at(i*102,0,i===0?1.33:1,() => {
      path('M-33 0V-49Q-34 -89 0 -114Q34 -87 33 -49V0',vertical(-100,0,'#ffe9a2','#67e4f1','#204484'),'#986431',7);
      path('M-33 0V-49Q-34 -89 0 -114Q34 -87 33 -49V0',null,'#fff6bc',2);
      glow(0,-64,52,'#7ffaff',.7);
    });
    for(let i=-2;i<=2;i++) {
      if (i===0) continue;
      const x=i*102;
      jewel(x,-133,10,'#7bfcff');
      line(x,-92,x,-3,'#f8cb6c',3);
      line(x-31,-51,x+31,-51,'#f8cb6c',3);
      line(x-20,-81,x+19,-28,'#ffedaa',2);
      line(x+20,-81,x-19,-28,'#ffedaa',2);
    }
    for (const a of [-255,-153,-51,51,153,255]) {
      rect(a-9,-117,18,129,across(a-9,a+9,...pearl),'#553959',2,7);
      for (const v of [-117,-14]) rect(a-16,v,32,14,vertical(v,v+14,...gold),'#804251',1.5,4);
    }
    rect(-287,-4,574,23,vertical(-4,19,...pearl),'#453071',3,6);
    gem(p,0,-190,35,'#73faf9');
  });
  for(const x of [76,1201]) fade(.43,()=>palace(x,394,.72));
  palace(boss?650:746,383,boss?.95:.72);
  outcrop(boss?650:746,384,399,189,'#3368a8','#6fe4d7','#1d1b64');
  rays(boss?825:512,'#95ffff',.36);
  fade(.48,()=>mist(432,'#5aa6f7',111));
  for(const x of boss?[36,205,1075,1244]:[67,1184]) {
    rect(x-42,-12,84,518,across(x-42,x+42,'#26276c','#61afa6','#8ee8d8','#4272ab','#252065'),'#242455',4);
    for(const v of [70,335,374,441]) rect(x-54,v,108,22,vertical(v,v+22,...gold),'#39265b',3,6);
    gem(p,x,101,34,'#72edeb');
  }
  repeat(11,()=>at((boss?804:337)+random(-90,126),232+random(-57,75),random(.37,1.17),() => {
    path('M-29 0Q-14 -17 14 -2L28 -13L26 11L12 3Q-11 16 -29 0',vertical(-10,10,'#fffac8','#ff9b57','#d94891'),'#592a66',1);
    oval(-17,-1,2.4,2.4,'#351c56');
    line(-8,-6,-8,7,'#fffad8',5);
  },-.23));
  for (const x of [16,242,1042,1223]) coral(p,x,493,random(.72,1.43),'#843dbe','#fd95d7');
  if(!boss) jelly(p,473,143,.59,'#72fcff');
  repeat(82,() => {
    const x=random(0,1280),y=random(0,480),r=random(1,10);
    oval(x,y,r,r,null,'#bdfaff86',1.4);
    oval(x-r*.43,y-r*.46,r*.18,r*.15,'#ffffffd7');
  });
  dust(86,'#adfffe',4,451);
}

export function scene(p,id,boss) {
  if (id===9) cave(p,boss);
  else if (id===10) reef(p,boss);
  else if (id===13) abyss(p,boss);
  else harbor(p,id,boss);
}
