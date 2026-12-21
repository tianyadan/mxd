// Draw on a 200-unit grid. The broad outline and the inner reflected light
// are separate so the silhouette stays legible on both paper and dark HUDs.
import { potionIcon } from '../web/training-art.mts';
import { createCanvas, Path2D, loadImage } from '@napi-rs/canvas';
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ink = '#532031', bronze = '#943914', grape = '#442057', pine = '#2e4926';
const gold = ['#fffcc3','#ffdf41','#ff9f0a','#db540b','#ffe64d'];
const brass = ['#ffbc10','#fffeae','#ffa307','#ffdb49','#ab4011','#ffbf18'];
const scarlet = ['#ffa17e','#ff5860','#dc1e39','#8a172b','#ff6247'];
const teal = ['#f6ffd7','#45ead0','#0da396','#116484','#372555'];
const cream = ['#fff','#fff8da','#ffdc98','#ed955b'];
const fur = ['#fffeeb','#fff1c9','#ffbd75','#c76549'];

function marketStamps(canvas) {
  const c = canvas.getContext('2d');
  c.scale(canvas.width/200,canvas.width/200);
  c.lineJoin = c.lineCap = 'round';

  function draw(d, fill, edge, width = 4.5) {
    const p = typeof d === 'string' ? new Path2D(d) : d;
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke(p); }
  }
  function line(d, color, width = 3) { draw(d,null,color,width); }
  function oval(x,y,rx,ry,fill,edge,width,angle=0) {
    const p = new Path2D();
    p.ellipse(x,y,rx,ry,angle,0,Math.PI*2);
    draw(p,fill,edge,width);
  }
  function dot(x,y,r,fill,edge,width) { oval(x,y,r,r,fill,edge,width); }
  function gradient(g, stops) {
    stops.forEach((stop,i) => g.addColorStop(i/(stops.length-1),stop));
    return g;
  }
  const linear = (x,y,x2,y2,colors) => gradient(c.createLinearGradient(x,y,x2,y2),colors);
  const v = (a,b,colors) => linear(0,a,0,b,colors);
  const h = (a,b,colors) => linear(a,0,b,0,colors);
  const radial = (x,y,r,colors) => gradient(c.createRadialGradient(x,y,0,x,y,r),colors);
  function place(x,y,scale,rot,fn) {
    c.save(); c.translate(x,y); c.rotate(rot); c.scale(scale,scale);
    fn();
    c.restore();
  }
  function both(fn) {
    fn();
    c.save(); c.translate(200,0); c.scale(-1,1); fn(); c.restore();
  }
  function inside(d,fn) {
    c.save(); c.clip(new Path2D(d)); fn(); c.restore();
  }
  function glow(x,y,r,color) { dot(x,y,r,radial(x,y,r,[color+'f0',color+'77',color+'00'])); }
  function shine(x,y,r=12,color='#fff185') {
    place(x,y,r/10,0,()=>{
      glow(0,0,14,color);
      const d = 'M0 -11Q1 -1 9 0Q1 1 0 11Q-1 1 -9 0Q-1 -1 0 -11Z';
      draw(d,'#fff',color,1.8); draw(d,'#fff');
    });
  }
  function bead(x,y,r,colors=gold,edge=bronze) {
    dot(x,y,r,radial(x-r*.32,y-r*.54,r*1.62,colors),edge,r*.22);
    oval(x-r*.29,y-r*.46,r*.38,r*.19,'#fffff2',null,0,-.51);
  }
  function star(x,y,r,rot=0,edge=bronze) {
    place(x,y,r/40,rot,()=>{
      const d = 'M-4 -37Q0 -45 4 -37L15 -14L37 -11Q44 -10 39 -4L21 13L25 35Q26 42 19 38L0 28L-20 38Q-27 41 -25 34L-21 12L-38 -5Q-44 -11 -36 -12L-15 -14Z';
      draw(d,v(-40,38,['#fffdeb','#fff871','#ffcd12','#f77c00','#ffeb52']),edge,4.4);
      draw('M0 1L0 -37L14 -13ZM0 1L37 -9L20 12ZM0 1L22 35L0 25ZM0 1L-23 35L-19 12ZM0 1L-37 -9L-13 -12Z',
        v(-36,35,['#ffde30','#ffa500','#d65810']));
      line('M-35 -9L-12 -12L-2 -33 M6 -27L14 -12L31 -9 M-18 13L-22 32L-3 23','#fffdb1',3);
      draw('M-34 -7L0 0L-17 10Z M-12 -11L0 0L-1 -30Z M0 0L17 -2L33 -8Z','#ffffefd9');
      glow(-6,-6,18,'#fffc9d');
      line('M-8 -9L-4 -16','#fff',4);
    });
  }
  function jewel(x,y,r,colors=teal,rot=0) {
    place(x,y,r/17,rot,()=>{
      draw('M0 -21L17 0L0 21L-17 0Z',v(-20,20,gold),bronze,3);
      draw('M0 -14L11 0L0 14L-11 0Z',v(-14,14,colors),ink,2.5);
      draw('M0 -13L2 -2L10 0Z M-10 0L-2 3L0 13Z','#fff9d9b9');
      dot(-3,-4,2.4,'#fff');
    });
  }

  function coin() {
    // A ridged edge peeking out below the face of the coin.
    oval(105,108,87,85,v(43,193,['#fffc97','#ffad12','#9c3504']),ink,6);
    for (let i=0;i<17;i++) {
      const t=i*.145-.43, x=104+85*Math.cos(t), y=107+84*Math.sin(t);
      line('M'+(x-7)+' '+(y-10)+'l7 10','#ffdf62',6);
      line('M'+(x-7)+' '+(y-10)+'l7 10','#a64503',2.6);
    }
    oval(105,108,87,85,null,ink,5);
    dot(95,94,87,linear(27,18,119,173,['#fff692','#ffd637','#ff9603','#fff585','#ffb912']),bronze,5);
    dot(95,94,81,null,v(7,176,['#fffdf1','#fff473','#df5700','#fff884']),4);
    dot(95,94,68,radial(80,54,104,['#fff457','#ffb706','#f78103','#feac05']),'#fff78d',5);
    dot(95,93,66,null,v(25,162,['#a6420c','#f78201','#ffba04']),5);
    draw('M17 84Q22 27 85 16L20 119Q16 107 17 84M25 129L100 15L120 19L36 146Z','#ffffef5c');
    star(95,94,62,-.13,'#b94703');
    shine(43,40,20); shine(149,135,12);
    dot(143,35,4,'#ffffda');
  }

  function ticket() {
    place(100,97,.92,-.38,()=>{
      // Die-cut ends, foil border and detachable stub.
      const d='M-76 -57H76Q76 -45 89 -45V-17C69 -17 69 17 89 17V45Q76 45 76 57H-76Q-76 45 -89 45V17C-69 17 -69 -17 -89 -17V-45Q-76 -45 -76 -57Z';
      place(0,6,1,0,()=>draw(d,'#cf2252',ink,6));
      draw(d,v(-57,57,['#fff1af','#ff9095','#ff476b','#fab058']),ink,5);
      const panel='M-68 -47H68Q69 -39 79 -37V-24Q55 0 79 24V37Q69 39 68 47H-68Q-69 39 -79 37V24Q-55 0 -79 -24V-37Q-69 -39 -68 -47Z';
      draw(panel,v(-46,47,['#ffdbb9','#ff7a91','#ef235a','#d70a52']),'#a71d4d',3);
      line('M-74 -28V-33Q-68 -34 -65 -42H65Q69 -34 74 -33V-28 M-73 32L-64 42H64L73 32','#fff5c5',3.5);
      inside(panel,()=>draw('M-86 55L-30 -55H-8L-62 55ZM-45 55L10 -55H57L2 55Z','#ffffea45'));
      for (let y=-46;y<=46;y+=15) {
        line('M37 '+y+'v6','#fff5d1',6);
        line('M36 '+y+'v6','#9d1d4a',4);
      }
      draw('M54 -14L62 0L54 14L46 0Z M-54 -13L-48 0L-54 13L-61 0Z','#fff5a3');
      star(-14,-1,39,.13,'#ac2040');
      shine(-28,-26,15);
    });
  }

  function diamond() {
    const blue='#203770', shape='M9 75L45 25H155L191 75L100 178Z';
    draw(shape,v(25,173,['#e4ffff','#7ffeff','#0bcdfa','#0562db','#24edff']),blue,7);
    draw('M9 75L45 25L57 75Z M100 25L143 75H57Z M155 25L191 75H143Z',v(24,75,['#55dcff','#49b7ff','#0094e0']));
    draw('M45 26L57 75L100 26Z M143 75L155 26H100Z',v(26,75,['#fff','#a1ffff','#4cdfff']));
    draw('M10 76L57 75L100 177Z',linear(25,79,98,153,['#29ffff','#109bf4','#0448b8']));
    draw('M191 75L100 177L143 75Z',linear(175,76,99,155,['#4fffff','#196cdb','#312091']));
    draw('M57 75L143 75L100 177Z',v(75,171,['#d5ffff','#31faff','#0089fb','#6dfcff']));
    draw('M57 75L91 90L100 169Z M144 75L119 115L100 169Z M16 73L43 34L28 70Z M105 28L145 46L151 29Z','#fff9');
    draw('M16 78L56 76L77 127Z M182 78L155 89L119 151Z M92 88L140 77L113 130Z','#007ad580');
    line('M13 75H187M45 28L57 75L100 28L143 75L155 28M57 75L100 174L143 75','#f0ffff',3.3);
    line('M20 66L46 29H151 M22 83L74 143','#fff',4);
    shine(63,61,23,'#adffff'); shine(155,92,14,'#cbffff');
  }

  function crystal(x,y,s,rot) {
    place(x,y,s,rot,()=>{
      draw('M0 -145L-34 -101L-29 -22L0 0L33 -23L34 -105Z',
        v(-137,0,['#ffffde','#ffdb25','#ff8407','#d13304','#ffe934']),ink,5);
      draw('M0 -142L-5 -89L-32 -100Z M-5 -89L33 -103L3 -140Z','#fffa97');
      draw('M2 -139L33 -105L-4 -90Z',v(-140,-85,['#fffca4','#ffbf03','#f96a00']));
      draw('M-4 -88L32 -103L30 -25L1 -3Z',v(-105,-9,['#ffb906','#ff6f03','#d42705','#ffc814']));
      draw('M-31 -99L-7 -89L-1 -3L-27 -23Z',v(-96,-8,['#ffff7c','#ffcd01','#fa7d00','#fff242']));
      draw('M-31 -98L-4 -89L-26 -25Z M3 -138L17 -117L0 -94Z M-3 -88L27 -99L-1 -62Z M29 -32L1 -5L23 -59Z','#fff8c693');
      line('M0 -139L-5 -89L0 -6 M-31 -100L-5 -89L31 -104M-27 -75L-26 -56','#fffa9a',3);
      line('M-29 -100L-4 -132 M-26 -89L-26 -81','#fff',4);
    });
  }

  function amber() {
    crystal(90,162,.81,-.51);
    crystal(108,165,.83,.64);
    crystal(89,156,1.02,.13);
    glow(91,111,43,'#ffed3c');
    crystal(67,180,.48,-.81);
    crystal(127,183,.49,.97);
    crystal(126,183,.56,.33);
    crystal(80,184,.57,-.27);
    crystal(96,189,.38,.19);
    shine(85,67,20); shine(157,113,13); shine(57,138,10);
  }

  function advance() {
    // A double chevron cut into a violet stone with gold mounts.
    const cut='M100 9L168 48L177 118L100 190L23 118L32 48Z';
    draw(cut,v(11,183,['#ffdcff','#d662ff','#791ce1','#4510a6','#fa52ff']),grape,6);
    draw('M100 11L100 34L54 62L34 49Z M167 49L145 62L100 34L100 11Z','#ffbcfc');
    draw('M100 11L145 62L100 33L55 62Z M169 53L146 63L151 116Z M31 52L54 64L49 116Z','#fff9');
    draw('M49 115L100 160L100 187L25 117Z M145 63L167 52L175 115L150 115Z',v(55,177,['#832ce5','#4f00b3','#eb4dfc']));
    draw('M53 63L100 33L146 63L151 116L100 160L49 116Z',radial(99,103,75,['#fa62ff','#a127ed','#5111b1']),'#ffc0f2',2);
    line('M35 54L27 115L98 181 M58 56L97 31L100 14','#fff3fa',4);
    both(()=>{
      draw('M100 191Q67 166 35 149Q1 132 10 86Q21 97 32 101Q52 108 56 130L82 148Z',v(95,183,gold),ink,4);
      draw('M15 99Q22 121 51 135Q49 112 15 99 M24 136Q37 132 57 145Q30 116 24 136',v(100,146,['#ffff98','#ffbd00','#b14205']));
      line('M16 103Q29 105 41 117M18 129Q25 142 56 155','#fff6ab',3.5);
    });
    for (const y of [91,50]) {
      place(100,y,1,0,()=>{
        draw('M0 -7L39 22L40 51L0 23L-40 51L-39 22Z',v(-4,49,gold),grape,4.5);
        draw('M0 -2L36 24V39L0 14Z','#ffb009');
        line('M-34 34V24L0 -1L32 22','#fffec6',4);
      });
    }
    jewel(100,164,20,['#ffd4ff','#fb42ff','#6710c5']);
    shine(42,48,17,'#ffcafd'); shine(121,64,13);
  }
  const essence = [
    ['#fbffff','#e0f8ff','#b0c5d9','#69799f','#3c4b75','#d2f8ff'],
    ['#fdffde','#cdff87','#79e740','#13a949','#155e53','#aaee52'],
    ['#faffff','#94fdff','#26befc','#1063f2','#282694','#3cf7ff'],
    ['#fff4ff','#ffadff','#ec55ff','#9b21e0','#450b96','#ff6dff'],
    ['#fffeae','#ffe652','#ff9f12','#f14700','#b11516','#ffbd24'],
  ];
  const bottles = [
    'M81 43H119V62C181 84 186 158 131 181Q100 194 69 181C14 158 19 84 81 62Z',
    'M78 43H122V66C154 56 182 88 172 125Q165 157 111 185Q100 191 89 185Q35 157 28 125C18 88 46 56 78 66Z',
    'M78 41H122V60L170 92L162 156L125 184H75L38 156L30 92L78 60Z',
    'M78 46H122V59Q130 69 156 81C181 94 182 141 156 162Q131 184 100 187Q69 184 44 162C18 141 19 94 44 81Q70 69 78 59Z',
    'M79 45H121V59Q141 79 156 82Q174 98 170 124Q167 164 100 186Q33 164 30 124Q26 98 44 82Q59 79 79 59Z',
  ];

  function potion(tier) {
    const colors = essence[tier-1], bottle=bottles[tier-1];
    const silver=['#fcffff','#e4f3ff','#7196c8','#46577d','#aadaff'];
    const trim=tier===1?silver:gold, rim=tier===1?'#4e5176':bronze;
    if (tier===5) both(()=>{
      draw('M72 98C51 37 33 75 13 37Q3 69 24 84L9 78Q12 103 35 119L22 119Q39 144 60 137Z',
        v(39,139,['#fffda7','#ffc21b','#ff8722','#bf2618']),ink,4);
      draw('M17 54Q27 70 46 68L63 109Q46 84 32 82Q19 75 17 54ZM16 87Q37 106 47 104L51 125Q22 110 16 87','#fff8bb');
      line('M19 72L36 86M27 105L41 116','#fff',2.5);
    });
    if (tier===4) both(()=>{
      draw('M80 88Q56 78 47 47Q28 62 39 85Q29 84 18 72Q12 112 37 126Z',v(53,120,gold),ink,4);
      jewel(45,61,12,colors,.08);
    });

    // Fluted glass, a sloping meniscus and a bright caustic through the heel.
    draw(bottle,h(30,170,[colors[3],colors[1],colors[0],colors[1],colors[2],colors[3]]),ink,5.5);
    inside(bottle,()=>{
      draw('M39 77Q78 104 154 57L187 63V159Q130 189 12 159Z',
        v(61,153,[colors[0],'#ffffffce',colors[2]]));
      draw('M82 44L88 95H116L120 44Z',v(47,72,[colors[4],colors[2],colors[1]]));
      const level=96-(tier-1)*3;
      place(0,level,1,0,()=>{
        draw('M12 2Q48 -16 99 -4Q146 8 185 -12V113H11Z',
          v(-9,184-level,[colors[1],colors[2],colors[3],colors[4],colors[5]]));
        draw('M14 1Q63 23 102 10T184 -5Q139 4 95 -5Q51 -17 14 1Z',v(-9,19,[colors[0],colors[1],colors[2]]));
        line('M19 2Q63 -12 99 -4Q146 8 184 -11',colors[0],3);
      });
      draw('M30 109Q45 168 100 169Q155 168 170 109Q164 172 100 193Q36 172 30 109Z',
        v(112,188,[colors[2],colors[3],colors[5],colors[1]]));
      draw('M16 154L103 56L138 61L33 179Z M54 176L162 70L171 82L73 183Z','#fff3');
      if (tier===3) {
        draw('M32 93L58 99L69 154L43 156Z M167 93L142 99L132 154L159 156Z M69 154L78 183L44 157Z M132 154L122 183L157 157Z','#ffffff5c');
        line('M33 92L58 99L69 154L77 182M167 92L142 99L132 154L123 182','#dcffffc9',3);
      }
      line(bottle,colors[1],15); line(bottle,colors[3],8);
      both(()=>{
        for (const [x,y,r] of [[52,121,4],[75,147,2.7],[62,107,2.8],[72,91,3.8],[90,159,3]]) {
          dot(x,y,r,colors[0]+'5e',colors[1],1.2);
          dot(x-1,y-1,r*.5,'#fff');
        }
      });
      line(tier===2?'M39 111Q39 84 61 79':'M47 113Q51 91 73 80','#fff',8);
      oval(52,99,5,9,'#fff',null,0,.61);
      line('M144 142Q141 151 123 161',colors[1],4);
      glow(93,117,48,colors[1]);
      star(97,121,38,.061,colors[4]);
      shine(76,110,12);
    });
    line(bottle,ink,5);

    if (tier>=4) {
      both(()=>{
        const shape=tier===5?'M100 191Q53 178 36 164Q11 144 18 109C33 149 43 122 55 152Q62 167 100 170Z':
          'M100 188Q52 186 34 159Q23 145 22 128Q34 137 52 140Q65 142 70 153Q71 162 61 162Q72 172 100 173Z';
        draw(shape,v(124,190,gold),ink,4);
        line('M29 142Q39 158 59 166M69 171L91 177','#fff2a9',3);
        if (tier===5) jewel(40,151,9,colors,-.8);
        else bead(59,153,6,colors);
      });
      jewel(100,175,15,colors);
    }
    if (tier===2) {
      both(()=>{
        draw('M101 184Q43 161 29 126Q43 135 58 136Q55 141 60 146L68 143Q67 161 101 178Z',
          v(129,182,['#ffff8e','#aaff2f','#1ea236']),pine,3);
        line('M44 138Q53 153 82 169','#fff5a5',2.4);
      });
      bead(100,180,8);
    }

    // Stopper, collar and the little numbered brass tag.
    if (tier<4) {
      draw('M72 17Q101 9 128 17L121 45H79Z',h(74,127,['#a84617','#ffce7c','#e99244','#b25225','#722637']),ink,4);
      oval(100,17,28,8,v(10,24,['#fff5bd','#ffb150']),ink,4);
      line('M83 27L84 32M110 25L109 34M118 25L117 29','#9c4021',2);
      line('M82 15Q93 11 104 13','#fffee4');
    } else if (tier===4) {
      draw('M79 40L69 22L84 8H116L131 22L121 40Z',v(8,40,colors),ink,4);
      draw('M83 10L96 14L78 22L72 22Z M101 15L115 11L124 21L119 23Z M78 23L91 22L96 38Z','#fff9c187');
      line('M73 22H126M85 11L77 21L84 33','#ffedff',3);
    } else {
      draw('M69 43L54 10L81 24L100 7L119 24L146 10L131 43Z',v(7,43,gold),ink,4);
      both(()=>bead(55,12,6));
      jewel(100,24,14,['#fff495','#ff7b03','#ce1416']);
      line('M66 22L77 28M133 23L126 27','#fffac2',3.3);
    }
    draw('M68 33Q100 27 132 33Q140 43 133 55Q100 65 67 55Q60 43 68 33Z',v(31,60,trim),ink,4.5);
    draw('M68 37Q100 30 132 37L134 45Q102 51 66 45Z',h(65,137,tier===1?silver:brass));
    line('M70 36Q92 31 131 36M69 49Q99 56 131 49',trim[0],3);
    if(tier>=3) jewel(100,49,tier===5?16:13,colors);
    const cord='M130 45Q152 41 157 63';
    line(cord,rim,7); line(cord,'#ffde68',3);
    place(157,78,1,.18,()=>{
      dot(0,0,21,v(-20,20,gold),ink,4);
      dot(0,0,16,v(-17,17,['#852423','#43192d']),'#fff4a3',2.4);
      const glyphs=['M0 -8V8M-4 -8H4M-4 8H4','M-5 -8V8M5 -8V8',
        'M-8 -8V8M0 -8V8M8 -8V8','M-9 -8V8M-2 -8L4 8L11 -8','M-8 -8L0 8L8 -8'];
      line(glyphs[tier-1],'#fff8be',4.4);
    });
    shine(43,100,11,colors[1]);
    shine(tier===5?67:76,32,10);
  }
  function leaf(x,y,s,rot=0) {
    place(x,y,s,rot,()=>{
      draw('M0 0Q-8 -19 -43 -13Q-71 -9 -77 -42Q-43 -70 -10 -43Q4 -32 0 0Z',
        linear(-32,-60,-56,-10,['#ffffa7','#bee725','#80d214','#2c8e19','#12522b']),pine,4);
      draw('M-66 -40Q-38 -43 -5 -13Q-8 -38 -31 -44Q-24 -40 -22 -34Q-42 -50 -66 -40','#dffd59');
      line('M-62 -38Q-23 -34 -6 -10','#4d8313',3.5);
      line('M-60 -40Q-23 -36 -8 -13M-28 -29Q-31 -36 -36 -38M-41 -34L-53 -29','#efff70',2.4);
      line('M-42 -50L-33 -49','#fff',4.3);
    });
  }
  function dew(x,y,r) {
    dot(x,y,r,v(y-r,y+r,['#669917','#8fc931','#f7ffff']),'#3a771e',1.7);
    dot(x-r*.18,y-r*.27,r*.54,'#fff');
    dot(x+r*.47,y+r*.04,r*.17,'#fff');
  }
  function flower(x,y,s) {
    place(x,y,s,0,()=>{
      const d='M0 -13C3 -25 22 -17 12 -4C29 -5 25 16 9 10C14 26 -8 29 -7 11C-22 21 -30 0 -13 -3C-26 -13 -9 -28 0 -13Z';
      draw(d,radial(-7,-14,37,cream),'#87501e',2.5);
      bead(0,0,7);
      line('M-14 -9Q-16 -13 -11 -14M7 -14Q11 -15 11 -11','#fff',3);
    });
  }

  function mossEgg() {
    leaf(103,52,.83,-.09);
    place(100,0,1,0,()=>{
      c.scale(-1,1);
      leaf(-1,54,.76,.16);
    });
    dew(56,25,8);
    line('M103 63Q102 45 90 37',pine,9);
    line('M104 62Q101 45 89 37','#a4e327',4);
    const shell='M100 43C132 43 165 103 161 139C158 198 42 198 39 139C35 103 68 43 100 43Z';
    draw(shell,radial(80,74,113,['#ffffed','#fff5ac','#d7ed5c','#69bf30','#127d41']),pine,5);
    inside(shell,()=>{
      for (const [x,y,r,a] of [[55,100,18,.3],[97,69,12,.44],[148,88,20,-.42],[112,113,10,.13],[78,125,17,-.4],[75,86,6,.22],[129,86,4,.4],[95,143,8,0],[131,140,22,.36]]) {
        oval(x,y+2.5,r*.86,r,'#fffba2bc',null,0,a);
        oval(x,y,r*.85,r,radial(88,81,69,['#c2f531','#7ecc21','#209447']),null,0,a);
      }
      draw('M45 117Q49 64 105 47Q140 45 164 133Q145 55 109 45Q71 34 43 84Z','#ffffe7');
      draw('M40 123Q49 160 93 142Q129 132 166 100V181H39Z','#39532535');
      oval(78,74,11,22,'#fff9',null,0,.78);
      oval(75,72,6,13,'#fff',null,0,.78);
      dot(62,90,5,'#fff');
      line('M142 94Q151 112 150 124','#f4ff74',4);
    });
    line(shell,pine,5);
    both(()=>{
      leaf(74,171,.82,.48);
      leaf(74,179,.75,-.38);
      draw('M103 190Q55 189 41 151Q61 162 74 155Q89 153 103 167Z',v(151,190,gold),ink,3.7);
      line('M50 158Q64 176 85 178','#fff69a',3);
    });
    flower(57,143,.97);
    flower(147,152,.78);
    dew(157,121,5.3);
    bead(100,172,19);
    bead(100,172,14,['#f6ffa6','#b7f32d','#27a32e','#089755','#e2ff47'],pine);
    shine(94,162,11);
  }

  function fireflyEgg() {
    both(()=>{
      // The antennae end in the same soft gold as the hatchling.
      const wire='M87 60C83 12 39 5 50 31';
      line(wire,bronze,8); line(wire,'#ffbd10',4); line('M57 18Q66 18 74 29','#fff8a9',2);
      bead(50,31,9);
      for (const [x,y,s,a] of [[65,148,.63,-.91],[63,132,.74,-.46],[65,125,1,-.05]]) {
        place(x,y,s,a,()=>{
          draw('M-1 -3Q-50 -8 -52 -62C-51 -91 0 -70 7 -33Z',
            v(-74,-3,['#ecffff','#76fdf1','#13d5eb','#116db5','#124e9a']),'#174866',4.5);
          draw('M-49 -59Q-44 -73 -21 -60Q-36 -64 -36 -42Z M-27 -31L-3 -39L-8 -19Z','#bbff62a6');
          line('M-43 -62Q-32 -31 -3 -13M-26 -29L-25 -49M-34 -42L-45 -47','#fbffbf',2.5);
          line('M-44 -62Q-39 -70 -26 -65','#fff',4);
          dot(-36,-27,2.4,'#fff');
        });
      }
    });
    const d='M100 29C134 29 165 103 159 139C149 194 51 194 41 139C35 103 66 29 100 29Z';
    draw(d,radial(85,71,105,['#86efff','#3484f5','#3236c8','#3b198c','#f16eff']),grape,5);
    inside(d,()=>{
      draw('M34 98Q52 61 116 41L123 43Q64 74 34 121Z M48 156Q76 105 144 75L160 97Q95 106 63 169Z','#71deff45');
      draw('M34 137Q68 191 160 110Q129 185 52 183Z','#fc86ff45');
      line('M43 111Q47 144 100 158Q145 144 156 108M60 70Q74 47 92 39','#95c3ff',4);
      for (const [x,y,r] of [[78,66,3],[114,57,2],[136,126,3],[68,128,2],[51,109,2],[82,136,2],[143,97,3],[126,78,1.5],[93,53,2]]) {
        dot(x,y,r,'#ffffd4');
      }
      line('M63 80Q67 65 82 55','#fff',6);
      dot(60,91,4,'#fff');
      glow(98,101,48,'#d5e9ff');
      star(100,102,38,.04,'#722153');
      shine(116,62,11,'#c9fcff');
      shine(71,93,12,'#f4f6ff');
    });
    both(()=>{
      draw('M100 187Q42 182 33 127Q42 134 58 135Q79 136 76 152Q65 161 61 148Q66 166 100 163Z',v(129,187,gold),ink,3.8);
      line('M41 136Q51 141 65 140Q73 141 71 148M53 157Q62 169 88 174','#fff9b7',3.5);
    });
    jewel(100,169,19,teal);
    shine(114,168,9);
  }
  function mail() {
    both(()=>{
      draw('M63 56Q36 52 10 19Q3 43 18 64L8 58Q6 78 25 92L13 90Q18 108 47 120L67 92Z',
        linear(15,41,42,109,['#fffce3','#fff','#f9dd9a','#f1a25a','#e87434']),ink,5);
      draw('M13 35Q29 57 52 63L44 82Q19 67 13 35M13 68Q27 83 42 86L41 99Q16 82 13 68','#fffbeb');
      line('M14 58Q26 75 48 79 M23 91L37 99','#d97a3a',3.4);
      line('M13 30Q17 55 33 68','#fff',4);
    });
    const outer='M34 75Q34 60 46 60H154Q166 60 166 75V158Q166 172 153 172H47Q34 172 34 158Z';
    draw(outer,h(34,166,brass),ink,5.5);
    draw('M42 79H158V158L148 165H52L42 158Z',v(79,164,['#fb9327','#ffce56','#fff39b','#ffc026']),bronze,2.7);
    draw('M42 157L99 113L158 157Q156 165 150 165H48Q42 164 42 157Z',v(119,167,['#feb836','#fff8b0','#ffc323']),bronze,3);
    draw('M38 67Q38 62 47 62H153Q162 62 162 68V82L110 128Q100 134 90 128L38 82Z',v(66,129,['#fffddb','#ffed91','#ffbd30','#cf5508']),bronze,4);
    line('M42 75L95 117Q100 120 105 117L158 75 M48 68H151','#fff7c3',4);
    draw('M49 72L75 92V72Z M151 72L125 92V72Z','#ffaa0c');
    dot(100,123,26,v(103,147,scarlet),'#8d2340',4);
    dot(100,119,23,v(92,137,scarlet),'#aa2439',3);
    dot(100,119,19,null,'#ffb16b',2);
    star(100,118,16,0,'#ab2636');
    line(outer,ink,5);
    shine(49,65,14); shine(147,152,9);
  }

  function chat() {
    const back='M86 87C122 61 193 76 191 123Q191 146 169 160L177 184Q154 183 140 169C109 176 77 164 70 145Q58 115 86 87Z';
    draw(back,v(77,178,['#fff990','#ffcf25','#ff9227','#d54720']),ink,5.5);
    line('M149 87Q185 93 184 122M111 162Q134 166 145 160L165 173','#ffea71',4);
    line('M158 94Q167 97 171 104','#fff',6);
    const bubble='M82 17C39 17 8 42 8 78Q8 114 42 127L29 158Q54 156 72 136C118 141 161 118 161 78Q161 17 82 17Z';
    draw(bubble,v(18,147,['#d8fff6','#76feea','#23e1db','#13bcd5','#246c9a']),'#293454',5.5);
    draw('M16 74Q29 93 78 88Q135 83 152 55Q147 17 73 22Q27 25 16 74',
      v(22,89,['#f2fffcc7','#affffa20','#fff5']));
    line('M17 76Q17 29 80 25Q137 23 149 59 M43 146Q55 142 68 126Q139 134 151 89','#ccfff5',4.5);
    line('M27 55Q33 42 49 37','#fff',8); dot(60,33,3.3,'#fff');
    for (const x of [46,84,122]) {
      dot(x,79,14,'#fff7c7');
      dot(x,76,13,v(62,88,['#391d39','#192645','#074479']),'#102443',2);
      oval(x-4,71,4,3,'#7bcced',null,0,-.52);
    }
    shine(138,35,13,'#dafafa');
    line('M144 146Q164 139 170 125','#fff9b7',5);
  }

  function gift() {
    // Painted sides of the parcel, a separate lid, and a folded satin bow.
    const red=['#ff9a60','#ff5260','#d8173e','#a00531'];
    draw('M24 83L101 105L176 83V156L101 190L24 156Z',v(89,188,red),ink,6);
    draw('M102 111L173 87V154L102 186Z',h(102,173,['#961432','#c51141','#ff5444']));
    draw('M27 96L100 130L174 96V116L100 148L27 117Z','#771641a9');
    both(()=>{
      draw('M50 106L76 114V176L50 165Z',h(51,76,brass),ink,3.4);
      line('M55 132V162L70 169','#fff888',3.5);
      line('M29 153L46 159 M80 174L95 180','#ff8380',3);
      draw('M33 128L39 135L44 132L39 145Z M84 145L90 154L96 153L90 165Z','#ffc25ead');
    });
    draw('M13 67L100 38L187 67V106L100 140L13 106Z',v(70,138,red),ink,5.6);
    draw('M102 101L185 68V104L102 136Z',h(101,184,['#780e32','#bc0f40','#ff585e']));
    draw('M13 67L100 38L187 67L100 101Z',v(46,102,['#ffbb6c','#ff7140','#ff3356']),ink,3.7);
    both(()=>{
      draw('M41 76L132 44L154 54L69 89V126L41 115Z',v(52,124,gold),bronze,3.2);
      draw('M43 81L67 90V122L43 113Z',h(43,67,brass));
      line('M47 86V110L64 117M19 74L36 80M75 96L96 104','#fff7a0',3);
      draw('M97 62Q47 83 36 59C26 34 47 9 63 11Q82 12 100 50Z',linear(45,20,69,73,gold),ink,4.5);
      draw('M94 58Q54 73 47 55C42 44 68 45 94 58Z',v(44,66,['#652029','#b84213','#ff9b0e']),bronze,3);
      draw('M51 41Q53 23 68 21Q78 28 93 53Q67 35 51 41Z',linear(64,25,51,47,['#fff6b0','#ffcc28','#fff9b1']));
      line('M42 37Q47 23 59 20M48 63Q63 70 81 63','#fff7ad',4.5);
      draw('M98 54Q74 58 62 77Q75 75 83 87L105 66Z',h(64,102,brass),bronze,2.7);
    });
    bead(100,56,19);
    jewel(100,57,13,teal);
    shine(58,18,12); shine(161,87,15); shine(50,147,9);
  }
  function shop() {
    const wood=['#9e3b20','#e88036','#ffc060','#ff962e','#8a3021'];
    // Lit counter, timber frame and a short velvet cloth on the sill.
    draw('M23 64H177V170Q177 185 165 185H35Q23 185 23 170Z',v(65,180,wood),ink,5.5);
    draw('M38 80H162V157H38Z',radial(90,149,63,['#fff992','#ffa516','#cf5720','#642139']),ink,4);
    both(()=>{
      draw('M28 143H50V181H28Z',h(28,50,wood),ink,3.3);
      line('M36 150V176','#ffdf78',3);
      draw('M28 91H43V144H28Z',h(28,43,wood),ink,3);
      line('M35 100V129','#ffe193',3);
      dot(36,165,4,'#b44e1d');
    });
    for (const [x,y] of [[71,130],[70,121],[70,112],[97,130],[128,130],[129,121]]) {
      draw('M'+(x-16)+' '+(y-4)+'h32v9q-16 8 -32 0Z',h(x-16,x+16,brass),bronze,2);
      oval(x,y-4,16,4,'#ffde3f',bronze,1.9);
      line('M'+(x-10)+' '+(y-5)+'h12','#fffebf',2.7);
    }
    draw('M21 135H179Q185 135 185 143Q185 152 179 152H21Q15 152 15 143Q15 135 21 135Z',
      v(136,152,['#fff08b','#f99537','#bc4625']),ink,4.4);
    draw('M58 135H142V168L100 190L58 168Z',v(135,190,scarlet),ink,4.2);
    line('M63 138H137 M64 152V164L100 183L136 164V152','#ffd758',3.5);
    star(100,156,19,0,ink);

    // The five scallops are separate so the cream returns catch the light.
    draw('M12 71Q36 40 38 23H162Q164 40 188 71Z',v(25,73,scarlet),ink,5);
    for (let i=0;i<5;i++) {
      const x=10+i*36, top=39+i*24.4;
      const canvasStripe=i%2?['#ffcd90','#fffde7','#fff4ce','#ffcf9d']:['#bd2143','#ff5760','#ff8553','#ff3850'];
      draw('M'+top+' 25L'+x+' 73H'+(x+36)+'L'+(top+24.4)+' 25Z',v(26,75,canvasStripe));
      place(x,72,1,0,()=>{
        draw('M0 0H36V9Q36 28 18 28Q0 28 0 9Z',v(0,28,i%2?cream:scarlet),ink,3.4);
        line('M3 1H32 M6 6Q6 18 13 20',i%2?'#fff':'#ffc286',3.2);
      });
    }
    line('M10 72L39 25H161L190 72',ink,5);
    draw('M35 18Q100 14 165 18Q173 24 165 32H35Q27 24 35 18Z',v(17,33,wood),ink,4);
    both(()=>bead(36,24,11));
    star(100,28,22,.04,ink);
    shine(135,113,12); shine(52,46,9);
  }

  function eye(x,y,s,iris) {
    place(x,y,s,0,()=>{
      oval(0,0,10,14,v(-11,14,['#421b3c','#451a27',iris]),'#3d1c29',2.5);
      oval(.5,-3,8,9,'#29162a');
      oval(-3,-6,4,4.5,'#fff');
      dot(4,-1,2,'#fff');
      oval(0,9,4.4,2.2,'#ffeaac');
    });
  }
  function smile(x,y,s) {
    place(x,y,s,0,()=>{
      draw('M-12 -3Q0 2 12 -3Q11 13 0 14Q-10 13 -12 -3Z',
        v(-3,12,['#4b1920','#a72239','#fc5766']),ink,2.5);
      draw('M-8 6Q1 1 8 7Q0 18 -8 6Z','#ff8b90');
      line('M-5 7L-2 6','#ffcec1',1.7);
    });
  }
  function portrait(mage) {
    const hair=mage?['#ffdaff','#e490ff','#a55ae2','#613268']:['#ffc884','#d16b33','#a73d22','#702339'];
    const hairline=mage?grape:ink;
    const coat=mage?['#fb9eff','#9a3bea','#580994','#aa60fe']:['#d1f859','#63c52a','#117a48','#0b4243'];
    const iris=mage?'#9354f2':'#ff8702';
    // Silhouette and collar.
    draw('M38 144C13 127 26 97 30 82C35 25 163 25 168 88Q182 105 176 125Q169 157 136 147Z',
      v(69,154,hair),hairline,7);
    draw('M43 183Q44 140 100 140Q156 140 157 183Q102 191 43 183Z',v(141,183,coat),hairline,6);
    both(()=>{
      draw('M61 148L82 143L99 175Q78 158 56 162Z',v(144,173,gold),ink,3.5);
      dot(40,110,13,'#ffb586',ink,4);
    });
    jewel(100,170,10);

    // Round cheeks and oversized eyes.
    oval(100,99,59,55,v(53,156,['#ec9054','#ffda9e','#fff0c9','#ffbb8f']),ink,5);
    both(()=>{
      oval(63,124,12,6,'#ff8183aa');
      line('M59 124L61 121M65 124L67 121','#ffd4b2',2);
    });
    eye(76,108,1.08,iris); eye(124,108,1.08,iris);
    smile(100,124,.91);
    draw('M32 103Q24 40 97 39Q168 22 167 99L159 117Q140 101 148 80Q137 91 125 91L126 75Q113 89 86 95Q93 86 94 68Q77 93 60 96L59 85Q58 109 41 118Z',
      v(47,115,hair),hairline,4.5);
    draw('M41 99Q40 76 64 64Q46 83 41 99M67 86Q77 65 87 62Q83 75 67 86M98 87L105 63L119 65Q109 83 98 87','#fff1b088');
    if (mage) {
      draw('M30 55L56 44Q69 -3 107 10Q143 18 157 9Q164 41 141 43L170 55Q190 62 170 72Q112 55 35 76Q10 74 30 55Z',
        v(7,82,coat),hairline,6);
      draw('M52 58L60 41Q99 25 142 40L149 53Q94 45 52 58Z',v(37,57,gold),ink,3);
      line('M34 69Q100 48 172 65','#ffc549',3);
      star(144,49,23,.2,ink);
      shine(92,25,10);
    } else {
      draw('M29 70Q12 43 68 21C95 6 145 9 155 40Q161 57 151 69Q99 39 29 70Z',
        v(15,70,coat),pine,6);
      draw('M28 65Q91 37 146 56L150 72Q96 53 31 81Z',v(48,79,coat),pine,5);
      line('M36 72Q76 49 141 61','#d3f35f',4);
      line('M59 37Q80 23 102 25','#e7ffb0',6);
      flower(52,55,1.05);
    }
  }
  function friends() {
    place(134,73,.681,.19,()=>place(-100,-100,1,0,()=>portrait(true)));
    place(65,126,.745,-.09,()=>place(-100,-100,1,0,()=>portrait(false)));
  }
  function shopkeeper() {
    const russet=['#ffed9e','#ffb34e','#ff7a1b','#de491a','#8a2533'];
    const leather=['#ffcb77','#ca632a','#8c3421','#552036'];
    const spruce=['#ffff95','#7ceeb2','#12b595','#0e716f','#12445b'];
    const seam='#54202b';
    // A curled, cream-tipped tail tucked behind the satchel.
    const tail='M74 143C35 161 41 123 12 114Q16 125 6 143L12 140C0 179 48 195 83 168Z';
    draw(tail,radial(44,148,49,russet),seam,3.2);
    inside(tail,()=>{
      draw('M7 149Q28 190 60 169Q36 179 32 160Q44 174 61 160L73 179L38 186L4 173Z','#b13c20');
      draw('M4 103L43 123Q39 139 44 146Q31 144 30 154L28 148Q13 145 12 169L4 161Z',v(112,164,fur));
      draw('M11 137Q16 129 16 120Q29 126 34 140Q28 132 21 132Q22 137 26 141Q17 139 15 144L17 138Z','#fff9d9');
      line('M17 154Q24 148 33 158M28 172Q39 178 52 176','#ffc268',1.8);
    });
    line(tail,seam,3.2);

    // Boots, short coat and pouch.
    for (const [x,y,s,a] of [[81,176,1,.09],[126,175,.9,-.11]]) {
      place(x,y,s,a,()=>{
        draw('M-14 -13L10 -15L11 -2Q24 -2 22 13Q21 19 -13 16Q-21 14 -14 -13Z',
          v(-13,16,leather),seam,3);
        draw('M-17 7Q7 14 21 7Q26 17 13 17H-12Q-19 17 -17 7Z',v(7,17,leather),seam,2.2);
        draw('M-18 -13H13L11 -5Q-3 0 -16 -4Z',h(-16,13,brass),seam,2.4);
        line('M-10 0H4M-9 4L2 5','#fdbb69',1.6);
        oval(11,3,6,2,'#ffac69',null,0,.25);
      });
    }
    draw('M77 112Q53 155 56 166Q90 180 146 166Q141 126 118 105Z',v(113,173,spruce),ink,3.3);
    line('M61 161Q84 172 101 166L103 129 M103 156L112 171','#ffc14e',3.4);
    line('M70 125L105 151M81 119L58 158',seam,9);
    line('M70 125L105 151M81 119L58 158','#c15629',5);
    draw('M47 137Q58 132 75 136L71 162Q66 168 45 161Q39 156 47 137Z',v(136,166,leather),seam,3);
    draw('M45 137Q67 133 76 139L70 148Q54 154 42 145Z',v(136,151,leather),seam,2);
    line('M47 145L66 147','#ffb15f',1.7);
    bead(56,150,4.2);
    // Scarf knot with a pair of streaming tails.
    draw('M87 124C66 124 55 141 25 118L35 114L27 104C56 103 56 121 90 109Z',v(104,130,scarlet),seam,3);
    draw('M83 116Q56 115 43 134L53 135L49 145Q60 144 82 122Z',v(118,144,scarlet),seam,2.5);
    line('M36 109Q46 109 49 117 M50 131L62 125','#ffca77',1.8);
    draw('M68 110Q86 137 131 123L138 109Q80 95 68 110Z',v(109,130,scarlet),seam,3);
    line('M82 119Q100 127 117 123','#ffa85f',2.3);

    // Fennec ears. The tufts continue across the seam into the cheeks.
    function ear() {
      draw('M12 42C-10 41 -25 -4 -19 -15Q-12 -24 4 -14Q36 -2 39 29Z',
        linear(-16,-16,23,33,russet),seam,3.5);
      draw('M10 34Q-17 16 -14 -12Q15 -9 28 24Z',
        linear(-9,-12,14,30,['#9d312d','#fc746a','#ffb989','#fff1b2']),'#873027',2);
      draw('M-10 1Q-5 3 -1 7L-2 0Q8 4 11 16L19 11Q18 28 29 24L8 33Q-2 24 -10 1Z',
        v(-1,31,fur),'#c0613c',1.4);
      line('M-13 -16Q-4 -18 9 -9','#ffedac',2.7);
    }
    place(46,31,1,.01,ear);
    place(148,26,1,-.19,()=>{ c.scale(-1,1); ear(); });

    const head='M55 52Q73 19 120 33Q151 41 153 69L164 63Q164 75 159 80L169 76Q169 89 158 93L164 95C153 111 127 119 101 119C77 120 49 112 34 96L43 95Q29 90 28 77L41 81Q35 75 35 68L45 72Q46 60 55 52Z';
    draw(head,radial(99,46,78,russet),ink,3.5);
    inside(head,()=>{
      // Short strokes mark the warm fur above the cream mask.
      draw('M42 70Q74 37 103 59Q125 44 151 59Q141 21 85 22Z','#a541297c');
      draw('M28 71Q34 79 52 83Q49 79 51 75Q66 85 72 90L72 86Q81 95 90 94Q101 88 111 88Q119 88 125 93Q139 91 145 82L144 88Q164 81 171 68V122H25Z',
        v(80,120,fur));
      draw('M39 87Q53 100 70 96Q88 92 89 101Q116 116 151 98Q135 112 106 113Q68 113 39 87','#fff5da');
      draw('M58 65Q65 57 79 59Q73 68 58 65M147 63Q140 55 126 58Q132 65 147 63','#fff4b9');
      draw('M95 55Q107 62 113 77Q113 64 127 52Q118 55 114 57L116 53Q101 58 95 55','#ffe78c');
      line('M48 69L54 73M155 71L149 75','#ffc564',2);
      oval(64,91,13,6.5,'#ff867599'); oval(145,89,11,6,'#ff867599');
      for (const x of [58,63,68,139,144,149]) line('M'+x+' 92l2 -3','#ffdfaa',1.7);
    });
    line(head,ink,3.4);
    eye(83,79,1.17,'#ff8715');
    eye(131,77,1.1,'#ff8715');
    oval(109,95,17,10,'#fff9dc');
    smile(110,96,.98);
    draw('M98 93Q101 100 109 94Q116 99 121 92L116 88L106 88Z','#fff8d7');
    line('M98 94Q102 99 109 94Q116 99 121 93',ink,1.8);
    draw('M103 89Q103 85 110 85Q117 85 116 89Q110 96 103 89Z',v(85,93,['#843938','#381725']),seam,1.7);
    oval(108,87,2.2,1,'#ffd598');

    // A peaked cap with a winged post badge.
    place(90,33,1,-.08,()=>{
      const cap='M-39 12Q-57 -12 -26 -23Q-6 -31 24 -20Q49 -11 42 9Q8 0 -39 12Z';
      draw(cap,radial(-11,-21,45,spruce),ink,3.5);
      draw('M-35 5Q-34 -10 -15 -20Q-31 -3 -29 5ZM-12 -20Q5 -15 7 2H11Q8 -15 -12 -20','#fffcbd57');
      line('M-37 -7Q-28 -18 -14 -20','#fffece',3);
      dot(-18,-23,5,'#06756a',seam,2);
      dot(-19,-24,2,'#d2ffb0');
      draw('M-39 7Q7 -5 41 4L44 16Q0 7 -36 19Z',v(4,18,['#113650','#074864','#1a6d6d']),ink,3);
      line('M-36 11Q8 0 40 7M-34 16Q-4 8 24 12','#ffce43',2);
      draw('M-20 15Q16 6 49 14Q69 24 35 26Q1 28 -20 15Z',v(10,27,spruce),ink,3);
      line('M-13 16Q17 10 49 16','#ffdf64',2.7);
      line('M-4 19Q12 23 31 23','#91e5a5',1.9);
      bead(-32,14,5);
      bothCapWings();
      star(4,1,13,.09,ink);
      shine(10,-5,5);
    });
    function bothCapWings() {
      for(const side of [-1,1]) {
        place(4,1,1,0,()=>{
          c.scale(side,1);
          draw('M7 -3Q18 -3 26 -10Q27 -3 22 -1L24 1Q19 6 9 6Z',v(-9,6,cream),ink,1.9);
          line('M13 1L22 -2','#ffac37',1.4);
        });
      }
    }

    // The sleeve sits behind the parcel while the paws curl around it.
    draw('M130 125Q135 112 149 118Q164 122 172 146L147 156Z',v(116,151,spruce),ink,3);
    draw('M70 126Q74 116 83 120Q96 121 102 135L98 153Q67 152 70 126Z',
      radial(80,124,28,spruce),ink,3.2);
    line('M75 126Q78 121 83 124','#ebff9b',2.5);
    place(138,148,1,-.13,()=>{
      const paper=['#ffdf8c','#ffb553','#f8842a','#dd541b'];
      draw('M-37 -21L-20 -32H37V21L21 31H-37Z',h(-37,37,paper),seam,3.4);
      draw('M-36 -20H21V30H-36Z',v(-20,30,paper),seam,2);
      draw('M-36 -21L-20 -31H36L21 -21Z',v(-31,-20,['#fffdc6','#ffd574']),seam,2);
      draw('M-35 -18L-34 27L17 27L18 -17Z','#ffe6a04f');
      draw('M-32 -15H15L-8 5Z M-31 22L-8 5L13 22Z','#ffe490');
      line('M-33 -15L-9 5L16 -15M-31 23L-9 5L13 23','#b65723',1.2);
      const twine='M-9 30V-20L5 -31 M-36 4H21L36 -5';
      line(twine,'#a32223',6); line(twine,'#f53140',3.7);
      line('M-11 -18V-5M-29 3H-17M3 3H19L33 -5','#ff9a72',1.3);
      line('M-33 -18H-17M1 -18H17M17 21V25H1','#fff6c2',1.8);
      dot(-8,5,11,v(-6,15,scarlet),seam,2);
      star(-8,4,8,.16,'#c23018');
      shine(-13,-2,4);
    });
    draw('M85 130Q80 137 82 147L91 152L101 135Z',h(82,98,brass),seam,2.3);
    draw('M91 136Q94 130 100 136Q110 136 110 144Q114 150 106 154C100 161 84 157 86 145Z',
      radial(98,138,21,fur),seam,3);
    line('M95 148Q94 152 99 155 M101 146Q100 151 106 153','#bf6e40',1.8);
    line('M92 139Q94 135 98 138','#fff',2.1);
    draw('M169 134Q173 127 179 130C190 129 190 143 181 148Q174 151 171 147Q165 147 166 142Q163 137 169 134Z',
      radial(170,134,19,fur),seam,2.9);
    line('M168 141Q170 138 175 139M172 146Q172 143 177 144','#bd6542',1.7);
    line('M170 134L174 133','#fff',2.4);
    shine(21,70,7); shine(182,95,11);
    dot(187,83,2.4,'#fff395');
  }
  return {
    gold:coin, pollen:ticket, diamonds:diamond, sand:amber, stones:advance,
    mail, friends, chat, shop, gift, shopkeeper,
    egg01:mossEgg, egg02:fireflyEgg,
    xp1:()=>potion(1), xp2:()=>potion(2), xp3:()=>potion(3), xp4:()=>potion(4), xp5:()=>potion(5),
  };
}

// A tier seal drawn with paths keeps the digits legible on small icons and fontless builds.
async function buildVipCards(dir) {
  const source = await readFile(new URL('../web/vip-card.svg',import.meta.url),'utf8');
  const palette = [
    ['#44fff2','#088c99','#075663','#042e44'],
    ['#7defff','#1180ed','#163dab','#201658'],
    ['#ffc7ff','#a94ffa','#6927aa','#290954'],
    ['#ff95c8','#f42c7e','#a00b48','#510d2d'],
    ['#ffe966','#ff8b00','#c23209','#66101f'],
    ['#ffad75','#fb342e','#ab1318','#540e2d'],
  ];
  const digits = [
    'M-9 -10L1 -17V17M-7 17H10',
    'M-11 -9 C-11 -22 12 -21 11 -8 Q11 -2 3 4L-11 17H12',
    'M-10 -13 C2 -24 21 -11 3 -1 C21 3 10 26 -11 14M-3 -1H4',
    'M7 17V-17H4L-13 6H13',
    'M10 -16H-8L-10 -1 C15 -12 18 17 1 18Q-6 19 -11 13',
    'M9 -15Q-10 -24 -11 6 C-11 22 11 22 11 7 C11 -5 -4 -6 -10 4',
    'M-11 -17H11L-5 17',
  ];
  for (const [i,colors] of palette.entries()) for(const days of [1,3,7]) {
    const seal = `<g transform="translate(153 48)">
      <circle r="35" stroke="#541329" stroke-width="5" fill="url(#foil)"/>
      <circle r="28" fill="url(#sky)" stroke="#86351a" stroke-width="3"/>
      <path d="${digits[i]}" stroke="#611331" fill="none" stroke-linecap="round" stroke-width="13"/>
      <path d="${digits[i]}" stroke="#fff9bb" fill="none" stroke-linecap="round" stroke-width="8"/>
      <use href="#spark" transform="translate(25 -24) scale(.7)"/>
    </g>
    <g transform="translate(56 164)">
      <rect x="-49" y="-26" width="98" height="53" rx="12" fill="url(#gold)" stroke="#64240f" stroke-width="5"/>
      <g stroke="#631c20" fill="none" stroke-linecap="round" stroke-width="7">
        <path transform="translate(-23 0) scale(.9)" d="${digits[days-1]}"/>
        <path d="M5 -15H33M1 -3H37M19 -14Q19 9 2 17M20 -2Q24 11 36 17"/>
      </g>
    </g></svg>`;
    const svg = ['#00dbff','#0878e6','#2834a4','#251161']
      .reduce((s,color,k)=>s.replace(color,colors[k]),source)
      .replace('</svg>',seal).replace('viewBox=', 'width="512" height="512" viewBox=');
    const canvas=createCanvas(256,256);
    canvas.getContext('2d').drawImage(await loadImage(Buffer.from(svg)),0,0,256,256);
    await writeFile(path.join(dir,`vip-card-${i+1}-${days}.webp`),await canvas.encode('webp',95));
  }
}


export async function buildMarketArt(out) {
  const dir = path.join(out, 'market');
  const changed = (await stat(new URL(import.meta.url))).mtimeMs;
  await mkdir(dir, { recursive:true });
  await buildVipCards(dir);
  // Keep the same bottle in the bag, shop, mailbox and training panel.
  const potion=await loadImage(Buffer.from(potionIcon()));
  const bottle=createCanvas(potion.width,potion.height);
  bottle.getContext('2d').drawImage(potion,0,0);
  const file=path.join(dir,'training-potion.webp');
  const temp=file+'.'+process.pid+'.tmp';
  await writeFile(temp,await bottle.encode('webp',94));
  await rename(temp,file);
  // Reuse a single supersampled master for the whole set.
  const art = createCanvas(800,800);
  const brush = art.getContext('2d');
  for (const [name, paint] of Object.entries(marketStamps(art))) {
    const file = path.join(dir, name+'.webp');
    const previous = await stat(file).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    });
    if (previous && previous.mtimeMs >= changed) continue;
    brush.clearRect(0,0,200,200);
    brush.save();
    paint();
    brush.restore();
    const size = name === 'shopkeeper' ? 512 : 256;
    const canvas = createCanvas(size,size);
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(art,0,0,size,size);
    const temp = file + '.' + process.pid + '.tmp';
    await writeFile(temp, await canvas.encode('webp',94));
    await rename(temp,file);
  }
}
