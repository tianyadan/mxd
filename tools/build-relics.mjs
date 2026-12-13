// Vector masters for the four new item families. Resolve the highlights and
// crop once at build time so HUD, inventory and combat share the same WebPs.
import { createCanvas, Path2D } from '@napi-rs/canvas';
import { mkdir, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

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
  function heart(x,y,size,angle = 0) {
    place(x,y,size/100,angle,() => {
      const hull = 'M0 -55C-29 -103 -106 -82 -96 -16C-89 32 -30 60 0 91C30 60 89 32 96 -16C106 -82 29 -103 0 -55Z';
      shape(hull,vertical(-78,84,gold),ink,6);
      line('M-89 -36Q-74 -102 0 -47Q65 -104 89 -36','#fffbd2',4);
      place(0,0,.83,0,() => {
        shape(hull,round(-29,-49,144,pink),'#8f1430',5);
        paint('M-93 -12Q-86 23 0 44Q61 22 91 -8Q91 17 0 85Q-87 25 -93 -12','#ff3718');
        paint('M0 -49L-25 -19L0 79L21 -19Z M-25 -19L-80 -62L-62 -10Z M21 -19L80 -62L62 -10Z','#ff9cb489');
        paint('M-84 -5Q-44 -21 -5 -46Q30 -79 68 -65Q34 -65 21 -30Q-37 -2 -84 -5','#fff4f497');
        line('M-82 -38Q-66 -74 -32 -60 M35 -62Q57 -71 71 -54','#fff6fd',8);
        line('M78 -11Q69 12 27 43','#ffacbd',6);
        circle(-77,-20,5,'#fff');
      });
    });
  }

  function cupid() {
    // Swept arms with a pink inlay, topped by increasingly elaborate plumes.
    if (stage >= 5) halo(0,-10,stage === 6 ? 189 : 163,pink);
    if (stage >= 3) sides(() => wing(29,-33,.88 + (stage-3)*.15,-.37));
    sides(() => {
      if (stage >= 4) {
        shape('M0 19C64 57 84 109 170 96Q146 131 150 152Q78 158 10 55Z',vertical(47,145,pink),ink,4);
        shape('M147 149C123 167 189 179 167 217L207 198L237 215C249 148 165 138 170 96Z',vertical(133,216,pink),ink,4);
        paint('M58 79Q119 113 163 105L147 124Q95 116 58 79Z','#ff99baa9');
        line('M175 205Q211 163 159 143','#fff285',4);
        gem(207,182,14,gold,-.39);
      }
      const arm = 'M0 -45C53 -3 148 -38 218 -122C244 -138 256 -103 240 -51C214 39 124 51 0 141Z';
      shape(arm,vertical(-125,132,gold),ink,7);
      shape('M28 -15Q145 0 227 -106C237 -21 141 -3 44 78Z',
        linear(126,-71,165,13,pink),'#a92a28',4);
      paint('M74 -2Q156 -11 216 -84Q172 -14 85 6Z','#fff9ed');
      paint('M77 72Q188 5 224 -30Q207 1 77 72','#fff7c8');
      line('M174 -64Q215 -92 221 -113','#fff6cb',3);
      line('M233 -81Q239 -50 205 -21','#ffffbf',4);
      line('M128 46Q153 36 183 12','#c5520b',3);
      if (stage >= 2) {
        shape('M86 57Q107 7 169 -12Q130 13 109 55Z',vertical(-11,54,gold),bronze,3);
        gem(171,-23,24,stage >= 5 ? sky : pink,.78);
        bead(205,-63,10);
      }
      if (stage === 6) {
        place(141,55,.64,.15,() => wing(0,0,1,0,cream));
        heart(186,-166,29,.4);
      }
    });
    if (stage >= 2) {
      for (let i=0;i<3;i++) bead(0,134+15*i,9,i===1?pink:gold);
      if (stage >= 4) heart(0,195,33);
      else gem(0,187,20,pink);
    }
    if (stage >= 4) {
      shape('M-74 -129L-25 -103L0 -157L25 -103L74 -129L53 -44L-53 -44Z',vertical(-145,-42,gold),ink,5);
      gem(0,-109,24,sky);
      for (const i of [-1,1]) bead(73*i,-129,8);
      bead(0,-157,9);
    }
    const size = 99 + stage * 2.5;
    sides(() => {
      shape('M15 100Q104 50 108 -33Q153 -10 110 42Q136 38 143 29Q118 64 73 81L16 115Z',
        vertical(-42,108,gold),bronze,4);
    });
    heart(0,16,size);
    if (stage >= 2) sides(() => {
      line('M1 123Q41 75 78 79Q123 78 107 53Q88 36 82 60',bronze,14);
      line('M1 123Q41 75 78 79Q123 78 107 53Q88 36 82 60',vertical(44,105,gold),10);
    });
    gem(0,113,stage >= 3 ? 24 : 15,stage >= 4 ? sky : pink);
    glint(-43,-27,20);
    glint(204,-98,14);
    glint(-148,-89,16);
    glint(-176,-105,8);
    glint(149,63,11);
    if (stage >= 2) glint(-214,14,21);
    if (stage >= 4) glint(84,104,20,'#ffa7d1');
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
  function bullFace() {
    const hide = ['#ffd06b','#e37723','#b03914','#76221a','#45162a'];
    const horn = ['#ffea9b','#fffadc','#ffcc63','#be541d','#e69441'];
    sides(() => {
      shape('M90 -38C153 -38 175 -94 202 -153C238 -94 217 14 110 32Z',
        linear(165,-133,218,-25,stage>=5?jade:horn),ink,7);
      paint('M145 -34Q191 -65 201 -138Q205 -80 178 -52Z','#fffbd5db');
      line('M186 -116L178 -94','#fffce0',5);
      line('M213 -110Q219 -59 192 -28','#fffbb9ad',3);
      if (stage >= 2) {
        shape('M133 -55Q169 -28 159 22L128 43L98 -41Z',linear(134,-52,167,26,gold),ink,5);
        bead(142,-12,11,jade);
      }
      if (stage >= 4) {
        line('M169 -79Q194 -66 213 -73 M157 -65Q187 -50 212 -56',bronze,11);
        line('M169 -79Q194 -66 213 -73 M157 -65Q187 -50 212 -56',honey,6);
      }
      shape('M91 6Q149 -29 205 20Q142 97 92 50Z',vertical(0,56,hide),ink,6);
      shape('M115 25Q156 -1 182 22Q149 59 115 37Z',vertical(16,47,['#742030','#ec6058','#ffb176']),ink,3);
      if (stage>=3) circle(159,51,23,null,vertical(28,76,gold),11);
    });
    shape('M-114 4Q-114 -84 0 -90Q114 -84 114 4Q145 70 77 108Q0 140 -77 108Q-145 70 -114 4Z',
      round(-16,-60,187,hide),ink,8);
    sides(() => {
      paint('M70 -40Q101 -19 89 25Q91 52 66 94Q114 76 109 32Q106 -15 70 -40Z','#5d181b85');
      eye(60,21,23,['#091a29','#22172c','#bc3b16','#ffb725'],-.09);
      shape('M18 -7Q55 -56 98 -30Q86 -31 54 -4Q25 14 18 -7Z',
        vertical(-39,1,['#bf5623','#711d11','#3b101d']),ink,4);
      line('M28 -13Q49 -35 74 -33','#ffa858',4);
      oval(89,53,17,8,'#ff8974b0',null,0,-.2);
    });
    shape('M-76 79C-84 21 -13 57 0 43C13 57 84 21 76 79Q72 126 0 126Q-72 126 -76 79Z',
      vertical(44,131,['#fff4cf','#ffc875','#fa8c4c','#b9432b']),ink,6);
    sides(() => {
      oval(34,71,10,14,'#6c2522',ink,4,-.48);
      oval(34,70,5,8,'#421126',null,0,-.48);
      line('M50 59L56 64','#fff6c2',5);
    });
    const ring = 'M-21 85C-54 158 54 158 21 85';
    line(ring,ink,22); line(ring,vertical(83,141,gold),15);
    line('M-25 96Q-31 113 -20 122','#fffbd3',5);
    if (stage < 3) {
      shape('M-47 -46Q-80 -80 -41 -113Q-38 -93 -22 -91Q-16 -128 18 -139Q22 -102 39 -96Q56 -90 59 -118Q79 -65 38 -51Q14 -52 -2 -27Q-17 -60 -47 -46Z',
        vertical(-133,-36,hide),ink,6);
      paint('M-34 -93Q-34 -66 -4 -59Q-26 -75 -34 -93M3 -61Q-12 -89 13 -124Q7 -82 22 -70Z','#ffca53');
    } else {
      shape('M-115 -12C-144 -157 144 -157 115 -12Q36 -58 0 -9Q-36 -58 -115 -12Z',
        vertical(-137,-20,stage>=5 ? ['#45173c','#a83317','#e15814','#3a1636']:jade),ink,6);
      sides(() => {
        shape('M0 -53Q65 -81 118 -17L113 -1Q63 -51 0 -14Z',vertical(-62,-11,gold),bronze,4);
        line('M30 -94Q72 -92 86 -65','#fff3ada3',6);
        if (stage>=4) {
          shape('M27 -79Q92 -97 127 -149Q126 -86 73 -64L86 -64Q69 -46 24 -41Z',vertical(-137,-41,gold),bronze,4);
          paint('M47 -73L109 -123L71 -73Z','#c35b21');
        }
      });
      gem(0,-65,46,stage>=5 ? jade : pink);
      glint(-12,-78,16);
    }
  }
  function bull() {
    if (stage >= 5) halo(0,-37,stage === 6 ? 187 : 165,jade);
    if (stage >= 4) sides(() => {
      flame(103,103,.67+.05*stage,.87);
      if (stage===6) {
        flame(87,-66,.78,.29);
        flame(98,151,.58,1.28);
      }
    });
    if (stage===6) flame(0,-108,.82,0);
    // Carved totem plinth with an enamel thunderbolt on each side.
    const wood = ['#652114','#b04218','#f3993a','#7e3015','#622019'];
    shape('M-74 52H74L66 186Q0 227 -66 186Z',linear(-74,0,82,0,wood),ink,7);
    const bands = linear(-98,0,98,0,gold);
    for (const y of [75,171]) place(0,y,1,0,() => {
      shape('M-94 -12Q0 22 94 -12L83 18Q0 53 -83 18Z',bands,ink,5);
      line('M-71 2Q-11 20 54 9','#fff0a5',3);
    });
    sides(() => {
      shape('M42 103L24 153H45L31 178L61 137L43 139L58 101Z',vertical(100,163,jade),bronze,3);
      if (stage>=2) {
        shape('M57 73L117 63L87 126L135 106L58 198L70 132L50 133Z',vertical(85,176,gold),ink,6);
        paint('M63 131L96 85L73 138L111 121L72 175L85 130Z','#bf4311');
      }
      if (stage>=3) tassel(112,89,.8);
    });
    gem(0,147,stage>=4?32:23,jade);
    place(0,-37,1,0,bullFace);
    glint(-188,-114,20);
    glint(-156,95,15);
    glint(-175,74,8);
    glint(139,-140,12);
    if (stage >= 2) glint(169,-39,15);
    if (stage >= 4) glint(14,136,21,'#6ffff9');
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
  function effectCupid() {
    radiance('#ff54ab');
    if (stage>=2) streamers('#ff399c','#ff872b',.44,stage+1);
    if (stage>=4) sides(() => wing(41,15,1.22,-.03));
    const edge = 'M0 -83C-76 -203 -207 -66 -124 13Q-73 71 0 144Q73 71 124 13C207 -66 76 -203 0 -83Z';
    if (stage>=3) {
      line(edge,'#ff248ccc',19);
      line(edge,'#fff6ac',6);
    }
    if (stage>=5) radial(6,0,i=>{
      heart(0,-175,26 + (stage===6 ? 11:0),-i*tau/6);
    });
    if (stage===6) sides(() => {
      wing(29,-65,.94,-.55);
      glint(130,-127,33,'#ff468e');
    });
    heart(0,0,91 + stage*4);
    glint(-37,-36,32,'#ff538f');
    glint(50,53,20);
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
  function effectBull() {
    radiance('#ff6730');
    if (stage>=2) radial(2+stage,.65,i => {
      place(0,-74,1,.38,() => {
        const bolt = 'M11 0L-19 -59L4 -53L-14 -135L34 -33L9 -37Z';
        shape(bolt,i%2?'#52fffa':'#ffcd29','#ffffac',4);
        paint('M11 -9L-10 -54L3 -42L-7 -110L18 -41L1 -43Z','#fff');
      });
    });
    if (stage>=3) sides(() => flame(74,42,.84,.53));
    if (stage>=5) radial(6,.48,() => flame(0,-81,.68,-.06));
    if (stage===6) streamers('#ff4936','#ffdb26',.15,7);
    place(0,6,.65+.032*stage,0,bullFace);
    glint(-126,-68,19);
    glint(128,23,24,'#ff742f');
    if (stage>=4) glint(0,88,22,'#fff550');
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

  // MAIN
  const family = effect ? [effectCupid,effectBamboo,effectBull,effectChick] : [cupid,bamboo,bull,chick];
  family[id-7]();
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

export async function buildRelics(output) {
  const changed = (await stat(new URL(import.meta.url))).mtimeMs;
  for (const folder of ['weapon','vfx']) {
    const target = path.join(output,folder);
    await mkdir(target,{recursive:true});
    for (let id=7; id<=10; id++) {
      for (let stage=1; stage<=6; stage++) {
        const name = String(id).padStart(2,'0')+'-0'+stage+'.webp';
        const file = path.join(target,name);
        const previous = await stat(file).catch(error => {
          if (error.code!=='ENOENT') throw error;
        });
        if (previous && previous.mtimeMs>=changed) continue;
        const canvas = trim(illustration(id,stage,folder==='vfx'));
        const temp = file+'.'+process.pid+'.tmp';
        await writeFile(temp,await canvas.encode('webp',94));
        await rename(temp,file);
      }
    }
  }
}
