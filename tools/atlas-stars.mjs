import { bronze, gold, jade, pearl, tau } from './atlas-paint.mjs';
import { gem } from './atlas-deck.mjs';

const amethyst = ['#24164d','#9757d8','#fcadff','#8c43c6','#301956'];
const marble = ['#261940','#675085','#b483c5','#634f93','#221848'];

function starfield(p, colors, phase) {
  const { sky, dust, repeat, random, glow, oval, at, fade, path } = p;
  sky(...colors);
  at(640,221,1,()=>{
    repeat(81,()=>{
      const u=random(-745,713),v=random(-57,52),r=random(24,165);
      glow(u,v,r,p.pick([colors[1],colors[2],'#5f98f9','#d580ff']),.27);
    });
    repeat(1134,()=>{
      const u=random(-722,722),v=random(-131,131)*random(),r=random(.35,1.39);
      oval(u,v,r,r,p.pick(['#fffead94','#c1ffffce','#ef90ffcd']));
    });
  }, phase);
  dust(224,'#ffeccb',1,483);
  dust(148,'#9bffff',6,465);
  repeat(6,()=> {
    const x=random(-20,1163),y=random(65,323);
    fade(.38,()=> {
      let d = 'M'+x+' '+y;
      for(let i=0;i<5;i++) {
        const u=x+i*34, v=y+random(-40,40);
        d+='L'+u+' '+v;
        oval(u,v,2.6,2.6,'#fdf9ef');
      }
      path(d,null,'#fff8bf',1.1);
    });
  });
}

function book(p,x,y,s,angle) {
  const { at, path, line, across, glow } = p;
  at(x,y,s,()=> {
    for (const sign of [-1,1]) at(0,0,1,()=> {
      path('M0 24L132 -23L132 -81L0 -64Z',across(0,132,...bronze),'#40214a',4);
      path('M0 14Q33 -19 125 -29V-98Q25 -83 0 -55Z',across(0,125,'#bb7853','#fff1bc','#fffdee','#ffe6a7'),'#653350',3);
      for(const offset of [-46,-39,-32,-25,-14,-7]) {
        path(`M16 ${offset}Q53 ${offset-25} 109 ${offset-32}`,null,'#ab6c6899',2);
      }
      line(3,15,121,-26,'#fac844',3);
    },0,sign);
    path('M-7 18Q7 71 -27 74L-16 59L-37 63Q-12 45 -18 11','#f44666','#66294b',2);
    glow(0,-51,95,'#fff6b4',.8,.77);
  },angle);
}

function library(p,boss) {
  const { at, repeat, rect, random, path, vertical, across, oval, dust, glow, line, jewel, star } = p;
  starfield(p,boss?['#120c40','#4a1679','#cd6cb1']:['#0a164c','#21559a','#815ee9'],boss?.27:-.34);
  // Tall arched bookcases and brass ladders frame the illuminated manuscript.
  for(const x of [0,1280]) at(x,0,1,()=> {
    path('M0 485V0H642Q272 56 285 296V500',vertical(0,500,'#2b1443','#49255d','#170e37'),'#e4a25a',5);
    for(let j=0;j<6;j++) at(0,j*85-36,1,()=>{
      const end=296+(j<3?(3-j)**2*21:0);
      rect(0,-2,end,79,vertical(0,79,'#150d34','#42245a','#311e3b'));
      for(let u=-2;u<end-27;) {
        const w=random(10,24), h=random(41,75), cover=p.pick([jade,bronze,amethyst,pearl,marble]);
        rect(u,77-h,w,h,across(u,u+w,...cover),'#281436',1.3,4);
        for(const t of [0,6]) line(u+3,83-h+t,u+w-3,83-h+t,'#ffe387',1.4);
        line(u+3,68,u+w-3,68,'#ffe28e',2);
        u+=w;
      }
      rect(0,77,end+6,13,vertical(77,90,...bronze),'#311535',2,4);
    });
    path('M320 480V290Q307 39 641 21',null,'#58304a',42);
    path('M320 480V290Q307 39 641 21',null,across(298,348,...gold),29);
    path('M359 488V282Q355 90 639 49',null,'#ffcb83',3);
    gem(p,326,257,33,'#9150ef');
    for(const u of [60,130]) line(u,499,u+91,76,'#88422f',12);
    for(let i=0;i<12;i++) line(68+i*7.5,462-i*35,138+i*7.5,462-i*35,'#f2ba70',6);
  },0,x?-1:1);
  gem(p,640,24,30,'#7041ec');
  for (const r of [187,181,143]) oval(640,236,r,r,null,'#ffc26fba',2.2);
  repeat(24,i=>at(640,236,1,()=> {
    if(i%4===0) gem(p,0,-182,14,'#4aeafd');
    else line(0,-181,0,-167,'#ffeab3',3);
  },i*tau/24));
  if (boss) {
    for(const a of [-.6,.7,0]) oval(640,224,170,65,null,'#ffdb75',3,a);
    glow(640,218,112,'#ffb349',.94);
    jewel(640,220,53,'#ff6c2b');
    star(640,220,34);
    for(let i=0;i<5;i++) book(p,405+i*115,352+36*Math.sin(i),.43,random(-.34,.34));
  } else {
    book(p,643,329,1.52,-.09);
    for(let i=0;i<6;i++) star(527+i*41,random(98,182),random(12,29));
    for (const x of [391,893]) book(p,x,413,.58,x===391?.33:-.32);
  }
  dust(123,'#fff3aa',134,471);
}

function tent(p,x,y,s,color) {
  const { at, path, rect, oval, vertical, across, jewel, repeat, glow, clip } = p;
  at(x,y,s,()=> {
    rect(-171,-134,342,134,across(-171,171,'#822159','#f76954','#ffbb61','#ec4c66','#791854'),'#4c2351',5);
    repeat(9,i=>rect(-159+40*i,-131,16,129,vertical(-131,-2,'#ab4760','#ffdf9b','#fb9952'),'#762048',2));
    path('M-65 2Q-64 -80 0 -143Q72 -75 67 2',vertical(-141,0,'#5b155c','#471b5e','#c46cf8'),'#ffd381',8);
    path('M0 -281V-345Q-43 -313 -96 -344Q-60 -296 0 -304',vertical(-344,-301,'#ffb74a','#e82851'),'#712042',4);
    const top='M-224 -126Q-109 -161 0 -306Q90 -169 224 -126Q0 -102 -224 -126';
    path(top,vertical(-307,-108,'#fff8ce','#fff59d','#ffcc70'),'#7a1e52',5);
    clip(top,()=> {
      for(let i=-4;i<=4;i+=2) {
        const u=i*57;
        path(`M0 -305Q${u*.41} -176 ${u-29} -108H${u+27}Q${u*.57} -191 0 -305`,vertical(-294,-117,...color));
      }
    });
    path('M-224 -126Q0 -102 224 -126',null,'#fcb542',9);
    repeat(13,i=>{
      const u=-207+i*34.5,v=-111-u*u*.00024;
      oval(u,v,18,21,vertical(v-20,v+21,...(i%2?gold:color)),'#71205a',2);
      jewel(u,v+12,6);
      glow(u,v+12,25,'#ffe98a',.82);
    });
    jewel(0,-302,15);
    gem(p,0,-151,39,'#f75ac5');
  });
}

function circus(p,boss) {
  const { sky, dust, moon, clouds, repeat, glow, oval, at, line, rect, vertical, path, jewel, star, random, pick } = p;
  sky(...(boss?['#26134d','#9f35ab','#fd6498']:['#5738bd','#ec8edb','#ffdb91']));
  moon(boss?642:360,181,boss?93:69,'#fffbd1',true);
  dust(140,'#fff79f',0,357);
  clouds(252,boss?'#c152b6':'#fa91ad','#ffdfbf');
  const red=['#81144b','#ff6c6a','#ef2454','#fc6190','#8b244c'];
  for(let i=0;i<8;i++) tent(p,75+171*i,443,.45,i%2?red:amethyst);
  const wheel = (x,y,s) => at(x,y,s,()=>{
    for (const u of [-91,91]) line(0,0,u,191,'#6c2a67',16);
    for (const r of [141,154]) oval(0,0,r,r,null,'#ffe275',6);
    repeat(12,i=>at(0,0,1,()=>{
      line(0,0,0,-154,'#fffba1',3);
      at(0,-148,1,()=>{
        rect(-16,0,32,29,vertical(0,29,...(i%2?red:jade)),'#622252',3,9);
        line(-12,-3,12,-3,'#ffba51',7);
        glow(0,0,34,'#ffef81',.6);
      },-i*tau/12);
    },i*tau/12));
    jewel(0,0,31);
    star(0,0,25);
  });
  if(boss) {
    wheel(640,241,1.13);
    tent(p,274,441,.9,amethyst);
    tent(p,1028,441,.97,red);
  } else {
    wheel(940,253,.92);
    tent(p,581,443,1.09,red);
    tent(p,244,443,.72,jade);
  }
  for (const side of [0,1280]) at(side,0,1,()=>{
    path('M0 -10H320C263 20 234 191 83 235Q146 350 162 531H0Z',p.across(0,260,...red),'#79204d',6);
    path('M63 241Q157 195 222 57M51 228Q137 98 166 -4M52 235Q128 314 143 454',null,'#8d1a57',9);
    path('M4 239L111 214L118 238L1 266',vertical(211,268,...gold),'#77234f',4);
    gem(p,86,235,28,'#e33f5a');
  },0,side?-1:1);
  clouds(497,'#fb80bd','#ffc2b3',12);
  path('M0 -64Q640 255 1280 -64',null,'#651e51',4);
  for(let i=0;i<27;i++) {
    const x=120+i*40, y=95-(x-640)**2*.00039;
    p.poly([x-19,y-3,x+19,y+2,x-3,y+38],pick(['#ee5180','#a654dd','#1fd0da','#fff568']),'#ba5467',1);
    jewel(x,y,5);
  }
  repeat(123,()=>at(random(0,1280),random(30,479),1,()=>rect(-3,-6,6,12,pick(['#fff184','#ff3791','#93fbff','#f2a4ff'])),random(-2,2)));
}

function crystal(p,x,y,s,angle,palette) {
  const { at, poly, line, vertical, across, glow, star } = p;
  at(x,y,s,()=> {
    poly([-38,0,-46,-157,0,-230,49,-152,34,0],across(-45,43,...palette),'#92effe',2.4);
    poly([0,-230,49,-152,8,-120,-46,-157],vertical(-227,-129,'#fffbea',palette[1]));
    poly([0,-230,8,-120,-46,-157],'#e7ffffa1');
    poly([-46,-157,8,-120,0,11,-38,0],vertical(-143,10,'#f1ffffae',palette[3],palette[4]));
    line(8,-120,0,6,'#f3ffffce',2);
    line(0,-230,8,-120,'#ffffffcf',2.5);
    glow(2,-179,84,palette[2],.67);
    star(-9,-199,11);
  },angle);
}

function wasteland(p,boss) {
  const { sky, dust, moon, ridge, line, repeat, random, oval, mist, vertical, water, fade, star, glow } = p;
  sky(...(boss?['#0a1957','#4651b7','#fb96e9']:['#05347a','#49d4fa','#ffefcd']));
  dust(142,'#e5fffd',0,300);
  for(const j of [0,1]) {
    const color = j===1?'#9b72ff':'#44fff6';
    for(let x=0;x<=1280;x+=2) {
      const y=112+43*Math.cos(.009*x+2*j)+32*Math.sin(.016*x+j);
      const h=random(80,189);
      line(x,y-h,x,y+46,vertical(y-h,y+46,color+'00',color+'31',color+'88',color+'00'),3);
    }
  }
  moon(boss?436:824,178,66,'#eeffff',true);
  ridge(427,276,'#426ed6','#bfebff',true);
  ridge(438,137,'#325aa7','#64d5fe',true);
  const ice = ['#254eb8','#33cbfd','#c3feff','#388fff','#46359d'];
  if(boss) {
    for (const i of [-3,3,-2,2,-1,1]) crystal(p,650+i*63,401,1.13-Math.abs(i)*.08,i*.21,i%2?ice:amethyst);
    glow(650,223,142,'#86ffff');
    gem(p,650,222,89,'#42d4fc');
    star(638,181,21);
  } else {
    for (const i of [-3,3,-2,2,-1,1,0]) crystal(p,538+i*44,392,1.22-Math.abs(i)*.19,i*.29,i%2?ice:amethyst);
  }
  fade(.68,()=>mist(396,'#bcf7ff',76));
  water(397,'#b1f2ff','#7277ef','#f3ffff');
  for(const x of [0,1280]) {
    repeat(10,()=>crystal(p,x+random(-126,123),486,random(.44,1.37),random(-.51,.51),ice));
    for(let i=-4;i<=4;i++) oval(x+i*55,491,random(53,86),random(19,57),vertical(432,491,'#ffffff','#cdedff','#8575de'));
  }
  repeat(230,()=> {
    const r=random(.6,3.3);
    oval(random(0,1280),random(37,484),r,r,'#fffaffd8');
  });
}

function eclipse(p,boss) {
  const { sky, clouds, dust, ridge, mist, fade, at, line, oval, glow, path, rect, vertical, across, poly, random, repeat, jewel, star } = p;
  sky(...(boss?['#180d35','#811e43','#ff7d32']:['#3e2875','#ee744b','#ffd263']));
  dust(170,'#ffe7a2',0,361);
  ridge(487,217,'#582152','#e66337');
  fade(.8,()=>mist(425,'#ffac65',104));
  const portal = (x,y,s,ring) => at(x,y,s,()=>{
    glow(0,0,253,'#ff7d13');
    if (ring) {
      for(const r of [137,162,194]) oval(0,0,r,r,null,'#ffba40',3);
      repeat(36,i=>at(0,0,1,()=>{
        poly([0,-195,-11,-165,0,-152,11,-165],vertical(-193,-151,...gold),'#813041',2);
        if(i%3===0) jewel(0,-194,7);
      },i*tau/36));
    }
    repeat(54,i=>at(0,0,1,()=>{
      const r=random(122,ring?163:244);
      poly([-8,-108,0,-r,9,-108],vertical(-r,-122,'#ffbd5100','#fff273'));
    },i*tau/54));
    glow(0,0,176,'#ffbc45');
    oval(0,0,116,116,'#ffcf46','#fff491',4);
    oval(ring?0:-27,ring?0:-15,108,108,vertical(-104,110,'#0e0a36','#23103b','#5e1a39'),'#ffed9d',4);
    star(72,91,33);
  });
  portal(boss?640:552,221,boss?.89:.99,boss);
  const pillar = (x,y,s) => at(x,y,s,()=>{
    path('M-54 0L-40 -275L0 -386L41 -275L54 0',across(-51,55,...marble),'#351634',4);
    path('M-40 -275L0 -386L41 -275L0 -210Z',across(-45,41,...gold),'#662435',3);
    for(const v of [-235,-56,-27]) rect(-60,v,120,21,vertical(v,v+21,...gold),'#521637',3,5);
    line(0,-201,0,-76,'#ecc34f',4);
    gem(p,0,-228,35,'#ff7839');
    gem(p,0,-136,17,'#ffd34e');
  });
  rect(0,467,1280,40,vertical(467,501,...marble));
  for(const x of [63,222,1059,1217]) pillar(x,478,random(.64,1.07));
  if (boss) {
    path('M356 479V260A284 251 0 0 1 924 260V482',null,'#43143a',72);
    path('M356 479V260A284 251 0 0 1 924 260V482',null,vertical(0,480,...gold),52);
    path('M356 479V260A284 251 0 0 1 924 260V482',null,vertical(0,480,...marble),33);
    for(let i=0;i<=14;i++) gem(p,640+284*Math.cos(i*Math.PI/14),260-251*Math.sin(i*Math.PI/14),14,'#ff8e42');
  } else {
    clouds(372,'#c94643','#ffbd6f');
    pillar(888,485,1.1);
    pillar(251,484,.91);
  }
  for(let i=0;i<6;i++) {
    const w=125+i*52,y=381+i*20;
    rect(640-w,y,w*2,22,vertical(y,y+22,'#ffe765','#b0553e','#542344'),'#622942',2);
  }
  glow(640,374,178,'#ffe253',.64,.47);
  dust(65,'#ffd674',239,471);
}

function heart(p,boss) {
  const { at, repeat, random, path, oval, across, vertical, line, foliage, glow, star, dust, water, verge, moon, fade, mist, jewel } = p;
  starfield(p,boss?['#170e48','#63218a','#f086ce']:['#07174c','#164981','#16bdc8'],boss?-.32:.31);
  if(!boss) moon(889,179,77,'#d2ffff',true);
  const leaves = boss?['#6c2494','#ee5fbb','#ffe48c']:['#126565','#12d9ad','#beff8c'];
  const tree = (x,y,s) => at(x,y,s,()=>{
    for (const r of [165,207,231]) oval(0,-204,r,r,null,'#fff6a580',2);
    for(const d of [-1,1]) at(0,0,1,()=>{
      repeat(12,()=>{
        const u = random(76,361),v=random(-358,-237);
        const branch = `M0 -76C-80 -225 ${u} -156 ${u} ${v}`;
        path(branch,null,'#302052',21);
        path(branch,null,vertical(-324,-79,...bronze),13);
        path(branch,null,'#ffd178',2);
      });
    },0,d);
    for(let i=0;i<73;i++) {
      const u=random(-322,322),v=random(-387,-278)+.00069*u*u;
      foliage(u,v,random(26,74),leaves);
      if (i%3===0) {
        const h=random(47,155),r=random(3,9);
        line(u,v,u,v+h,'#fcf990a1',1.5);
        jewel(u,v+h,r,'#ffeb89');
        glow(u,v+h,r*4,'#ffda4e');
      }
    }
    path('M-288 15C-174 -56 35 2 -93 -248Q-15 -226 1 -185Q23 -231 85 -252C13 -81 41 -47 304 6Z',across(-98,86,'#281842','#7c4054','#cf7951','#823457','#301e49'),'#2a1940',4);
    for (const d of [-1,1]) at(0,0,1,()=>{
      for(let i=0;i<9;i++) {
        const root=`M${random(-42,42)} -159Q${random(15,68)} -57 ${random(95,317)} 6`;
        path(root,null,'#5c2c54',10);
        path(root,null,vertical(-165,10,...gold),4);
      }
      path('M0 7Q131 -93 -31 -204',null,'#ffee95',4);
    },0,d);
    glow(0,-167,128,leaves[1]);
    gem(p,0,-167,boss?56:37,boss?'#ff8ffa':'#20f9b0');
    star(-9,-186,19);
  });
  if(boss) {
    tree(638,416,1);
    for(const angle of [-.2,.24]) oval(640,277,464,94,null,'#fff6ae93',2.6,angle);
  } else {
    tree(536,397,.79);
    for(const x of [264,810,1103]) crystal(p,x,415,.47,x===264?-.3:.23,jade);
  }
  fade(.69,()=>mist(417,'#ffe3b4',68));
  water(417,boss?'#f079ba':'#20bbb0','#373893','#ffffa9');
  for(const side of [0,1280]) verge(side,486,324,leaves,['#ffb1ea','#fffcca']);
  dust(127,'#fffcb4',78,491);
}

export function scene(p,id,boss) {
  [library,circus,wasteland,eclipse,heart][id-24](p,boss);
}
