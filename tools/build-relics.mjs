// Resolve the highlights on the painted and vector masters and
// crop once at build time so HUD, inventory and combat share the same WebPs.
import { buildStarShots } from './make-star-shots.mjs';
import { buildTorch } from './torch-art.mjs';
import { buildTorchEmbers } from './torch-embers.mjs';
import { kilnFrame } from './kiln-art.mjs';
import { createCanvas, loadImage, Path2D } from '@napi-rs/canvas';
import { copyFile, mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import starplume from '../art-source/weapon/starplume.json' with { type: 'json' };
import bambooColors from '../art-source/weapon/bamboo.json' with { type: 'json' };
import lunacrest from '../art-source/weapon/lunacrest.json' with { type: 'json' };

const tau = Math.PI * 2;
const ink = '#49152b', bronze = '#8a390c', honey = '#ffcf2c';
const gold = ['#fffab1', '#ffc324', '#fff8ad', '#ffaf08', '#bd4c12', '#ffd557'];
const jade = ['#e1ffae', '#55ffe6', '#0cce87', '#047572', '#07374e'];

function illustration(id, stage, effect) {
  const gilded = id === 8 && stage === 6;
  const source = createCanvas(1280, 1280), c = source.getContext('2d');
  c.translate(640, 640);
  c.scale(2, 2);
  c.lineJoin = c.lineCap = 'round';
  function place(x, y, size, angle, paint) {
    c.save(); c.translate(x, y); c.rotate(angle); c.scale(size, size); paint(); c.restore();
  }
  function sides(paint) {
    paint();
    c.save(); c.scale(-1, 1); paint(); c.restore();
  }
  function radial(count, offset, paint) {
    for (let i = 0; i < count; i++) place(0, 0, 1, i * tau / count + offset, () => paint(i));
  }
  function gradient(g, colors) {
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  function linear(x1, y1, x2, y2, colors) {
    return gradient(c.createLinearGradient(x1,y1,x2,y2),colors);
  }
  function vertical(y1, y2, colors) { return linear(0,y1,0,y2,colors); }
  function round(x, y, r, colors) { return gradient(c.createRadialGradient(x,y,0,x,y,r),colors); }
  function shape(d, fill, edge = ink, width = 5) {
    const p = typeof d === 'string' ? new Path2D(d) : d;
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke(p); }
  }
  function paint(d, fill) { shape(d, fill, null); }
  function line(d, edge, width) { shape(d, null, edge, width); }
  function oval(x, y, rx, ry, fill, edge, width, angle = 0) {
    const d = new Path2D();
    d.ellipse(x,y,rx,ry,angle,0,tau);
    shape(d,fill,edge || null,width);
  }
  function circle(x,y,r,fill,edge,width) { oval(x,y,r,r,fill,edge,width); }
  function glint(x, y, r, tint = '#ffd536') {
    circle(x,y,r*1.75,round(x,y,r*1.75,['#fff',tint+'af',tint+'00']));
    place(x,y,r/20,0,() => {
      const star = 'M0 -24Q1 -2 18 0Q1 2 0 24Q-1 2 -18 0Q-1 -2 0 -24Z';
      shape(star, '#fff', tint, 3);
      paint(star, '#fff');
    });
  }
  function bead(x, y, r, colors = gold) {
    circle(x, y, r, round(x-r*.28,y-r*.44,r*1.55,colors),bronze,Math.max(1,r*.12));
    oval(x-r*.32,y-r*.45,r*.33,r*.16,'#ffffeb',null,0,-.48);
    circle(x+r*.31,y+r*.45,r*.12,'#ffffb7cc');
  }
  function gem(x, y, r, colors, angle = 0) {
    place(x,y,r/26,angle,() => {
      const cut = 'M0 -33L24 0L0 33L-24 0Z';
      shape(cut, vertical(-33,33,gold),bronze,3);
      shape('M0 -24L17 0L0 24L-17 0Z',vertical(-24,24,colors),ink,2);
      paint('M0 -24L-4 -6L-17 0Z M0 24L3 5L17 0Z',colors[0]);
      paint('M0 -24L3 5L17 0Z M0 24L-4 -6L-17 0Z',colors[3]);
      paint('M0 -24L-4 -6L3 5Z M-17 0L-4 -6L0 24Z','#ffffff58');
      circle(-5,-8,3,'#fff');
    });
  }
  function halo(x, y, r, colors) {
    place(x, y, r/180, 0, () => {
      const rim = vertical(-210,210,gold);
      circle(0,0,179,null,bronze,13);
      circle(0,0,179,null,rim,10);
      circle(0,0,180,null,'#fffbd7',2.5);
      circle(0,0,162,null,honey,3);
      radial(stage === 6 ? 16 : 12,0,i => {
        line('M-37 -160Q-8 -183 0 -205Q8 -183 37 -160',bronze,6);
        line('M-37 -160Q-8 -183 0 -205Q8 -183 37 -160',honey,4);
        if (i % 2) bead(0,-178,7);
        else gem(0,-182,stage === 6 ? 21 : 16,colors);
      });
    });
  }
  function wing(x,y,size,angle,colors) {
    place(x,y,size,angle,() => {
      for (let i=4; i>=0; i--) {
        place(0,0,1-i*.085,i*.34,() => {
          const feather = 'M-6 -2C-11 -65 70 -42 137 -135C147 -67 90 6 12 15Q-3 15 -6 -2Z';
          shape(feather,linear(75,-85,122,-32,colors),bronze,5);
          paint('M14 -13Q70 -39 115 -105Q72 -48 25 -48Q56 -43 14 -13Z','#f472a93d');
          paint('M6 -14Q102 -49 134 -124Q103 -27 6 -4Z','#fff9ebcc');
          line('M82 -77Q124 -105 134 -124','#ffd55c',3);
          paint('M115 -48Q83 -3 12 11Q69 -8 115 -48','#ffcb2b');
        });
      }
      shape('M-11 -12Q-9 -51 36 -56Q71 -60 84 -83Q88 -41 65 -34Q80 -33 87 -43Q85 -16 61 -11Q67 -5 81 -10Q48 23 6 18Z',
        vertical(-63,20,colors),bronze,4);
      paint('M3 -15Q19 -46 52 -45Q19 -38 3 -15M18 -12Q40 -25 54 -20Q41 -20 18 -12','#fff');
      line('M32 -13Q54 -15 63 -24 M21 2Q42 5 56 -4','#ee817994',3);
    });
  }
  function eye(x,y,r,colors,angle = 0) {
    place(x,y,r/20,angle,() => {
      oval(0,0,21,28,vertical(-18,27,colors),ink,5);
      oval(1,-6,15,19,'#301626');
      oval(-6,-13,7,8,'#fff');
      circle(8,0,3.4,'#fff');
      oval(1,19,7,3,'#fff8c6bb');
    });
  }
  function leaf(x, y, size, angle, colors) {
    const fill = gilded
      ? colors === jade ? ['#fffce3','#ffe451','#ff9c0b','#b53d13'] : gold
      : colors ?? ['#faff86','#b8f129','#58b31c','#0c7256'];
    place(x,y,size,angle,() => {
      shape('M0 0Q-65 -60 -10 -148Q-11 -124 13 -92Q37 -49 0 0Z',linear(-32,-138,25,-22,fill),gilded?bronze:'#214220',4);
      paint('M0 -2Q9 -65 -10 -139Q-1 -78 -6 -38Z',gilded?'#a34008aa':'#16562baa');
      line('M-6 -37Q-3 -71 -12 -126','#fffaa6',3);
      line('M-9 -62L-20 -77 M-8 -78L-19 -94 M1 -43L12 -65','#fffaad99',2);
      oval(-19,-86,4,13,'#ffffc9a9',null,0,.15);
    });
  }
  function panda(x,y,size,angle) {
    const fur = ['#645372','#392a47','#19172b'];
    place(x,y,size,angle,() => {
      sides(() => {
        circle(60,-50,33,vertical(-80,-21,fur),ink,6);
        circle(61,-49,20,vertical(-29,-73,['#ffbd82','#d85e53','#754050']));
        line('M55 -76Q72 -80 84 -61','#fff3ff88',4);
      });
      shape('M-78 4Q-75 -64 0 -66Q75 -64 78 4C99 85 -99 85 -78 4Z',
        round(-16,-28,104,['#fff','#fffdf2','#ffebc6','#e39f81']),ink,6);
      sides(() => {
        oval(38,0,24,30,vertical(-25,29,fur),ink,3,-.62);
        eye(36,-1,12,['#ffdb7c','#c68435','#673537','#e89943']);
        oval(56,27,14,7,'#ff8e81ac',null,0,-.25);
        line('M0 18Q8 32 18 20',ink,3.5);
      });
      oval(0,11,10,7,ink);
      oval(-3,9,3,1,'#fff');
      line('M0 12V20',ink,4);
      if (stage >= 3) {
        leaf(-3,-62,.38,-.6);
        leaf(-1,-61,.3,.9);
      }
      if (gilded) gem(0,-53,21,['#fff2cf','#ff7954','#ee1832','#921127']);
      else if (stage >= 5) gem(0,-53,16,jade);
      sides(() => {
        oval(46,55,19,22,vertical(36,77,fur),ink,4,.34);
        oval(40,45,4,7,'#ffffff52',null,0,.35);
      });
    });
  }
  function tassel(x, y, size) {
    place(x,y,size,0,() => {
      line('M0 0V68',ink,7);
      line('M0 0V68','#ff5022',4);
      for (let j=0; j<3; j++) bead(0,13+j*15,9,j===1?jade:gold);
      const silk = ['#b81227','#ff5420','#fff7a1','#ff3c1b','#ac1026'];
      shape('M0 42Q-20 46 -14 77Q-13 103 -45 114Q23 132 18 78Q15 43 0 42Z',linear(-20,80,21,98,silk),ink,4);
      line('M-5 51Q9 99 -20 110 M5 56Q23 108 -13 111','#8e1f19',2);
      bead(0,57,15);
    });
  }
  function bamboo() {
    if (stage >= 5) halo(23,-33,stage === 6 ? 180 : 144,jade);
    if (stage >= 4) {
      for (let j=0; j<4; j++) leaf(-88,61,.8+j*.08,-1.82+j*.34,j<2?jade:undefined);
      tassel(-86,73,1);
    }
    if (stage >= 5) {
      for (let j=0; j<4; j++) leaf(22,0,.86+j*.13,2.96-j*.35,j<2?jade:undefined);
      tassel(114,62,.91);
    }
    if (stage === 6) {
      for (const i of [-1,1]) place(129*i,81,1,i*.82,() => {
        const scroll = 'M0 0C-89 -54 7 -124 16 -65C22 -39 -7 -44 -3 -58';
        line(scroll,bronze,14); line(scroll,vertical(-103,2,gold),10);
      });
    }
    // Bamboo nodes and lacquered jade finials follow the game's 43° pose.
    place(-9,5,1,.82,() => {
      const stalk = ['#296021','#8abd11','#ffff8b','#78c31b','#259522','#1c5e2c','#7dde35'];
      const finish = ['#217051','#56de8e','#deffd1','#2cc66f','#009c66','#054d46','#6cd44c'];
      const sideGold = linear(-46,0,46,0,gold);
      const stem = gilded ? ['#953415','#ffae14','#fffac2','#ffd12c','#f1870d','#ab410b','#ffde63'] : stage>=4 ? finish : stalk;
      shape('M-34 245Q-29 24 -47 -213H47Q29 24 34 245Q0 267 -34 245Z',linear(-39,0,39,0,stem),ink,6);
      line('M-23 224Q-21 82 -28 -190 M14 101L17 -16 M17 -84L19 -121','#fcff9bb5',3);
      for (let j=0; j<5; j++) {
        const y = 222 - 92*j;
        place(0,y,.84+j*.055,0,() => {
          const node = 'M-41 -10Q-50 -4 -40 9Q0 21 40 9Q50 -4 41 -10Q0 0 -41 -10Z';
          shape(node, j===0 || j===4 || stage>=3 ? sideGold : linear(-44,0,44,0,stalk),'#4a3411',4);
          line('M-37 -6Q-18 -1 2 -2','#ffffbe',3.5);
          line('M-31 15Q-8 25 34 18',gilded?'#9931079c':'#3870208f',5);
          if (stage >= 3 && j%2===0) gem(0,1,18,jade);
        });
      }
      shape('M-36 243Q0 257 36 243L34 259Q0 305 -34 259Z',sideGold,ink,5);
      bead(0,270,13,stage >=3 ? jade:gold);
      shape('M-48 -181Q0 -164 48 -181L57 -221H-57Z',sideGold,ink,6);
      oval(0,-220,57,21,vertical(-244,-200,gold),ink,5);
      oval(0,-220,40,12,vertical(-233,-208,['#083b28','#478719','#caf676']),bronze,3);
      for (let j=0; j<(stage>=2? 4 : 2); j++) leaf(-27,-115,.75+j*.07,-1.91+j*.37);
      if (stage>=2) {
        leaf(27,-127,.84,1.12,jade);
        leaf(34,-130,.79,1.71);
        leaf(26,49,.73,1.09);
        leaf(26,49,.63,1.78);
      }
      if (stage>=3) {
        for (let i=-2; i<=2; i++) leaf(0,-213,.61-.08*Math.abs(i),i*.53,Math.abs(i)===2?undefined:jade);
        gem(0,-218,30,jade);
      }
      if (stage>=4) sides(() => {
        line('M0 -38Q62 3 10 43Q-3 22 13 17',bronze,11);
        line('M0 -38Q62 3 10 43Q-3 22 13 17',vertical(-35,48,gold),7);
      });
    });
    const cord = 'M-17 -51Q54 18 159 -25';
    if (stage >= 2) {
      line(cord,ink,11); line(cord,'#fd4d22',6);
      tassel(159,-25,1.12);
    }
    panda(67,-84,stage >= 4 ? 1.06 : .95,.08);
    if (stage === 6) {
      // A floating jade moon and two leaf sprites orbit the charm.
      place(-79,-163,1,-.25,() => {
        circle(0,0,38,null,'#123d2f',25);
        circle(0,0,38,null,vertical(-47,51,jade),18);
        gem(0,37,18,gold);
        line('M-36 -8Q-30 -35 -12 -35','#ffffca',4);
      });
      leaf(-169,-76,.53,-.71);
      leaf(168,129,.59,2.13);
    }
    glint(138,-177,21);
    glint(-128,121,15);
    glint(-82,-28,11);
    glint(-41,156,14);
    glint(-15,139,8);
    if (stage>=2) glint(-59,-76,18);
    if (stage>=4) glint(123,49,22,'#78ffd7');
  }

  // Luminous ribbons with tapered ends leave the battlefield visible through
  // the effect. Each family has a distinct center at projectile size.
  function streamers(color, tint, angle, count) {
    radial(count,angle,i => {
      const tone = i%2 ? color : tint;
      const body = 'M20 0C-13 -106 124 -126 202 -36Q122 -104 67 -6C55 20 23 21 20 0Z';
      const swipe = 'M-9 8Q25 -142 176 -99Q47 -106 19 2Z';
      paint(body,linear(0,0,180,-66,['#fff',tint,tone,tone+'20']));
      paint('M6 -7Q68 -132 176 -53Q79 -109 21 7Z','#fff8c2');
      paint(swipe,linear(0,0,150,-126,['#fff',tone,tone+'00']));
      glint(95,-78,11+i%3*3,tone);
    });
  }
  function radiance(color) {
    const burst = 133+stage*16;
    circle(0,0,burst,round(0,0,burst,['#fff','#ffef95',color+'87',color+'00']));
    radial(8+2*stage,.13,i => {
      place(0,0,i%2?.67:1,0,() => {
        paint('M0 -207L-11 -38L0 0L11 -38Z',vertical(-207,-54,[color+'00',color,'#fffcea']));
        paint('M0 -177L-3 -66L3 -66Z','#fff8b8e5');
      });
    });
    if (stage>=4) {
      circle(0,0,172,null,color+'a6',8);
      circle(0,0,176,null,'#fff6a0',3);
    }
  }
  function effectStarplume() {
    const [light, shade, tint] = starplume[stage-1];
    radiance(tint);
    if (stage>=2) streamers(light,tint,.48,stage+1);
    if (stage>=3) sides(() => wing(41,15,1.14,-.06,stage===6 ? gold : ['#fff',light,tint,shade]));
    if (stage>=5) radial(4,.78,() => glint(0,-171,23,light));
    // Four bevelled facets meet at the same white star as on the clasp.
    const jewel = 'M0 -140L44 -44L140 0L44 44L0 140L-44 44L-140 0L-44 -44Z';
    shape(jewel,vertical(-140,140,gold),bronze,8);
    place(0,0,.83,0,() => {
      shape(jewel,shade,ink,6);
      radial(4,0,i => {
        paint('M0 0L0 -140L44 -44Z',vertical(-139,0,[light,tint,shade]));
        paint('M0 0L-44 -44L0 -140Z',vertical(-140,0,[shade,tint,i%2?light:'#fff']));
        line('M-44 -44L0 -140L44 -44','#fffce0',4);
      });
    });
    glint(0,0,58,light);
    glint(-38,-52,21,tint);
    glint(58,42,13,light);
  }
  function effectBamboo() {
    const [light,shade,tint] = bambooColors[stage-1];
    radiance(tint);
    if (stage>=2) streamers(tint,light,-.12,stage+1);
    if (stage>=3) {
      circle(0,0,131,null,shade,17);
      circle(0,0,136,null,light,6);
    }
    radial(3+stage,.3,i => {
      place(0,-110,stage>=5?.83:.75,1.36,() => leaf(0,0,1,0,i%2?jade:undefined));
      glint(0,-114,20,tint);
    });
    if (stage>=5) sides(() => {
      for (let i=0; i<3; i++) leaf(50,60,.97+i*.19,.83-i*.2,i===1?jade:undefined);
      gem(120,81,21,jade,.17);
    });
    if (stage===6) {
      halo(0,0,145,jade);
      glint(0,150,33,light);
    }
    panda(0,3,1.01 + stage*.052,-.1);
    glint(-60,-75,23,light);
  }
  function effectLunacrest() {
    const [light, shade, tint] = lunacrest[stage-1];
    const final = stage === 6;
    const crystal = final ? ['#fff7e5','#ff718b','#eb123a','#950634'] : ['#ffffff',light,tint,shade];
    const silver = ['#ffffff',light,'#fff',tint,shade,light];
    const rim = final ? gold : silver;
    radiance(tint);
    if (stage >= 3) streamers(tint,light,.25,2);
    // The crescent opens to reveal the crystal. A second arc grows opposite it.
    const arc = 'M-5 -169C-218 -155 -224 128 -21 170C-132 85 -116 -94 -5 -169Z';
    function moon(scale, angle) {
      place(0,0,scale,angle,() => {
        shape(arc,vertical(-164,170,rim),shade,7);
        paint('M-29 -158C-175 -120 -193 70 -59 146C-144 51 -124 -83 -29 -158Z',
          linear(-136,-120,-103,141,[shade,tint,light,tint,shade]));
        paint('M-12 -166Q-152 -130 -148 11Q-162 -123 -12 -166Z','#fff');
        line('M-57 -115Q-161 -13 -52 139','#fffbdc',4);
        if (stage>=5) {
          gem(-132,0,19,crystal);
          glint(-125,-20,13,light);
        }
      });
    }
    moon(1,-.62);
    if (stage>=3) moon(stage===3?.63:1,Math.PI-.62);
    if (stage>=5) radial(2,.95,()=>glint(0,-178,19,light));
    if (final) radial(2,-.62,()=>gem(0,-149,26,crystal));
    place(0,0,.77+.038*stage,.4,()=>{
      const jewel = 'M0 -111L76 0L0 111L-76 0Z';
      shape(jewel,vertical(-108,108,rim),shade,7);
      place(0,0,.82,0,()=>{
        shape(jewel,vertical(-94,95,crystal),final?bronze:shade,5);
        paint('M0 -111L-76 0L-25 -13Z M0 111L76 0L25 13Z',crystal[0]);
        paint('M0 -111L76 0L25 13Z M0 111L-76 0L-25 -13Z',crystal[3]);
        paint('M-25 -13L0 -111L25 13Z M-76 0L-25 -13L0 111Z','#ffffff62');
        line('M-25 -13L25 13L0 111','#ffffff91',3);
      });
      glint(-20,-29,23,crystal[1]);
    });
    if (stage>=2) glint(-144,33,17,light);
    if (stage>=4) glint(144,-33,17,light);
  }
  // The same enamel seed is suspended between the tines and carried by the projectile.
  function deer() {
    const enamel = ['#efffec','#afffc2','#0bb882','#057462','#052e3e'];
    const trim = stage===6 ? gold : enamel;
    const bud = ['#ffffff','#fdfef4','#fff3d3','#ffc996','#ed8869'];
    const leaf = (x,y,r,a)=>place(x,y,r/37,a,()=>{
      shape('M0 5C-27 -17 -4 -45 17 -62C16 -33 32 -12 0 5Z',vertical(-55,7,enamel),bronze,3);
      line('M0 3Q8 -21 14 -48','#fffbb2',2);
    });
    const flower = (x,y,r)=>place(x,y,r/32,-.32,()=>{
      radial(5,0,()=>{
        shape('M0 0C-26 -19 -10 -40 0 -29C12 -38 24 -20 0 0Z',vertical(-32,0,bud),'#a35e2b',1.6);
        line('M0 -19L0 -3','#fff',2);
      });
      bead(0,0,9);
    });
    const antler='M0 65C36 46 57 16 51 -50Q57 -55 63 -22Q85 -40 82 -84Q89 -89 92 -63Q116 -60 124 -103Q130 -107 126 -75Q149 -83 153 -107Q163 -98 146 -77Q183 -78 183 -120C195 -94 176 -65 142 -63Q124 -59 121 -44Q166 -46 189 -78C187 -46 155 -37 115 -31Q96 -13 89 4Q127 -18 141 -6C114 1 85 19 73 33C40 77 27 75 0 92Z';
    function crown() {
      sides(()=>{
        shape(antler,vertical(-107,80,gold),bronze,4);
        line('M9 72Q68 37 61 -11Q86 -16 88 -51M72 12L112 -40Q126 -53 121 -61','#ffffbe',4);
        leaf(41,59,40,.88);
        if(stage>=2) leaf(68,32,37,1.4);
        if(stage>=3) flower(100,19,24);
        if(stage>=4) {
          line('M133 -39L132 8',bronze,6);
          line('M133 -39L132 8','#fff092',3);
          gem(132,10,15,jade);
          flower(133,-39,18);
        }
        flower(49,46,34);
        if(stage>=5) {
          leaf(96,-33,28,-.43);
          flower(86,-32,25);
          glint(126,-84,19);
        }
      });
      gem(0,-20,60+stage,jade);
      glint(-14,-41,21,'#96ffc5');
      if(stage===6) flower(0,-107,19);
      flower(0,66,29);
    }
    if(effect) {
      if(stage>=4) halo(0,0,141,jade);
      radial(5+stage,0,()=>{
        leaf(0,-54,69,-.1);
        if(stage>=2) flower(0,-123,24);
      });
      radial(5,.26,()=>flower(0,-68,42));
      gem(0,0,74,jade);
      glint(-13,-17,19);
      if(stage>=3) radial(stage,.3,()=>glint(0,-152,17));
      return;
    }
    place(0,0,.88,.785,()=>{
      if(stage>=3) sides(()=>{
        shape('M7 -82C25 43 149 -55 135 113L111 81L90 119C137 1 8 56 7 -82Z',vertical(-80,109,trim),bronze,3);
        line('M19 -32C38 32 127 -19 117 67','#fff4c8',4);
      });
      shape('M-17 -90L-10 267L10 267L17 -90Z',linear(-16,0,16,0,trim),bronze,4);
      for(let i=0;i<9;i++) {
        const y=-43+i*34;
        line('M-13 '+y+'l27 13',bronze,7);
        line('M-13 '+y+'l27 13','#ffed95',4);
      }
      for(const y of [-71,74,232]) place(0,y,1,0,()=>{
        shape('M-25 -16Q0 -10 25 -16L17 11L-17 11Z',linear(-25,0,25,0,gold),bronze,4);
        gem(0,-3,12,jade);
      });
      gem(0,268,24,jade);
      if(stage>=5) halo(0,-168,106,jade);
      place(0,-153,1,0,crown);
      gem(0,-67,26,jade);
      if(stage===6) { glint(-23,-82,16); glint(7,246,12); }
    });
  }
  const draw = id===19 ? deer : effect ? [effectStarplume,effectBamboo,effectLunacrest][id-7] : bamboo;
  draw();
  return source;
}

function trim(source) {
  const {width, height} = source;
  const data = source.getContext('2d').getImageData(0,0,width,height).data;
  let left=width, top=height, right=0, bottom=0;
  for (let i=3; i<data.length; i+=4) {
    if (data[i]<12) continue;
    const x=(i>>2)%width, y=Math.floor((i>>2)/width);
    left=Math.min(left,x); top=Math.min(top,y);
    right=Math.max(right,x); bottom=Math.max(bottom,y);
  }
  if (left<=0 || top<=0 || right>=width-1 || bottom>=height-1 || left>=right || top>=bottom) {
    throw new Error('Empty or clipped item illustration');
  }
  const w=right-left+1, h=bottom-top+1, scale=480/Math.max(w,h);
  const result=createCanvas(Math.round(w*scale),Math.round(h*scale));
  const context=result.getContext('2d');
  context.imageSmoothingQuality='high';
  context.drawImage(source,left,top,w,h,0,0,result.width,result.height);
  return result;
}

// The painted sheets have uneven gutters. Cut each cell before trimming its
// transparent margin, including any detached sparkles in the same cell.
const sheets = {
  7: { name:'starplume', cuts:[0,512,1000,1536], row:471 },
  8: { name:'bamboo' }, // Both sprites are vector drawn, with a shared palette.
  9: { name:'lunacrest', cuts:[0,496,992,1536], row:470 },
  10: { name:'skycheep', vfx:'skycheep-vfx', cuts:[0,512,1024,1536], row:512 },
  12: { name:'bubble.webp', shots:true, cuts:[0,508,1006,1536], row:490 },
  13: { name:'celadon.webp', shots:true, cuts:[0,512,1024,1536], row:493 },
  14: { name:'scalpel.webp', shots:true, cuts:[0,512,1024,1536], row:490 },
  15: { name:'orchard.webp', shots:true, cuts:[0,506,1013,1536], row:490 },
  16: { name:'zephyr.webp', shots:true, cuts:[0,512,1024,1536], row:508 },
  17: { name:'comet.webp', vfx:'comet.webp', cuts:[0,500,994,1536], lowerCuts:[0,489,994,1536], row:497 },
  19: { source:new URL(import.meta.url) },
  18: { draw:kilnFrame, source:new URL('./kiln-art.mjs',import.meta.url) },
};
function paintedFrame(sheet, stage, {cuts,row,lowerCuts}) {
  if (stage>3 && lowerCuts) cuts=lowerCuts;
  const col = (stage - 1) % 3, x = cuts[col], w = cuts[col+1] - x;
  const y = stage <= 3 ? 0 : row, h = y ? sheet.height - y : row;
  const frame = createCanvas(w,h);
  frame.getContext('2d').drawImage(sheet,x,y,w,h,0,0,w,h);
  return frame;
}

// Keep the shaft on the flight axis even on the forms with a long pendant.
// Bake the dark keyline and warm rim once so the painted bristles separate
// from the moving nebula on both sunlit and night maps.
function broomShot(frame) {
  const brush=trim(frame);
  const sprite=createCanvas(480,462), c=sprite.getContext('2d');
  c.translate(240,231);
  c.rotate(Math.PI/4);
  c.scale(.69,.69);
  const paint=(x,y)=>c.drawImage(brush,x-brush.width/2,y-brush.height/2);
  for(let i=0; i<12; i++) paint(11*Math.cos(i*tau/12),11*Math.sin(i*tau/12));
  c.globalCompositeOperation='source-in';
  const rim=c.createLinearGradient(-110,-110,110,110);
  rim.addColorStop(0,'#fff6bc');
  rim.addColorStop(.48,'#ffe0fc');
  rim.addColorStop(1,'#85e6ff');
  c.fillStyle=rim;
  c.fillRect(-512,-512,1024,1024);
  c.globalCompositeOperation='source-over';
  c.shadowColor='#1f094f';
  c.shadowBlur=5;
  c.shadowOffsetY=2;
  paint(0,0);
  return sprite;
}

export async function buildRelics(output) {
  await mkdir(path.join(output,'offhand'),{recursive:true});
  await copyFile(new URL('../art-source/weapon/angel.webp',import.meta.url),path.join(output,'offhand','03.webp'));
  await buildStarShots(output);
  await buildTorch(output);
  await buildTorchEmbers(output);
  const changed = (await stat(new URL(import.meta.url))).mtimeMs;
  for (const folder of ['weapon','vfx']) {
    const target = path.join(output,folder);
    await mkdir(target,{recursive:true});
    for (const id of Object.keys(sheets).map(Number)) {
      const spec = sheets[id], effect = folder==='vfx';
      if(effect && spec.shots) continue;
      const painted = effect ? spec.vfx : spec.cuts && spec.name;
      const asset = spec.source ?? new URL('../art-source/weapon/' +
        (painted ? (path.extname(painted) ? painted : painted+'.png') : spec.name+'.json'),import.meta.url);
      const updated = Math.max(changed,(await stat(asset)).mtimeMs);
      let sheet;
      for (let stage=1; stage<=6; stage++) {
        const name = String(id).padStart(2,'0')+'-0'+stage+'.webp';
        const file = path.join(target,name);
        const previous = await stat(file).catch(error => {
          if (error.code!=='ENOENT') throw error;
        });
        if (previous && previous.mtimeMs >= updated) continue;
        if (painted) sheet ??= await loadImage(await readFile(asset));
        const frame = sheet ? paintedFrame(sheet,stage,spec)
          : spec.draw ? spec.draw(stage,effect) : illustration(id,stage,effect);
        const canvas = effect && id===17 ? broomShot(frame) : trim(frame);
        const temp = file+'.'+process.pid+'.tmp';
        await writeFile(temp,await canvas.encode('webp',94));
        await rename(temp,file);
      }
    }
  }
}
