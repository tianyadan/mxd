import { createCanvas, loadImage } from '@napi-rs/canvas';
import { mkdir, rename, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { brush } from './beasts-brush.mjs';
import { illustration } from './atlas-paint.mjs';

const poses = ['', 'move', 'attack', 'hit'];
const tau = 2 * Math.PI;

// The stage and characters share a few luminous materials. All effects are baked
// into the art at build time, including the glints at the edges of the feathers.
function studio(c) {
  const b = brush(c);
  function ramp(paint, colors) {
    colors.forEach((color, i) => paint.addColorStop(i/(colors.length-1), color));
    return paint;
  }
  function linear(x, y, u, v, ...colors) {
    return ramp(c.createLinearGradient(x,y,u,v), colors);
  }
  function glow(x,y,r,color,strength=1,ratio=1) {
    c.save();
    c.globalCompositeOperation = 'screen';
    c.globalAlpha *= strength;
    c.translate(x,y);
    c.scale(1,ratio);
    c.fillStyle = ramp(c.createRadialGradient(0,0,0,0,0,r), [color,color+'77',color+'2a',color+'08',color+'00']);
    c.fillRect(-r,-r,r*2,r*2);
    c.restore();
  }
  function flash(x,y,r,color='#ffcd65') {
    glow(x,y,r*2.4,color,.8);
    b.star(x,y,r,'#fffef5');
  }
  return { ...b, linear, glow, flash, c };
}

function crescent({p,line,gleam}) {
  p('M-64 -37C-56 15 49 30 66 -42C87 63 -56 78 -64 -37Z','gold',3);
  p('M-58 -14C-29 26 42 24 62 -15Q52 14 14 32Q-22 43 -58 -14Z','#ffff9b',0);
  line('M-55 -4Q-31 43 12 32','#fff4b1',2.5);
  gleam(48,7,11,-40);
}

// A fan of flight feathers with a gold stripe on each tip. The leading
// feather groups share an elbow so that the fan can open for the dive.
function owlWing(b,pose) {
  const { p,at,line,clip,oval,gem,star,flash,linear,orb } = b;
  const spread = pose === 'attack' ? 13 : pose === 'move' ? 7 : pose === 'hit' ? -9 : 0;
  function quill(x,y,length,width,a,tier,bright) {
    at(x,y,width,a,()=>{
      const d = p('M-3 -18C-44 -7 -33 43 -25 58L-22 49Q-19 84 5 124Q16 104 19 68L23 81C41 4 20 -15 -3 -18Z',
        tier ? 'night' : 'blue',2.8,'#180e44');
      clip(d,()=>{
        p('M1 -21L1 20Q-8 55 5 125Q-26 83 -29 30Z',linear(-17,8,3,122,
          '#271651','#53399b',bright?'#9985ff':'#4d6be8','#80ecff'),0);
        p('M-32 44Q-18 71 1 80L24 43L16 64L34 38L10 140L-20 117Z',linear(0,55,7,125,
          '#44199d','#8476f2','#72cbff','#edfaff'),0);
        p('M3 83L23 59L5 123L-9 99Z','#c8fbff68',0);
        p('M-28 60L2 84L26 48L20 64L2 97Z',bright?'#ffe495':'#dadfffa9',0);
        line('M-6 16Q-6 55 3 114','#d6dcff78',1.6);
        if (bright) star(0,62,10);
      });
    },length);
  }
  for(let i=0;i<6;i++) {
    const k=5-i;
    quill(110-19*i,-24+15*i,1.46-i*.093,1.14-i*.05,12-k*8-spread*.7,0,k%2===1);
  }
  for(let i=0;i<5;i++) quill(110-20*i,-44+12*i,.95-i*.053,1.04-i*.09,-44+i*10-spread,1,i%2===0);
  p('M-25 -9Q48 -135 108 -72L146 -96Q148 -51 117 -33L146 -32Q126 -4 98 -3Q97 16 70 21L77 31Q38 34 31 63L-28 34Z','night');
  p('M-12 22Q26 -25 74 -28Q126 -42 143 -79Q147 -27 89 -15Q38 -3 15 45Z','gold',3);
  p('M-27 -11Q23 -85 63 -91L129 -118Q105 -43 67 -43L49 -47Q35 -27 -9 6Z','gold',3.5);
  p('M7 -30L51 -78L112 -104L81 -67L54 -56Z','blue',2);
  p('M13 -18L33 -3L53 -9L35 28L13 41L-12 22Z','violet',3);
  gem(52,-52,25,'tide',28);
  orb(92,-72,6,'sun',1.7);
  oval(108,-24,4,3,'#fff6ba');
  flash(105,-97,9);
}

function owlHead(b,pose) {
  const { at,p,oval,line,clip,orb,gem,star,glow,flash,linear } = b;
  const hit=pose==='hit', cry=pose==='attack'||hit;
  // Face points left of centre. The near eye is larger and the mask
  // continues behind it into a pair of swept-back, horned ear tufts.
  p('M-132 8Q-151 -12 -161 -52L-135 -42Q-159 -63 -163 -140L-74 -93Q-8 -122 58 -96Q104 -119 154 -160Q151 -108 145 -98L174 -120Q169 -69 136 -34L160 -41Q157 3 130 34L165 46Q153 75 118 80L138 93Q95 117 56 106L17 127L-8 113L-48 126L-88 106L-123 111L-116 91Q-154 79 -163 39Z','night',5);
  for(const [x,y,s,a] of [[-91,-33,-.78,-7],[59,-35,1,0]]) at(x,y,s,a,()=>{
    p('M-19 -26Q26 -42 84 -110Q82 -86 71 -53L101 -69Q91 -30 39 8L-13 23Z','violet',3);
    p('M1 -20Q30 -27 73 -86Q63 -44 31 -21L76 -40L41 -6Z','ice',2);
    p('M14 45L74 25Q71 47 59 52L89 59L59 72L82 85L24 92Z','blue',2.7);
    line('M12 -31L35 -43L76 -100','#fff4ae',2.6);
    star(60,-49,8);
  },Math.abs(s));
  p('M-134 0Q-118 -77 -44 -23Q-1 -72 76 -55Q115 -43 104 -9L129 -12L111 19L144 14Q135 40 103 50L123 64L78 69L86 86Q58 92 28 88L21 101L-34 91L-60 108L-85 91L-119 95L-111 79Q-136 76 -144 53L-131 48L-153 29Z','snow',3);
  p('M-138 43L-124 50L-120 36L-97 58L-66 45L-39 74L-4 44L41 60L69 45L50 66L98 51L61 77Q0 77 -48 94Q-121 84 -138 43Z','#fffdf7',0);
  for (const [x,y,s,dir] of [[-93,7,.82,-1],[20,6,1.05,1]]) at(x,y,s*dir,0,()=>{
    const mask=p('M-51 19Q-6 -51 76 -38L61 -17L83 -27Q65 13 44 20L63 15Q25 60 -22 41Z','night',2);
    clip(mask,()=>{
      oval(2,0,39,41,'#100925');
      if (!hit) {
        oval(3,1,34,35,'#fff0a2');
        oval(-6*dir,-1,29,36,linear(0,-25,0,33,'#cf3e23','#ff9e00','#ffe327','#fffac6'),3,0,'#672150');
        oval(-10*dir,-3,16,26,'#200730');
        oval(-10*dir,-12,13,14,'#4f1846');
        oval(-16*dir,-6,9,9,'#fff');
        oval(5*dir,11,4.2,4.2,'#fff');
        star(13,22,6);
        glow(5,20,29,'#ffae14',.45);
      } else line('M-29 16Q14 -2 30 -15M-29 16Q10 13 31 20','#ffe1a2',6);
    });
    p('M-55 -20Q-24 -42 40 -51L111 -75Q91 -48 61 -33L89 -33Q49 -31 -8 0L-48 19Z','ivory',2.5);
    p('M-48 7L-20 -12Q40 -42 65 -40Q41 -35 -36 14Z','#c17a51',0);
    line('M-52 16Q20 -26 68 -31','#1d0e38',4);
    p('M12 56Q48 50 66 22L58 46L78 39L50 59Z','gold',1.6);
  },s);
  at(-44,49,.98,0,()=>{
    if(cry) {
      p('M-22 6L28 -2Q21 52 -8 53Q-20 45 -22 6Z','gold',3.5);
      p('M-21 8Q-20 29 -9 42Q7 37 20 10Z','#4a0e31',2);
      oval(-8,32,8,6,'pink',1);
    }
    p('M-27 -3Q-9 -37 26 -8Q11 4 -13 32Q-27 26 -27 -3Z','gold',3.2);
    p('M-13 30L-7 -18Q15 -15 22 -9Z','#8f282795',0);
    oval(-18,-6,8,3,'#fffadc',0,-42);
  });
  p('M-36 26L-73 -35L-114 -67L-72 -65L-124 -89L-50 -77L-27 -122L2 -75L78 -99L31 -68L65 -73L2 -36Z','gold',3.7);
  p('M-35 9L-70 -46L-34 -89L4 -48Z','violet',2.4);
  gem(-34,-36,25,'tide',5);
  orb(-80,-54,6,'ivory',1.5);
  orb(17,-53,6,'ivory',1.5);
  at(-29,-123,.93,-4,()=>crescent(b));
  glow(-33,-128,43,'#83f2ff',.52);
  star(-32,-129,21,'sun');
  flash(-72,-103,9);
  orb(113,70,12,'gold');
  gem(114,104,15,'tide',-4);
  flash(106,68,8);
}

function owl(b,pose) {
  const { p,at,line,oval,gem,star,orb,glow,flash }=b;
  const attack=pose==='attack', move=pose==='move', hit=pose==='hit';
  const dx=attack?-29:hit?24:move?-12:0, dy=attack?17:hit?8:move?-8:0;
  for(let i=0;i<5;i++) at(275,386,1,-92+16*i+(move?-8:hit?12:0),()=>{
    p('M0 0Q-56 94 18 169L17 151L41 166Q46 44 0 0Z',i%2?'night':'blue',3);
    p('M24 143Q8 100 -6 63L26 113L38 94Z','violet',2);
    star(24,125,8);
  },1.32-.09*i);
  const angle=attack?-77:move?-42:hit?21:-8;
  at(172+dx*.4,270+dy,move?-.74:-.86,-angle,()=>owlWing(b,pose),move?.9:1);
  function foot(x,y,a) {
    at(x,y,1,a,()=>{
      p('M-33 -77L40 -68L19 -1L-20 3Z','gold');
      p('M-43 -63L45 -66L29 -33L1 -23L-30 -33Z','night',3);
      line('M-30 -38L0 -29L34 -39','#fdd488',4);
      for(let j=0;j<3;j++) at(32-31*j,-1+j*2,.95,8-10*j,()=>{
        oval(0,-8,21,22,'gold',3.2);
        p('M10 -8Q-7 6 -13 25Q-34 18 -26 -6Q-11 -24 10 -8Z','ivory',3.6);
        line('M-21 -4Q-19 -9 -12 -10','#fff',2.8);
      });
    });
  }
  foot(190+(move?-26:0),attack?480:move?469:497,attack||move?22:-2);
  foot(342+(move?16:0),506,move?-12:hit?-9:0);
  p('M138 335Q129 185 271 194C443 193 437 380 383 439L387 458L333 447L325 468L279 462L263 478L223 450L207 462L180 444L145 454L152 430Q125 401 138 335Z','night',5);
  p('M152 323Q191 233 289 278L345 330L327 370L347 366L319 405L325 420L305 415L279 451L255 438L241 460L218 435L190 439L176 415L150 411L161 379L142 373Z','snow',3);
  for(let j=0;j<3;j++) at(363+4*j,359+25*j,1,-12,()=>{
    p('M-19 -5Q8 17 37 -10Q26 14 4 17Z','#8875d673',0);
    star(8,6,3.8,'#dcf2ff');
  });
  for(let i=0;i<5;i++) at(165+32*i,370+18*Math.sin(i*.9),.72,12-i*9,()=>{
    p('M-21 -12L4 9L22 -14L14 10L0 26Z','#b3addf',0);
    p('M-25 -17L3 4L16 -6L-1 13Z','#fff',0);
  });
  at(370+dx*.6,270+dy,move?.92:1,angle,()=>owlWing(b,pose));
  at(dx*.5,dy,1,0,()=>{
    p('M129 267Q236 306 354 251L390 274L347 319L313 317Q271 357 227 382L136 333Z','gold');
    p('M138 278Q220 311 364 273Q295 310 228 361L148 320Z','violet',2);
    for(const x of [164,189,238,270,302,335]) orb(x,320-23*Math.abs((x-213)/117),7,'sun',1.5);
    // The hour and minute hands point to the tips of the crescent.
    at(222,343,1,0,()=>{
      gem(0,61,16,'tide');
      oval(0,0,48,48,'gold',4);
      oval(0,0,36,36,'night',3);
      for(let i=0;i<12;i++) at(0,0,1,i*30,()=>line('M0 -29V-24','#ffe784',i%3?2:5));
      line('M-17 -13L0 0L17 -21','#ffda7b',4.3);
      orb(0,0,7,'tide',1.8);
      flash(-32,-28,10);
      if(attack) glow(0,0,89,'#88fff9',.7);
    });
  });
  at(251+dx,181+dy,.97,hit?14:attack?-10:move?-4:0,()=>owlHead(b,pose));
  if (attack) {
    for (const [x,y,s] of [[31,212,14],[473,225,10],[483,184,16],[398,348,9]]) flash(x,y,s,'#82fcff');
  }
  if (hit) for (const [x,y,s] of [[375,46,22],[427,88,13],[116,105,16]]) star(x,y,s,'sun',23);
}

function dragonWing(b,pose) {
  const { p,line,clip,at,oval,gem,linear,glow,flash } = b;
  const membrane=p('M-33 21Q-5 -139 99 -207L130 -216Q187 -189 229 -75L206 -94Q225 -41 220 -20L204 -40Q217 21 223 61Q146 -29 117 65Q90 16 20 68Z','red',5);
  clip(membrane,()=>{
    p('M-18 62Q-12 -81 120 -199Q184 -175 203 -7L182 -35L191 15Q155 -17 116 43Q91 8 44 28L50 5Z',
      linear(96,-169,124,48,'#820d39','#ef2b27','#ff7423','#ffdd67'),3,'#ab2337');
    p('M16 44L64 -50L55 -10Q100 -31 101 -120Q131 -89 123 -50Q142 -83 125 -152Q164 -111 158 -58L182 -85L173 -17L204 3L160 -7L112 50L86 29Z','#ffdd564f',0);
    glow(115,-19,101,'#ffc944',.65);
    for(let i=0;i<24;i++){
      const x=61+119*Math.sin(i*3.45), y=-18-87*Math.sin(i*1.7);
      oval(x,y,1+i%3,2+i%4,'#fff8a7a8',0,12);
    }
    p('M89 -192L114 -208Q169 -109 135 -32L134 -68L119 44L100 -25L91 -13L92 -67L60 -33Z','#93184263',0);
  });
  p('M108 -208Q153 -103 125 29L140 10L117 70L103 27L110 32Q122 -116 88 -170Z','bark',3);
  p('M109 -174Q129 -141 123 -14Q133 -126 109 -174Z','#ff9a38',0);
  p('M-33 18Q-4 -100 48 -156L14 -152L58 -186L71 -233L83 -212Q142 -230 160 -267L153 -216Q200 -169 231 -77Q206 -110 172 -119Q141 -168 116 -166Q74 -153 53 -88L35 -94L48 -63L33 5Z','coal',4);
  p('M-10 -30Q23 -142 109 -196Q181 -188 217 -101Q188 -139 160 -137Q122 -178 99 -164Q52 -146 40 -95L24 -106L40 -77Z','red',2.3);
  p('M34 -103Q51 -161 112 -191Q153 -176 175 -154Q120 -184 102 -174Z','#ffb542',0);
  p('M51 -149L51 -178L100 -233L148 -239L126 -194L143 -183L103 -176L80 -141L79 -159Z','gold',3.5);
  gem(96,-192,19,'red',28);
  flash(88,-207,8);
  line('M106 -216Q132 -226 156 -257','#ffdf82',2.6);
  if (pose==='attack') glow(112,-76,163,'#ff6130',.65);
}

function dragonHorn({p,line,clip,glow},near) {
  const outline=p('M-30 19Q-15 -28 20 -45Q76 -70 93 -128Q103 -70 81 -33L102 -45Q85 -5 61 9L63 35L9 57Z','coal',4);
  clip(outline,()=>{
    p('M-19 0Q10 -34 53 -55L65 -54L65 -66Q104 -104 93 -134Q89 -58 65 -31Q37 3 29 52Z','red',2);
    p('M-3 -2L36 -39L64 -47L67 -61L87 -80L70 -47L67 -25L51 -29L18 14Z','orange',1.4);
    p('M51 -58Q65 -31 91 -22L69 -19L61 -31L46 -28Z','#46203c',0);
    p('M-7 -31Q19 10 62 3L67 18Q13 17 -7 -31Z','bark',2.4);
    line('M-14 -6Q-3 30 50 26M31 -55L38 -34L24 -42','#ff9b42',3.2);
    glow(55,-38,43,'#fe5526',.47);
  });
  if(near) p('M16 39L68 26Q97 18 108 -6Q102 57 31 76Z','red',3);
}

function dragonHead(b,pose) {
  const { p,oval,at,clip,line,flame,gem,star,glow,flash,linear }=b;
  const hit=pose==='hit', roar=pose==='attack';
  at(-84,-59,-.82,15,()=>dragonHorn(b,false),.87);
  for(const [x,y,s,a] of [[48,1,1.38,6],[83,6,1.18,23],[79,17,1.12,55],[91,21,.93,77]]) flame(x,y,s,'orange',a);
  at(60,-67,1,6,()=>dragonHorn(b,true));
  p('M-134 18L-158 -14L-136 -8Q-134 -71 -75 -86Q15 -118 89 -49L148 -87Q155 -39 125 -14L171 -28Q164 0 133 26L172 39L113 56L131 71L77 80Q48 115 -35 116L-114 88Z','red',5,'#37132d');
  p('M69 -16L106 -48L143 -79L122 -29L149 -42Q132 -6 78 14Z','coal',3);
  p('M89 -16Q112 -21 130 -48L110 -15Z','#ffad66',0);
  p('M-140 7Q-135 -65 -51 -73Q24 -89 82 -46L127 -47Q111 -11 85 -2Q130 6 154 -7L123 30L145 37L91 54L104 71L55 74L-11 96L-126 47Z','coal',3.6);
  p('M51 32Q104 32 143 6L109 39L154 33L113 62L130 74Q94 79 60 93L5 68Z','red',3);
  p('M39 23L101 18L80 35L117 29L79 54L97 57L57 73L19 62Z','gold',2.6);
  line('M67 6Q84 9 111 -3M101 59L128 50','#ff9659',2.7);
  p('M96 47L109 45L96 54L74 54Z','#ffcd83ad',0);
  for(const [x,y,s,d] of [[-105,-7,.8,-1],[19,-4,1.13,1]]) at(x,y,d*s,0,()=>{
    const eye=p('M-41 9Q-3 -29 68 -39L56 -21Q40 21 6 25Q-29 25 -41 9Z','#200d29',4);
    if(hit) {
      line('M-24 15Q-5 2 37 -21M-24 15L20 10','#ffbf79',5);
    } else {
      clip(eye,()=>{
        oval(6,-7,39,29,linear(0,-28,0,23,'#ff6122','#ffc22f','#fff5ab'));
        oval(-3*d,-6,22,28,'orange',1.9);
        oval(-7*d,-1,6.7,24,'#220c28');
        oval(-14*d,-5,7,6,'#fff');
        star(11,9,5);
      });
      glow(6,3,53,'#ff6c19',.52);
    }
    p('M-51 -29L-31 -55L0 -47L45 -70L31 -50L87 -67Q67 -39 31 -27L-38 7Z','red',3);
    p('M-31 -22L8 -41L-5 -29L65 -52L38 -30L-25 -5Z','orange',1.5);
    line('M-15 31L15 30L41 19','#ff704d',2);
  },s);
  // Lower jaw pivots under the cheek. The fangs stay attached to the snout.
  if(roar||hit) p(roar
    ? 'M-136 41Q-119 87 -101 128L-43 129Q12 107 11 34Z'
    : 'M-139 44L-131 96L-66 111L6 89L9 35Z','#460e2c',3);
  at(17,40,1,roar?-26:hit?-13:2,()=>{
    p('M-162 8L-12 -24L20 3Q-10 67 -97 67Q-149 65 -162 8Z','sand',4);
    const jaw=p('M-159 4L-6 -10Q-6 37 -95 47Q-153 50 -159 4Z','#420e31',3.5);
    clip(jaw,()=>{
      oval(-99,53,57,32,'red',2,-10);
      oval(-105,36,24,5,'#ffab92bc',0,-14);
      if(roar) glow(-80,11,61,'#ff8837',.7);
    });
    if(roar||hit) for(let i=0;i<3;i++) at(-141+47*i,40-i*3,1,14-i*14,()=>p('M-9 -1L-5 -26L9 1Q2 5 -9 -1Z','ivory',2));
  });
  p('M-143 43L-146 54Q-58 75 24 36L-6 28L-91 20Z','#531330',0);
  for(let i=0;i<5;i++) at(-139+31*i,57-i*i,i===1||i===4?1.04:.78,-8+i*6,()=>{
    p('M-13 -2L14 -5Q10 17 -8 27Z','ivory',2.8);
  });
  p('M-134 13Q-85 -10 -43 8L-22 25Q-1 40 27 24Q22 46 -48 51Q-92 68 -149 55Q-173 53 -166 34Q-157 12 -134 13Z','red',3.5);
  p('M-155 30Q-139 13 -109 28Q-81 11 -55 26L-31 39Q-78 57 -128 52Q-152 52 -155 30Z','orange',2.2);
  for(const x of [-141,-92]) {
    oval(x,33,9,5,'#521027',0,x===-141?28:-30);
    oval(x-3,24,7,2.7,'#fffbc7d3');
  }
  p('M-86 22L-74 -10L-76 -26L-58 -8L-42 -30L-46 0L-28 18L-63 12Z','gold',2.7);
  // Thorn crown and the coal at its centre.
  at(0,-12,1,0,()=>{
    p('M-118 -71L-141 -122Q-108 -99 -85 -101L-103 -147L-59 -122L-29 -167L-10 -124L30 -132L13 -102L68 -132L54 -90L80 -88L23 -54L-41 -7L-68 -46Z','gold',4);
    p('M-117 -100L-73 -82L-81 -117L-50 -93L-31 -147L-21 -99L14 -124L-5 -81L48 -107L19 -68L-40 -26Z','coal',2);
    p('M-107 -82L-73 -65L-57 -96L-40 -53L-21 -108L-9 -78L37 -90L-4 -62L-43 -23Z','orange',2.2);
    gem(-41,-75,30,'red',6);
    flash(-53,-96,10);
    glow(-40,-67,44,'#ff480e',.5);
  });
  if(roar) {
    glow(-150,88,79,'#ff732b',.8);
    at(-78,93,1,-91,()=>flame(0,0,1.12,'orange',0));
    flash(-91,92,17);
  }
}

function dragonArm(b,pose) {
  const {p,at,line,gem,paw,glow}=b;
  p('M-27 -17Q5 -65 42 -35L75 -61L62 -7L94 -14L73 22L89 34L57 48Q50 102 -17 112L-64 70Z','coal',4.3);
  p('M-40 -21L-3 -27L27 -53L29 -38L68 -63L51 -6L76 -10L40 30L-5 19L-47 37Z','red',3.6);
  p('M19 -22L56 -45L39 -13L62 -22L19 10L7 5L-33 17Z','orange',2);
  line('M15 -20L-6 2L-2 17','#ffbb67',2.3);
  p('M-56 26Q19 11 58 50L67 95L36 84L3 106L-66 78Z','gold',4.2);
  p('M-56 40Q4 28 49 61L53 78L26 70L-5 92L-59 65Z','coal',2.6);
  gem(-3,66,19,'red',-6);
  at(-15,111,1.14,pose==='attack'?17:-6,()=>{
    paw(0,0,1,'bark','ivory');
    p('M-52 -14L-4 -42L39 -29L29 -7L2 -15L-25 1Z','red',3);
    line('M-36 -16L-3 -33L18 -27','#fdc666',3);
    if(pose==='attack') glow(-30,15,53,'#ff5c32',.5);
  });
}

function dragon(b,pose) {
  const { p,at,oval,paw,flame,line,glow,flash,star }=b;
  const hit=pose==='hit', attack=pose==='attack', move=pose==='move';
  const angle=attack?-14:move?-5:hit?15:4;
  // The flame-tipped tail and far wing move behind the shoulder.
  at(371,403,1,move?18:hit?-15:7,()=>{
    p('M-42 17C81 86 121 39 152 -67L182 -10L170 -7Q171 22 186 25L151 31Q153 56 149 65L126 57Q49 121 -48 83Z','coal',4);
    p('M-29 58Q83 108 149 -16L129 -22L163 -59L159 -10Q134 104 -29 74Z','red',3);
    flame(158,-14,1,'orange',12);
    glow(170,-65,59,'#ff640c',.47);
  });
  at(176,279,-.83,-angle,()=>dragonWing(b,pose),.89);
  at(351,279,1,angle,()=>dragonWing(b,pose));
  at(190+(move?-22:0),493-(move?27:0),.88,move?11:0,()=>paw(0,0,1.08,'bark','ivory'));
  oval(304,361,143,125,'coal',5);
  p('M146 350Q159 254 240 260C337 260 363 440 283 476Q241 499 172 444Z','bark',4.3);
  for(let i=0;i<3;i++) at(233,447-32*i,.82+i*.114,3,()=>{
    p('M-63 -16Q0 -2 84 -25L53 10L-9 25L-51 9Z','sand',2.5);
    line('M-46 -7L-12 10L58 -7','#ffd98d',2.5);
  });
  at(396+(move?15:0),428,1,3,()=>{
    p('M-60 -49Q-55 -139 21 -91L73 -119L65 -67L93 -73L69 -26L75 -1L55 0Q54 53 13 73L-43 70Z','red',4);
    p('M-35 -65L41 -43L63 -57L48 -17L57 30L-25 43Z','coal',3.5);
    line('M41 -21L28 -7L38 19L11 35','#ff7b23',4);
    paw(4,63,1.23,'bark','ivory');
    p('M-47 31Q-33 13 -8 10L29 19L55 49L30 42L12 47L-15 35Z','red',2.6);
    line('M-27 25L-5 17L25 29','#ffbd6b',3.6);
  });
  at(146,321,-.9,attack?37:move?13:hit?46:8,()=>dragonArm(b,pose),.91);
  p('M156 222Q211 231 297 194L396 207L372 260L418 258L364 300L373 320L310 341L286 394L256 383L221 425L188 385L166 390L126 313Z','red',4);
  p('M147 267L214 289L273 243L348 248L293 286L357 279L297 310L261 365L224 389L184 366Z','gold',3.2);
  p('M155 284Q208 308 281 273L253 300L308 280L270 339L223 395L166 339Z','coal',3);
  // Heart of the burnt tree, rimmed by living fire.
  flame(222,375,.84,'orange',-6);
  p('M222 319C182 274 150 324 200 355L222 374L256 341C288 302 246 281 222 319Z','orange',3);
  p('M221 334L203 313L186 320L222 362L255 317L243 309Z','sun',1);
  glow(223,334,96,'#ff691c',.81);
  flash(224,337,11);
  at(350,340,1,attack?36:hit?-36:move?-21:5,()=>dragonArm(b,pose));
  const dx=hit?34:attack?-10:move?-12:0;
  at(207+dx,197+(move?-9:attack?8:hit?-11:0),1,attack?-7:hit?14:move?-5:0,()=>dragonHead(b,pose));
  if(hit) for (const [x,y,s] of [[98,114,17],[132,64,24],[375,68,14]]) star(x,y,s,'sun',15);
}

// A shared frame, including within each stride, keeps the foothold and the
// apparent scale fixed when the combat renderer changes poses.
function renderBoss(paint,pose) {
  const width=656, height=600;
  const board=createCanvas(width*2,height*2);
  const ctx=board.getContext('2d');
  ctx.scale(2,2);
  ctx.translate(46,54);
  paint(studio(ctx),pose);
  const art=createCanvas(width,height);
  const c=art.getContext('2d');
  c.imageSmoothingQuality='high';
  c.drawImage(board,0,0,width,height);
  return art;
}

// Re-light the painted forest architecture with a gradient map. Retain some
// local colour in the stone and leaves so the stage still has a warm/cool split.
function grade(c,stops,strength) {
  const pixels=c.getImageData(0,0,c.canvas.width,c.canvas.height);
  const colors=stops.split(' ').map(hex=>[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)));
  const ramp=Array.from({length:256},(_,k)=>{
    const u=k/255*(colors.length-1), i=Math.min(colors.length-2,Math.floor(u));
    return colors[i].map((a,j)=>a+(u-i)*(colors[i+1][j]-a));
  });
  const d=pixels.data;
  for(let i=0;i<d.length;i+=4) {
    const l=(d[i]*.32+d[i+1]*.55+d[i+2]*.13)|0, tint=ramp[l];
    d[i]   +=(tint[0]-d[i])*strength;
    d[i+1] +=(tint[1]-d[i+1])*strength;
    d[i+2] +=(tint[2]-d[i+2])*strength;
  }
  c.putImageData(pixels,0,0);
}

function sceneBrush(canvas,sources,seed) {
  const a=illustration(canvas,seed);
  const {c}=a;
  c.imageSmoothingQuality='high';
  c.scale(canvas.width/1280,canvas.height/720);
  function tile(id,x,y,w,h,u=0,v=0,sw=1280,sh=720) {
    const img=sources[id], kx=img.width/1280, ky=img.height/720;
    c.drawImage(img,u*kx,v*ky,sw*kx,sh*ky,x,y,w,h);
  }
  function frame(draw) {
    for(const side of [1,-1]) a.at(side===1?0:1280,0,1,()=>draw(side),0,side);
  }
  return {...a, tile, frame, b:studio(c)};
}

function fireflyScene(a) {
  const { c, tile, radial, random, repeat, rect, mist, fade, rays, glow, star, oval, at, pick, line, frame, b }=a;
  tile('07-1',0,0,1280,455,282,0,738,533);
  // Mask the canopy so the open water runs between the foreground trees.
  frame(()=>{
    a.clip('M0 0H578Q537 66 457 63L398 87L361 58L317 59L259 105L231 108L184 137Q173 159 168 181L199 198L159 237L82 316L216 353L271 375L280 402L354 417L385 465L0 465Z',()=>{
      tile('03-1',0,0,990,720);
    });
  });
  tile('03-1',0,448,1280,272,0,448,1280,272);
  grade(c,'040d2b 0c1641 143063 03647b 029988 39d4a1 b6ffd6',.86);
  rect(0,0,1280,449,radial(645,350,570,'#29f5ee16','#041d5b37','#031c4230'));
  rays(595,'#b3ffbf',.29,-163);
  fade(.44,()=>mist(375,'#6effd1',76));
  frame(()=>{
    for(const [x,y] of [[88,202],[137,170],[195,643],[220,612]]) {
      glow(x,y,68,'#bcff53',.82);
      glow(x,y,27,'#fffb94',.78);
    }
    // Break up the outer silhouette with vines, blossoms and small leaves.
    b.line('M193 127Q254 37 398 68Q488 82 588 -25','#0e4049',6);
    for (let i=0;i<58;i++) {
      const u=i/58, x=187+394*u, y=65+66*(1-u)**9-80*u**6;
      const s=random(.16,.34);
      b.leaf(x,y+random(-11,14),s,i%6?'tide':'jade',i%2?116:-24);
      if(i%8===0) a.blossom(x,y,random(5,9),'#d4ffee');
    }
    for (let i=0;i<38;i++) {
      const x=random(5,263);
      b.leaf(x,443,random(.24,.59),'tide',random(-48,74));
    }
    a.verge(112,444,123,['#073d49','#0e7578','#52cb8e'],['#ffeb7c','#d0eaff','#91feeb']);
    b.glow(370,58,172,'#8bffd8',.37);
    b.glow(94,436,157,'#19edc5',.42);
    for(const [x,y,s] of [[244,84,1],[282,37,.62],[331,31,.74]]) {
      b.line('M'+x+' -7Q'+(x+30)+' '+(y*.6)+' '+x+' '+(y+92*s),'#284c5b',3);
      repeat(11,i=>{
        const h=y+83*s-i*12;
        if(h>0) b.leaf(x+8*Math.sin(Math.PI*(h+7)/(y+92*s)),h,.18+i*.014,i%2?'jade':'tide',i%2?122:-126);
      });
      b.glow(x,y+99*s,52*s,'#c6ff5a',.79);
      b.orb(x,y+95*s,6*s,'sun',1.4);
    }
  });
  // A low mist over the water gives depth to two crossing trails of insects.
  function moth(x,y,s,angle) {
    at(x,y,s,()=>{
      for(const d of [-1,1]) {
        oval(6*d,-7,3.8,9,'#affff6b7','#e5ffffb0',.9,d*.8);
        oval(9*d,0,6,2.7,'#a2ffcdcc');
      }
      oval(0,-2,3.1,5,'#074763');
      b.glow(0,4,37,'#b6ff39');
      oval(0,6,4,5,'#ffff87');
      b.glow(0,5,10,'#ffff31');
      star(0,6,3.5);
    },angle);
  }
  repeat(420,i=>{
    const t=random(), x=1280*t;
    const drift=i%2 ? 209+85*Math.sin(t*8.5+.7) : 330+66*Math.cos(t*10);
    const y=i%5 ? drift+random(-72,72)*random(.05,1) : random(10,419);
    const s=random(.7,2.8);
    const light=pick(['#acff45','#fff663','#61ffe8']);
    b.glow(x,y,s*6,light,.68);
    oval(x,y,s,s,light);
    if(i%10===0) star(x,y,s*2.5,'#ffffc7');
    if(i%22===0) moth(x,y,random(.42,.84),random(-1,1));
  });
  for (const [x,y,s] of [[154,327,1.35],[378,194,1.04],[905,279,1.27],[1189,107,.98]]) moth(x,y,s,-.81);
  fade(.37,()=>{
    repeat(76,()=>{
      const x=random(155,1120),y=random(378,446);
      line(x,y,x+random(5,23),y,'#c8ffe0',random(.5,1.4));
    });
  });
  b.glow(640,468,500,'#8cffd7',.83,.044);
  b.glow(644,617,123,'#36fcbe',.46);
}

function moonScene(a) {
  const { c,tile,frame,at,oval,rect,radial,star,line,repeat,glow,b }=a;
  tile('07-2',0,0,1280,450,150,0,980,451);
  tile('03-2',0,447,1280,273,0,447,1280,273);
  grade(c,'090e26 162053 283c8b 3866bd 74a6eb 9df7ff f5feff',.65);
  rect(0,0,1280,448,radial(640,231,660,'#06125812','#13176340','#17093236'));
  const gilt=a.vertical(40,414,'#fbca52','#fff8b5','#d48a44','#fffaab');
  // Brass star chart, pendulum and the bells on either side of the moon.
  frame(()=>{
    b.glow(104,332,175,'#b2baff',.7);
    for(const [x,y,s] of [[36,300,.47],[174,300,.47],[105,256,.82]]) {
      line(x,0,x,y,'#785066',2.5);
      line(x,0,x,y,gilt,1);
      at(x,y,s,()=>{
        for(let i=1;i<=3;i++) b.orb(0,-18*i,5,'gold',1.4);
        b.oval(0,3,10,16,'gold',2);
        b.orb(0,89,13,'gold');
        b.p('M-56 81Q-42 75 -41 43C-39 -7 37 -7 40 43Q42 69 56 81Q7 98 -56 81Z','gold',3);
        b.p('M-40 45Q0 38 40 45L42 59Q0 51 -42 59Z','night',2);
        b.oval(0,83,56,7,'#69314d',2.6,0,'#ffce6c');
        b.gem(0,45,14,'tide');
        b.gleam(-24,21,10,-48);
        b.flash(-26,15,10);
        b.glow(0,87,76,'#ffcb32',.66);
        b.line('M-31 56Q-32 70 -36 74M-40 79Q-9 81 32 79','#fff8c2',2.3);
        for(let i=0;i<3;i++) b.orb(0,106+i*10,4-i*.7,'gold',1);
        b.gem(0,141,11,'sky');
      });
    }
    for(const [x,y,s] of [[100,157,.93],[216,121,.69],[310,156,.82],[365,96,.63]]) {
      line(x,0,x,y,'#95592c',3.3);
      line(x-1,0,x-1,y,'#ffde83',1.6);
      for(let i=1;i<=3;i++) b.orb(x,y-21*i*s,i===2?6:3,'gold',1.2);
      b.gem(x,y,17*s,'tide');
      glow(x,y,34,'#79ffef',.68);
      star(x,y+19*s,8*s);
    }
    for(let i=0;i<9;i++) {
      const x=80+i*41, y=111-1.2*i*i;
      line(x,y,x+41,111-1.2*(i+1)**2,gilt,1.9);
      star(x,y,i%2===0?7:3);
    }
  });
  at(640,233,1,()=>{
    for(const r of [142,163,173,203]) oval(0,0,r,r,null,gilt,r===173?3.6:1.4);
    for(let i=0;i<3;i++) oval(0,0,312,57,null,'#f6ead798',1.9,i*.57-.57);
    repeat(60,i=>{
      at(0,0,1,()=>{
        line(0,-164,0,i%5?-169:-182,gilt,i%5?1.7:4.4);
        if(i%5===0) {
          b.gem(0,-175,10,'sky');
          star(0,-190,6);
        }
      },i*tau/60);
    });
    oval(0,0,139,139,'#181345',gilt,5);
    a.clip('M0 -136A136 136 0 0 1 0 136A136 136 0 0 1 0 -136',()=>{
      tile('08-2',-136,-136,272,272,474,33,332,332);
    });
    glow(0,0,115,'#ffe788',.32);
    b.at(0,-151,.98,0,()=>crescent(b));
    star(0,-164,19,'#ffffd0');
    b.glow(0,-167,57,'#ffcb47',.78);
    b.gem(0,151,17,'tide');
  });
  a.dust(175,'#fffdd2',0,426);
  b.glow(641,454,651,'#bfd4ff',.7,.063);
  b.glow(640,578,164,'#83ecff',.7);
}


// Sample a curved branch in local tangent coordinates. Both the bark strokes
// and the thorns follow the same curve even where the vines loop under a beam.
function briar(a,curve,base,burnt) {
  const {random,pick,b,at,glow}=a;
  const dark=burnt?'#230f23':'#211530';
  const shade=burnt?'#572337':'#3b2046';
  const bark=burnt?'#992e32':'#79314c';
  const light=burnt?'#ff8640':'#ee6a70';
  const tip=burnt?'#ffdda0':'#ffae89';
  const count=64;
  function sample(t) {
    const [x,y]=curve(t);
    const [u,v]=curve(t+.003);
    const angle=Math.atan2(v-y,u-x);
    const r=base*(1-.88*t)*(.86+.1*Math.sin(t*19)+.04*Math.cos(t*53));
    return {x,y,r,angle};
  }
  const points=Array.from({length:count+1},(_,i)=>sample(i/count));
  function edge(w,k) {
    return points.map(({x,y,angle,r},i)=>{
      const offset=r*(w+.1*Math.sin(k+i*.25)+.04*Math.cos(k*2+i*.36));
      return [x-offset*Math.sin(angle),y+offset*Math.cos(angle)];
    });
  }
  function ribbon(lo,hi,paint,k=0) {
    const coords=[...edge(lo,k),...edge(hi,k).reverse()];
    a.poly(coords.flat(),paint);
  }
  ribbon(-1.12,1.12,dark);
  ribbon(-1,.98,shade);
  ribbon(-.32,.91,bark);
  ribbon(.68,.94,light);
  ribbon(.25,.43,shade,2);
  ribbon(.16,.19,tip,2.2);
  for(let j=0;j<8;j++) {
    const start=random(-.95,.85);
    ribbon(start,start+random(.016,.06),pick([dark+'90',light+'5d']),j*.8);
  }
  const spacing=base>29?5:7;
  for(let i=3;i<count-2;i+=spacing) {
    const {x,y,r,angle}=points[i];
    const sign=i%2?-1:1;
    at(x,y,sign*r/20,()=>{
      b.p('M-16 14Q13 29 14 68Q32 35 18 9Q3 -1 -16 14Z',b.linear(-3,16,24,62,dark,bark,light,tip),2,dark);
      b.p('M18 13Q28 34 15 62L18 35L9 15Z',light+'99',0);
      b.line('M18 58Q25 37 20 25',tip,1.5);
    },angle,sign);
    if(burnt) {
      glow(x,y,r*1.22,'#ff4f09',.39);
      b.oval(x,y,r*.17,r*.32,'#ffc051',0,angle*180/Math.PI+70);
    } else if(i%3) {
      for(let j=0;j<3;j++) b.leaf(x,y,r*.023,'plum',angle*180/Math.PI+j*41);
      a.blossom(x,y,r*.71,pick(['#ed557c','#d53161','#ffa25f']));
    }
  }
}

function forestRail(a) {
  const {line,repeat,at,rect,jewel,across,vertical,oval}=a;
  const pole=across(-12,12,'#341433','#9c3c42','#e5834d','#8a3141','#3a162d');
  repeat(8,i=>{
    const x=i*183;
    if(i<7) {
      const d='M'+x+' 400q91 65 183 0';
      a.path(d,null,'#300f2e',7);
      a.path(d,null,'#b95c42',4);
      a.path(d,null,'#ffb768',1.2);
      repeat(16,j=>{
        const t=(j+.5)/16, u=x+183*t, v=400+130*t*(1-t);
        line(u-2,v-3,u+2,v+3,'#471c2898',1.3);
      });
    }
    at(x,447,1,()=>{
      rect(-10,-57,20,60,pole,'#3d192f',2,3);
      for(const [y,w] of [[-56,14],[-45,12],[-9,14]]) {
        rect(-w,y,w*2,7,vertical(y,y+7,'#fdce82','#cd7041','#643038'),'#421631',1,2);
      }
      oval(0,-60,11,5,'#c57944','#2f1334',1.6);
      jewel(0,-64,8,'#ff7936');
      a.glow(0,-64,21,'#ff6d06',.61);
    });
  });
}

function briarScene(a) {
  const { c,tile,at,frame,rect,vertical,random,repeat,fade,b }=a;
  at(1280,0,1,()=>tile('03-1',0,0,1280,456,0,0,1280,444),0,-1);
  tile('02-night',0,447,1280,273,0,475,1280,245);
  grade(c,'130c2c 24103c 491e54 883054 cd4656 ff8a57 ffd59a',.62);
  rect(0,270,1280,178,vertical(270,448,'#e2263300','#ce414813','#6a0e4d48'));
  b.glow(351,243,238,'#ff5e31',.65);
  fade(.46,()=>a.mist(421,'#f5656d',75));
  forestRail(a);
  frame(side=>{
    const shift=side===1?0:-36;
    briar(a,t=>[t*585-79,120-165*t+39*Math.sin(1+t*6)],23,false);
    briar(a,t=>[44+316*t*t+48*Math.sin(t*11)+shift-149*(1-t)**18,488-560*t],39,false);
    briar(a,t=>[731*t-82,545+142*t+86*Math.sin(5*t)],34,false);
    briar(a,t=>[t*465-30,663+83*Math.sin(8*t)],24,false);
    a.verge(57,448,103,['#1c1231','#6c1752','#c24769'],['#ec515e','#fc89bf']);
    a.verge(88,719,172,['#1e0821','#722047','#f06267'],['#e6356d','#ed7443']);
  });
  b.gem(640,603,27,'red');
  b.flash(628,586,9);
  repeat(102,i=>{
    const x=random(0,1280),y=random(0,433),s=random(.5,3);
    b.oval(x,y,s,s*1.9,i%3?'#ff9372a8':'#f94b93b9',0,random(-72,-32));
    if(i%11===0) b.flash(x,y,4,'#ff8c65');
  });
  b.glow(622,474,622,'#ffb975',.51,.042);
}

function emberScene(a) {
  const { c,tile,frame,rect,radial,random,repeat,fade,b }=a;
  tile('03-2',0,0,1280,720);
  grade(c,'08071d 210f2b 3f1633 902633 e13f24 ff841f fff0ac',.9);
  rect(0,0,1280,449,radial(680,183,656,'#ff62001a','#2b0b210e','#1f092a67'));
  fade(.63,()=>a.mist(428,'#fb4013',67));
  // A curtain of rising sparks behind the silhouettes of charred roots.
  frame(side=>{
    repeat(51,()=>{
      const x=random(-40,325), y=random(397,439);
      const h=(335-x)*random(.12,.9);
      b.at(x,y,h*.004,random(-5,26),()=>{
        b.p('M-69 0Q-14 -62 -49 -110Q-5 -95 -8 -48C3 -123 -44 -125 18 -253Q-2 -170 36 -135Q59 -87 40 -52L73 -86Q46 -29 56 0Z',
          b.linear(0,-249,0,0,'#fb193c25','#fc39239e','#fcad2db6','#ff5b224d'),0);
      });
      b.glow(x,y-6,52,'#ff7314',.5);
    });
    const dx=side===1?41:-41;
    briar(a,t=>[dx+135*t+100*Math.sin(8*t)-129*(1-t)**16,480-603*t],42,true);
    briar(a,t=>[dx+630*t-124,476-581*t+50*Math.sin(9*t)],27,true);
    briar(a,t=>[261*t-32,733-173*t+43*Math.cos(t*9)],38,true);
    briar(a,t=>[t*702-25,747-81*Math.sin(4.8*t)-91*t],24,true);
    for(let i=0;i<6;i++) {
      const x=42+47*i;
      b.glow(x,439,83,'#fc5f14',.54);
      b.flash(x+random(-25,25),random(352,436),random(2,8),'#ff8a3b');
    }
  });
  b.at(680,155,1,0,()=>{
    for(const side of [1,-1]) {
      b.at(0,0,side,0,()=>{
        b.p('M-2 99Q82 39 105 -36L140 -67L133 -36L183 -67L155 -14L187 -25Q145 33 113 41L132 51L63 70L65 84L48 75L0 106Z','coal',3);
        b.p('M0 100L69 47L129 -36L114 1L151 -25L130 6L164 -13L96 36L103 23L67 57L90 52Z','orange',1.5);
        b.gem(115,11,14,'red',38);
      },1);
    }
    b.glow(0,7,121,'#ff4914',.49);
    b.flash(-52,-28,11,'#ffcf3c');
  });
  repeat(366,i=>{
    const x=random(0,1280),y=random(6,708),r=random(.33,2.6);
    if(y>442 && y<506) return;
    if(i%3===0) b.glow(x,y,r*7,'#ff5c12',.79);
    b.oval(x,y,r*.76,r*random(1,3.7),i%3?'#ff8530bd':'#ffed8aeb',0,random(9,58));
  });
  b.glow(680,462,566,'#ff9e36',.69,.064);
  b.glow(680,600,180,'#ff7511',.58);
}

const scenes = [
  ['firefly',fireflyScene,['03-1','07-1']],
  ['briar',briarScene,['03-1','02-night']],
  ['owl',moonScene,['03-2','07-2','08-2']],
  ['dragon',emberScene,['03-2']],
];

async function modified(file) {
  try { return (await stat(file)).mtimeMs; }
  catch (error) {
    if(error.code==='ENOENT') return 0;
    throw error;
  }
}

async function save(canvas,file,quality) {
  const temp=file+'.'+process.pid+'.tmp';
  await writeFile(temp,await canvas.encode('webp',quality));
  await rename(temp,file);
}

// Called once the original forest, temple and observatory plates are on disk.
export async function buildTwilightArt(out) {
  const changed=Math.max(...await Promise.all([
    new URL(import.meta.url),
    new URL('./beasts-brush.mjs',import.meta.url),
    new URL('./atlas-paint.mjs',import.meta.url),
  ].map(modified)));
  const stage=join(out,'stage'), boss=join(out,'boss');
  await mkdir(boss,{recursive:true});
  for(const [key,paint] of [['owl',owl],['dragon',dragon]]) {
    for(const pose of poses) {
      const file=join(boss,'03-'+key+(pose?'-'+pose:'')+'.webp');
      if(await modified(file)<changed) await save(renderBoss(paint,pose),file,95);
    }
  }
  const sources={};
  for(const [i,[key,paint,refs]] of scenes.entries()) {
    const file=join(stage,'03-'+key+'.webp');
    const stamps=await Promise.all(refs.map(id=>modified(join(stage,id+'.webp'))));
    if(await modified(file)>=Math.max(changed,...stamps)) continue;
    for(const id of refs) sources[id]??=await loadImage(join(stage,id+'.webp'));
    const plate=createCanvas(1600,900);
    const a=sceneBrush(plate,sources,3031+i);
    paint(a);
    a.rect(0,0,1280,720,a.vertical(505,720,'#0a052200','#10063225','#0f032857'));
    await save(plate,file,91);
  }
}
