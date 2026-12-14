// Resolve the highlights on the painted and vector masters and
// crop once at build time so HUD, inventory and combat share the same WebPs.
import { createCanvas, loadImage, Path2D } from '@napi-rs/canvas';
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import starplume from '../art-source/weapon/starplume.json' with { type: 'json' };
import lunacrest from '../art-source/weapon/lunacrest.json' with { type: 'json' };

const tau = Math.PI * 2;
const ink = '#49152b', bronze = '#8a390c', honey = '#ffcf2c';
const gold = ['#fffab1', '#ffc324', '#fff8ad', '#ffaf08', '#bd4c12', '#ffd557'];
const pink = ['#fff7f7', '#ff8bdc', '#ff356b', '#ce003c', '#780047'];
const jade = ['#e1ffae', '#55ffe6', '#0cce87', '#047572', '#07374e'];
const sky = ['#ddffff', '#72f6ff', '#16a6ff', '#1f54b7', '#47275f'];
const cream = ['#fff', '#fffeeb', '#fff2da', '#faadc2', '#b76eb9'];

function illustration(id, stage, effect) {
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
  function wing(x,y,size,angle,colors = cream) {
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
  function leaf(x, y, size, angle, colors = ['#faff86','#b8f129','#58b31c','#0c7256']) {
    place(x,y,size,angle,() => {
      shape('M0 0Q-65 -60 -10 -148Q-11 -124 13 -92Q37 -49 0 0Z',linear(-32,-138,25,-22,colors),'#214220',4);
      paint('M0 -2Q9 -65 -10 -139Q-1 -78 -6 -38Z','#16562baa');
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
      if (stage >= 5) gem(0,-53,16,jade);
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
      shape('M-34 245Q-29 24 -47 -213H47Q29 24 34 245Q0 267 -34 245Z',linear(-39,0,39,0,stage>=4 ? finish : stalk),ink,6);
      line('M-23 224Q-21 82 -28 -190 M14 101L17 -16 M17 -84L19 -121','#fcff9bb5',3);
      for (let j=0; j<5; j++) {
        const y = 222 - 92*j;
        place(0,y,.84+j*.055,0,() => {
          const node = 'M-41 -10Q-50 -4 -40 9Q0 21 40 9Q50 -4 41 -10Q0 0 -41 -10Z';
          shape(node, j===0 || j===4 || stage>=3 ? sideGold : linear(-44,0,44,0,stalk),'#4a3411',4);
          line('M-37 -6Q-18 -1 2 -2','#ffffbe',3.5);
          line('M-31 15Q-8 25 34 18','#3870208f',5);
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

  function flame(x,y,k,a) {
    place(x,y,k,a,() => {
      shape('M0 0Q-91 -32 -39 -133Q-43 -100 -26 -84Q-30 -167 29 -200Q6 -158 32 -108Q47 -82 43 -61Q59 -72 67 -99Q75 -27 0 0Z',
        vertical(-190,0,['#ffef55','#ff6726','#cc0e18','#7d0848']),bronze,4);
      paint('M-4 -18Q-66 -41 -32 -99Q-36 -72 -14 -61Q-28 -126 13 -159Q1 -125 28 -77Q51 -38 -4 -18Z',
        vertical(-130,-14,['#ff9d1f','#fff568','#fffccf']));
    });
  }
  function star(x,y,size,angle,colors = gold) {
    place(x,y,size/24,angle,() => {
      shape('M0 -27L8 -10L26 -8L13 5L17 23L0 14L-17 23L-13 5L-26 -8L-8 -10Z',
        vertical(-23,24,colors),bronze,3);
      paint('M0 0L-7 -8L0 -24Z M0 0L10 -7L23 -7Z M0 0L0 12L15 20Z','#fffcd899');
    });
  }
  function chickFace() {
    const down = ['#fffddd','#fff575','#ffca0d','#ff8713','#cf460b'];
    const scarlet = ['#ffdf61','#ff5623','#ee1c2e','#ac0921','#771643'];
    const comb = 'M-44 -113C-105 -141 -93 -188 -54 -162C-66 -222 5 -222 4 -171C45 -230 89 -159 39 -117Z';
    shape(comb,vertical(-205,-109,scarlet),ink,6);
    line('M-40 -187Q-32 -197 -23 -191 M25 -178L31 -182','#fffdd3',7);
    if (stage>=5) {
      shape('M-71 -141L-72 -213L-32 -185L0 -231L32 -185L72 -213L71 -141Z',vertical(-228,-151,gold),ink,5);
      for (const i of [-1,1]) bead(71*i,-213,11);
      gem(0,-188,25,pink);
    }
    const body = 'M-141 -10C-134 -219 144 -182 138 -6L150 9L138 14L146 24C131 159 -144 157 -147 24L-138 20L-153 6Z';
    shape(body,round(-25,-90,245,down),ink,7);
    paint('M-88 -82Q-53 -137 36 -119Q-66 -110 -92 -43Z','#fffec0b0');
    oval(-69,-104,17,6,'#fffef4cc',null,0,-.41);
    circle(-92,-86,5,'#fffef4cc');
    paint('M-112 82Q-103 8 0 36Q83 3 117 69Q42 143 -58 107Z',
      vertical(40,112,['#fffde4','#ffe580','#ffae21']));
    sides(() => {
      eye(65,-10,25,['#34172c','#542423','#94310a','#ff9911'],-.08);
      line('M50 -51Q59 -62 73 -58','#834311',5);
      oval(96,24,25,14,round(96,21,25,['#fa5849','#ff8462','#ff9f4288']),null,0,.12);
      line('M84 24L88 18 M96 26L100 21','#ffdc8b',4);
    });
    shape('M-47 22Q2 -3 48 21Q28 76 0 76Q-32 76 -47 22Z',vertical(6,75,['#321324','#932031','#f58934']),ink,6);
    paint('M-26 52Q-4 36 25 53Q5 93 -26 52Z','#ff8999');
    shape('M-53 17Q-28 -9 0 -5Q30 -8 54 16Q-4 46 -53 17Z',vertical(-6,30,['#fff87b','#ffac17','#ff6604']),ink,5);
    oval(-10,6,14,4,'#fff8c8',null,0,-.11);
    if (stage>=3) {
      shape('M-136 -52Q-117 -172 0 -154Q117 -168 136 -52Q-11 -118 -136 -52Z',
        vertical(-160,-50,stage>=5?jade:['#ffb738','#964115','#520f23']),ink,6);
      line('M-46 -100Q-1 -122 46 -100',ink,22);
      line('M-46 -100Q-1 -122 46 -100',honey,12);
      sides(() => {
        place(65,-102,1,.32,() => {
          oval(0,0,53,46,vertical(-43,45,gold),ink,7);
          oval(0,0,43,37,vertical(-31,39,['#1b1946','#273d99','#1a8edf','#59e9eb']),bronze,4);
          paint('M-39 2Q-30 -37 9 -30L-14 0Z M-9 5L16 -29L23 -23L1 6Z','#c9ffffbd');
          line('M-32 -14Q-22 -26 -9 -26','#fff',5);
          line('M4 29Q24 28 33 12','#91ffff',4);
        });
      });
    }
    if (stage>=2) {
      shape('M-128 71Q-15 117 128 65Q154 89 104 111Q-13 168 -132 101Z',
        vertical(73,132,scarlet),ink,6);
      line('M-84 97Q-26 118 21 103','#ffcc5b',5);
      if (stage>=4) star(23,118,30,-.08);
    }
  }
  function chick() {
    if (stage>=5) halo(0,0,stage===6?208:181,sky);
    if (stage===6) sides(() => {
      flame(26,123,.83,2.13);
      wing(102,29,.85,-.45);
      star(174,-155,33,.46);
    });
    if (stage>=2) {
      shape('M-84 76Q-150 50 -183 112Q-218 152 -270 151L-208 174L-224 207Q-159 183 -151 147Q-144 123 -73 110Z',
        linear(-159,74,-113,172,pink),ink,6);
      line('M-246 154Q-176 147 -166 109Q-143 87 -118 94','#ffe155',5);
      if (stage>=4) star(-189,152,16,.28);
    }
    sides(() => {
      place(63,103,1,-.38,() => {
        shape('M-25 0V47Q-56 85 -12 78Q14 108 27 76Q67 77 23 43L25 3Z',
          vertical(24,88,['#cf370d','#ff6a0c','#ffdb2e','#ff9201']),ink,6);
        line('M-19 65Q-14 51 0 55','#fff6b4',6);
      });
      if (stage<4) {
        place(119,22,1,-.16,() => {
          shape('M-10 -4C6 -56 63 -24 98 -88Q119 -64 90 -28Q140 -62 108 -4Q148 -16 100 28Q28 80 -6 31Z',
            vertical(-76,41,['#fffef3','#fffdb3','#ffe449','#f89b14','#da5511']),ink,6);
          line('M14 0Q59 10 106 -15 M33 25Q65 30 103 5','#fff69d',6);
        });
      } else wing(103,15,1.13,.04,cream);
    });
    place(0,0,1,.025,chickFace);
    glint(-125,-94,20);
    glint(193,-47,14);
    glint(143,-114,13);
    glint(166,-126,8);
    glint(-147,71,12);
    if (stage>=3) glint(77,-131,14,'#8efaff');
    if (stage>=4) star(162,129,21,.14);
    if (stage>=5) {
      star(-130,-167,20,-.33);
      glint(112,140,20);
    }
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
    radiance('#40ed99');
    if (stage>=2) streamers('#3dea85','#ffff49',-.12,stage+1);
    if (stage>=3) {
      circle(0,0,131,null,'#1fb777',17);
      circle(0,0,136,null,'#eeff70',6);
    }
    radial(3+stage,.3,i => {
      place(0,-110,stage>=5?.83:.75,1.36,() => leaf(0,0,1,0,i%2?jade:undefined));
      glint(0,-114,20,'#c1ff36');
    });
    if (stage>=5) sides(() => {
      for (let i=0; i<3; i++) leaf(50,60,.97+i*.19,.83-i*.2,i===1?jade:undefined);
      gem(120,81,21,jade,.17);
    });
    if (stage===6) {
      halo(0,0,145,jade);
      glint(0,150,33,'#82ffd3');
    }
    panda(0,3,1.01 + stage*.052,-.1);
    glint(-60,-75,23,'#dfff63');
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
  function effectChick() {
    radiance('#ffbd26');
    if (stage>=3) streamers('#ffb219','#ff7921',.05,stage+1);
    if (stage>=2) radial(2+stage,.24,i=>{
      star(0,-157,(i%2?17:21)+stage*2,.45-i*tau/(2+stage),i%2?sky:gold);
      glint(13,-153,13);
    });
    if (stage>=4) sides(() => wing(30,31,1.12,.03));
    if (stage===6) sides(() => {
      flame(62,86,.76,2.34);
      wing(21,-50,.9,-.4);
    });
    place(0,25,.6+.031*stage,.08,chickFace);
    glint(-71,-53,19);
    glint(61,63,21);
  }

  const draw = effect
    ? [effectStarplume,effectBamboo,effectLunacrest,effectChick][id-7]
    : id===8 ? bamboo : chick;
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
  9: { name:'lunacrest', cuts:[0,496,992,1536], row:470 },
};
function paintedFrame(sheet, stage, {cuts,row}) {
  const col = (stage - 1) % 3, x = cuts[col], w = cuts[col+1] - x;
  const y = stage <= 3 ? 0 : row, h = y ? sheet.height - y : row;
  const frame = createCanvas(w,h);
  frame.getContext('2d').drawImage(sheet,x,y,w,h,0,0,w,h);
  return frame;
}

export async function buildRelics(output) {
  const changed = (await stat(new URL(import.meta.url))).mtimeMs;
  for (const folder of ['weapon','vfx']) {
    const target = path.join(output,folder);
    await mkdir(target,{recursive:true});
    for (let id=7; id<=10; id++) {
      const spec = sheets[id], effect = folder==='vfx';
      const asset = spec && new URL(`../art-source/weapon/${spec.name}.${effect?'json':'png'}`,import.meta.url);
      const updated = asset ? Math.max(changed,(await stat(asset)).mtimeMs) : changed;
      let sheet;
      for (let stage=1; stage<=6; stage++) {
        const name = String(id).padStart(2,'0')+'-0'+stage+'.webp';
        const file = path.join(target,name);
        const previous = await stat(file).catch(error => {
          if (error.code!=='ENOENT') throw error;
        });
        if (previous && previous.mtimeMs >= updated) continue;
        if (spec && !effect) sheet ??= await loadImage(await readFile(asset));
        const canvas = trim(sheet ? paintedFrame(sheet,stage,spec) : illustration(id,stage,effect));
        const temp = file+'.'+process.pid+'.tmp';
        await writeFile(temp,await canvas.encode('webp',94));
        await rename(temp,file);
      }
    }
  }
}
