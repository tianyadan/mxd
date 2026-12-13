import { bronze, gold, jade, pearl, tau } from './atlas-paint.mjs';
import { gem } from './atlas-deck.mjs';

const iron = ['#20183c','#60466b','#a69bbe','#594b79','#241947'];
const copper = ['#4b1b34','#b4502a','#ffb654','#c04c37','#57223c'];

function gear(p,x,y,r,metal=gold,angle=0) {
  const { at, line, rect, oval, repeat, vertical, jewel } = p;
  at(x,y,r/100,() => {
    const paint = vertical(-100,100,...metal);
    repeat(18,i=>at(0,0,1,() => {
      rect(-9,-102,18,21,vertical(-102,-82,...metal),'#36193c',3,3);
      if(i%3===0) {
        line(0,-81,0,-14,'#371a3a',21);
        line(0,-81,0,-14,paint,14);
      }
    },i*tau/18));
    for(const radius of [30,76]) {
      oval(0,0,radius,radius,null,'#371a41',24);
      oval(0,0,radius,radius,null,paint,18);
      oval(0,0,radius-7,radius-7,null,'#fff9bd9f',2);
    }
    repeat(12,i=>at(0,0,1,()=>jewel(0,-76,4),i*tau/12));
    jewel(0,0,23,metal[2]);
  },angle);
}

function link(p,x,y,h,s,angle) {
  const { at, repeat, rect, vertical } = p;
  at(x,y,s,()=>repeat(h,i=>{
    const w=i%2?6:13;
    rect(-w,i*28,2*w,44,null,'#391d3a',11,7);
    rect(-w,i*28,2*w,44,null,vertical(i*28,i*28+44,...bronze),6,7);
  }),angle);
}

function train(p,x,y,s) {
  const { at, line, rect, jewel, oval, path, repeat, vertical, across, glow, fade, random } = p;
  at(x,y,s,() => {
    const red = ['#6e234b','#ff4b29','#a20d38','#52224c'];
    for(let i=0;i<3;i++) at(20+i*169,0,1,() => {
      rect(0,-109,150,79,vertical(-109,-30,...red),'#381d3e',4,12);
      rect(-7,-121,164,21,vertical(-121,-100,...bronze),'#361c3a',3,9);
      repeat(5,j=>rect(9+j*28,-92,21,36,vertical(-92,-56,'#ff982b','#fffbbc'),'#552248',3,6));
      rect(-26,-36,188,12,vertical(-36,-24,...iron),'#441d38',2);
      for(const u of [29,120]) gear(p,u,-20,21,iron);
    });
    // The engine is in profile with a side-rod and a large brass boiler.
    rect(-273,-97,181,66,vertical(-97,-31,...jade),'#311e44',4,31);
    rect(-101,-156,97,126,vertical(-156,-30,...red),'#341c40',4,9);
    rect(-113,-168,122,21,vertical(-168,-147,...gold),'#341d40',4,9);
    for(const u of [-89,-50]) rect(u,-143,31,52,vertical(-143,-91,'#ff803c','#fffbc2'),'#301a48',3,7);
    rect(-178,-135,44,39,across(-178,-134,...gold),'#341e41',3,11);
    path('M-243 -93L-252 -168H-199L-210 -93Z',across(-252,-199,...bronze),'#391940',4);
    rect(-263,-179,72,24,vertical(-179,-155,...gold),'#6d3148',3,7);
    for(let i=0;i<4;i++) rect(-238+i*38,-97,10,71,vertical(-97,-26,...gold),'#361d44',2,3);
    rect(-291,-53,296,22,vertical(-53,-31,...bronze),'#481e3b',4,6);
    jewel(-269,-77,22,'#ff9e26');
    glow(-270,-74,62,'#ffe481');
    for(const x of [-242,-171,-99,-29]) gear(p,x,-30,32,gold);
    line(-254,-27,-42,-27,'#512241',13);
    line(-254,-29,-42,-29,'#f8cb87',6);
    repeat(16,i=>fade(.84-i*.042,()=>{
      const u=-234+23*i, v=-209-7*i+random(-19,19), r=24+i*3;
      oval(u,v,r*1.29,r,vertical(v-r,v+r,'#fff7dc','#fbd3b3','#e2a895'));
    }));
  });
}

function canyon(p,boss) {
  const { sky, moon, clouds, outcrop, ridge, repeat, at, line, rect, vertical, random, rays, dust, birds, fade, mist } = p;
  sky(...(boss?['#561f6d','#e94441','#ffbc49']:['#1a8cd0','#ffce88','#ffe798']));
  moon(boss?852:435,163,boss?93:52);
  clouds(130,boss?'#c15360':'#f8af76','#fff2ba');
  ridge(368,170,'#b44b58','#f8b87d');
  birds(351,178,'#95433f',.62);
  for(const x of [126,326,1082,1245]) {
    const top = random(166,288);
    outcrop(x,top,121,353,'#b24845','#ffac57','#552040');
    p.poly([x-98,top+28,x-55,top+4,x+44,top-8,x+88,top+11,x+75,top+107,x-72,top+90],vertical(top,top+117,'#ffdc73','#d36a40','#9e414200'));
    p.path('M'+(x-98)+' '+(top+28)+'l43 -24 99 -12 44 19',null,'#ffcc83',6);
  }
  fade(.67,()=>mist(373,'#ffae61',168));
  const tracks = (x,y,s) => at(x,y,s,() => {
    repeat(13,i=>at(-910+i*156,0,1,()=>{
      line(0,0,158,174,'#733435',16);
      line(0,174,158,0,'#783433',16);
      rect(-13,0,26,328,p.across(-13,13,...bronze),'#43122f',3);
      gear(p,0,42,24,iron);
    }));
    rect(-960,0,1940,25,vertical(0,25,...iron),'#461f3d',3);
    line(-960,2,980,2,'#ffcb6e',5);
    train(p,0,0,1);
  });
  if (boss) {
    fade(.54,()=>tracks(523,271,.68));
    outcrop(47,287,256,237,'#862d3b','#ff7c38','#351638');
    tracks(744,414,1.18);
  } else tracks(561,354,.94);
  for (const x of [26,1260]) {
    outcrop(x,382,224,168,'#973844','#ff7940','#3c1b41');
    gear(p,x,454,93,bronze);
  }
  rays(boss?936:501,'#fff791',.24);
  dust(73,'#ffdf8b',79,467);
}

function forge(p,boss) {
  const { sky, path, vertical, across, at, rect, oval, glow, repeat, random, mist, fade, dust, star } = p;
  sky('#190526','#551331','#ed4b18','#ffbd29');
  // Pipes and casting furnaces on the far side of the foundry.
  for(let j=0;j<10;j++) at(j*147,0,1,() => {
    rect(-33,-18,66,491,across(-33,33,...iron),'#211030',5);
    for (const v of [106,316]) rect(-41,v,82,31,vertical(v,v+31,...bronze),'#351638',4,6);
    rect(-60,210,120,314,across(-60,60,...copper),'#351324',4,56);
    rect(-24,256,48,242,across(-24,24,'#db341d','#ffba15','#fff36a','#ff7911','#c42f1a'),'#7c2636',4,19);
    glow(0,357,128,'#ff521a',.76,1.68);
  });
  fade(.57,()=>mist(259,'#8f1e23',274));
  for(const x of [51,283,995,1246]) {
    gear(p,x,random(118,272),random(89,155),bronze,.23);
    link(p,x+32,-36,16,.82,x%2?.22:-.14);
  }
  if (boss) {
    for(const r of [214,151,81]) gear(p,640,251,r,r===151?copper:gold,r*.024);
    glow(640,251,172,'#ff550d');
    oval(640,251,62,62,p.radial(625,229,73,'#fff997','#ff9916','#ce1622'),'#ffd84d',4);
    star(640,251,67);
    for (const side of [-1,1]) {
      at(640,250,1,()=>path('M76 17C170 -17 157 -152 259 -186C160 -93 294 -20 191 118L180 71L89 118Z',vertical(-185,120,'#fff98b','#ff9015','#d51c0e'),'#fcaa36',3),0,side);
    }
  } else {
    link(p,438,-39,10,.9,-.31);
    link(p,860,-22,10,.9,.27);
    at(654,233,1,()=> {
      path('M-162 -45L-115 126H120L162 -45Z',across(-154,143,...iron),'#371234',6);
      for(const y of [-26,93]) rect(-142,y,284,25,vertical(y,y+25,...bronze),'#4b1429',3,11);
      oval(0,-46,168,47,'#fff7a2','#723038',11);
      oval(0,-46,159,37,vertical(-83,-9,'#ff5312','#ffb310','#fff58a'),'#ffba57',5);
      glow(0,-47,230,'#ff8a1b',.68,.55);
      for(const x of [-118,83]) {
        rect(x,-16,32,285,across(x,x+32,'#e73301','#ff8e02','#fffd78','#ee6200'),null,1,8);
        glow(x+16,152,68,'#ff8815',.63,3);
      }
      gem(p,0,57,37,'#ff5f1e');
    },-.16);
  }
  rect(0,412,1280,94,vertical(412,506,'#ff8616','#fff54e','#c71815'));
  glow(640,421,739,'#ffb817',.72,.18);
  repeat(174,()=>oval(random(4,1275),random(414,488),random(3,54),random(.7,3),p.pick(['#fffca1','#ff5310','#e02c1a'])));
  for(const x of [27,1247]) gear(p,x,488,159,copper);
  dust(197,'#ffdf61',38,455);
}

function spire(p,x,y,s,color,clock=false) {
  const { at, line, jewel, path, oval, rect, vertical, across, repeat, glow } = p;
  at(x,y,s,()=> {
    rect(-47,-189,94,192,across(-47,47,...pearl),'#512b4c',3,14);
    for(const v of [-181,-91,-36]) rect(-58,v,116,19,vertical(v,v+19,...gold),'#64314b',3,7);
    for(const u of [-29,0,29]) {
      rect(u-8,-145,16,46,vertical(-145,-99,'#7ff9ff','#2972c7'),'#6c3353',3,7);
      rect(u-8,-65,16,29,vertical(-65,-36,'#fff0bf','#f59637'),'#6c3353',3,7);
    }
    path('M-71 -179Q-7 -239 0 -305Q16 -232 71 -179Q0 -149 -71 -179',across(-57,57,...color),'#492647',4);
    path('M-60 -185Q5 -166 60 -185M-36 -211Q0 -194 36 -211',null,'#ffce69',4);
    line(0,-297,0,-342,'#6c3349',6);
    path('M1 -349Q32 -359 66 -321Q26 -344 1 -315',vertical(-346,-315,'#ff9829','#c01141'),'#61394c',2);
    jewel(0,-299,10);
    if (clock) {
      gear(p,0,-112,82,bronze);
      oval(0,-112,53,53,vertical(-165,-59,'#ffcc7c','#fffbc0','#ffb355'),'#813541',3);
      repeat(12,i=>at(0,-112,1,()=>line(0,-48,0,-40,'#7b2734',3),i*tau/12));
      line(0,-112,23,-132,'#43304a',5);
      line(0,-112,-34,-124,'#43304a',6);
      jewel(0,-112,8);
      glow(0,-110,62,'#ffca5e',.34);
    }
  });
}

function island(p,x,y,s,ruin=false) {
  const { at, path, oval, rect, vertical, glow, jewel, poly } = p;
  at(x,y,s,()=> {
    path('M-186 0L-129 91L-103 69L-71 142L-51 113L0 192L81 78L101 114L177 0Z',vertical(0,192,...iron),'#482443',4);
    for(const u of [-101,-51,0,51,101]) poly([u,2,u*.56,100-Math.abs(u)*.42,u+51,5],vertical(0,115,'#ffcb72','#a45761','#543563'));
    for(const u of [-117,117]) spire(p,u,-10,.64,ruin?iron:jade);
    if(ruin) {
      spire(p,-39,-13,1.08,iron);
      spire(p,49,-1,.8,bronze);
    } else spire(p,0,-10,1.09,copper,true);
    rect(-203,-18,406,39,vertical(-18,21,...bronze),'#543258',4,15);
    oval(0,-12,221,15,null,'#fff9ac',4);
    for (let i=-6;i<=6;i++) jewel(i*31,1,7);
    gear(p,0,22,49,gold);
    gem(p,0,22,27,ruin?'#f18afc':'#42e8fc');
    glow(0,110,127,ruin?'#e457ff':'#51f8ff',.93);
  });
}

function skyCity(p,boss,ruin) {
  const { sky, moon, ridge, repeat, random, clouds, dust, rays, at, path, fade, mist, rock, oval, glow, vertical } = p;
  if (ruin) {
    sky(...(boss?['#140c43','#7550b8','#f46991']:['#5536a8','#e789ce','#ffd5a5']));
    moon(boss?490:826,188,96,'#fff0a3',true);
    dust(165,'#ffd0ef',0,298);
    ridge(480,217,'#75409d','#f9bde0');
  } else {
    sky(...(boss?['#954098','#ff8c52','#ffec81']:['#0a76d8','#42d0ff','#fffdd7']));
    moon(boss?897:414,184,71);
  }
  clouds(153,ruin?'#a579cf':boss?'#f5987d':'#8ecafa','#fff4d8');
  fade(.67,()=> {
    island(p,258,258,.43,ruin);
    island(p,1078,216,.44,ruin);
    clouds(349,ruin?'#a575e9':'#8db5ff','#fff9e8');
  });
  if (ruin) {
    repeat(27,()=> {
      const x = random(0,1280), y = random(67,452);
      at(x,y,random(.17,.92),()=>{
        rock(0,0,36,52,'#a95cbe','#ffbd9b','#542969');
        glow(0,-22,48,'#f6afff',.52);
      },random(-2,2));
    });
    if(boss) {
      for(const side of [-1,1]) at(640,0,1,()=>{
        path('M78 363L245 101L227 212L316 151L289 252L372 207Q345 312 78 363',vertical(110,365,...pearl),'#813569',5);
      },0,side);
      gear(p,640,243,170,gold,.19);
      oval(640,245,103,103,p.radial(640,234,108,'#3a135d','#8238dd','#fffdb6'),'#eb98fb',4);
      glow(640,244,157,'#f368fb',.57);
      gem(p,640,245,53,'#ff89eb');
    } else {
      island(p,545,324,.73,true);
      at(831,338,.55,()=>island(p,0,0,1,true),.42);
    }
  } else if(boss) {
    gear(p,664,247,205,gold,-.35);
    island(p,665,373,.9);
    for (const x of [338,961]) {
      gear(p,x,339,81,bronze);
      link(p,x,-61,14,.85,0);
    }
  } else island(p,634,336,.83);
  fade(.57,()=>mist(447,'#ffe4ee',79));
  clouds(458,ruin?'#a475d7':'#7aa8ed','#fffae8');
  rays(boss?331:789,'#fff8cc',.22);
  if (ruin) {
    // Fractured stairs still hover between the floating citadel and the bridge.
    for (const side of [0,1280]) at(side,0,1,()=>{
      for(let i=0;i<8;i++) {
        if (i===4) continue;
        const u = 196+i*39, v = 475-i*19;
        at(u,v,1,()=>{
          p.poly([-54,0,-34,-9,64,-9,51,1],vertical(-9,1,'#fff9e8','#ffd6ac'),'#803571',1.6);
          p.rect(-54,0,105,16,vertical(0,16,...pearl),'#6e3461',2,3);
          gem(p,0,7,6,'#96fff6');
        },i===3?.21:i===5?-.18:0);
      }
      for(const [x,y] of [[17,188],[119,362]]) {
        p.rect(x-31,y,62,312,p.across(x-31,x+31,...pearl),'#4b2c66',3);
        for(const v of [y,y+17,457,478]) p.rect(x-43,v,86,19,vertical(v,v+19,...gold),'#693251',2,5);
        gem(p,x,y+37,27,'#f18afb');
      }
    },0,side?-1:1);
  } else {
    for(const x of [2,1271]) {
      gear(p,x,468,157,bronze,.19);
      gear(p,x===2?173:1104,474,76,gold,.21);
    }
  }
  dust(41,'#ffefb9',157,469);
}

function dam(p,boss) {
  const { sky, clouds, ridge, at, line, rect, across, vertical, repeat, path, oval, random, glow, mist, fade, water, dust } = p;
  sky(...(boss?['#070a32','#492aa7','#53e9ff']:['#102967','#2489c0','#adfff4']));
  clouds(103,boss?'#372265':'#264487','#8fc7ff');
  ridge(358,227,'#332f75','#77bddf');
  const bolt = (x,y,u,v) => {
    let d = 'M'+x+' '+y;
    for(let j=1;j<=24;j++) d+='L'+(x+(u-x)*j/24+random(-21,21))+' '+(y+(v-y)*j/24+random(-14,14));
    for(const [ink,w] of [['#7db3ff31',22],['#78ffff80',9],['#efffff',3]]) path(d,null,ink,w);
  };
  for(const x of [365,923]) bolt(x+random(-140,140),-25,x,177);
  if (boss) {
    bolt(366,171,638,119); bolt(638,121,921,171);
    glow(640,117,112,'#83faff');
    gem(p,640,117,49,'#9bfdff');
  }
  for (let i=0;i<8;i++) at(10+i*179,0,1,() => {
    rect(-97,241,194,221,across(-90,90,...iron),'#26183e',3);
    rect(-66,263,132,148,'#1855b8','#171331',7,36);
    path('M-57 332Q0 301 58 332L82 462H-77Z',vertical(315,458,'#efffff','#1cdbf7','#ccfcff'));
    repeat(14,()=>{
      const x = random(-55,55);
      line(x,random(321,354),x*1.19,438,'#e2ffff84',random(1,6));
    });
    rect(-87,224,174,34,vertical(224,258,...bronze),'#18173c',3,5);
    for(const x of [-65,65]) gem(p,x,242,12,'#2fffff');
  });
  for(const x of [362,919]) at(x,0,1,()=>{
    rect(-41,148,82,282,across(-41,41,...iron),'#1b193b',4,17);
    rect(-13,179,26,181,across(-13,13,'#205bb8','#e3ffff','#1ffbff'),'#1d2341',4,9);
    for(let i=0;i<5;i++) rect(-58,153+i*26,116,13,vertical(153+i*26,166+i*26,...gold),'#2b2352',3,6);
    glow(0,145,89,'#52fbff');
    oval(0,133,32,32,p.radial(-11,124,41,'#ffffff','#22edff','#6834ff'),'#ddffff',3);
    gear(p,0,366,77,bronze);
  });
  if(boss) gear(p,640,351,111,iron);
  fade(.74,()=>mist(423,'#baffff',61));
  water(427,'#c7ffff','#4250af','#fffde1');
  for(const x of [59,1210]) gear(p,x,465,115,iron,.22);
  dust(63,'#87fdff',201,466);
  repeat(165,()=>{
    const x=random(0,1280),y=random(0,462);
    line(x,y,x-12,y+24,'#c5f9ff80',1);
  });
}

export function scene(p,id,boss) {
  if (id===19) canyon(p,boss);
  else if (id===20) forge(p,boss);
  else if (id===22) dam(p,boss);
  else skyCity(p,boss,id===23);
}
