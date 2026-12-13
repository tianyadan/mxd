import { bronze, gold, pearl, tau } from './atlas-paint.mjs';

const colors = {
  grotto: ['#dafff1','#5bddcb','#2692ab','#135185','#141d47','#160f38'],
  reef: ['#ffffde','#fff1aa','#ffbb98','#c76b72','#85376e','#361a60'],
  port: ['#fff6af','#ffc471','#e17c3d','#98432d','#4e2531','#272040'],
  shell: ['#fffeea','#f1ecbf','#f5aa75','#d07d54','#4c495c','#282351'],
  tide: ['#f2ffff','#92f3ff','#4c8eee','#3850c1','#302477','#171340'],
  jade: ['#ffffba','#d2ed63','#649d28','#367251','#234b51','#15233c'],
  gold: ['#fffbb7','#ffe765','#ed9b31','#9f4d30','#63332c','#2b1e30'],
  shrine: ['#fffaba','#ffa16b','#dd5742','#a33733','#571b41','#271c3b'],
  tea: ['#ffebbc','#efb98b','#b56258','#803249','#4d2542','#211e37'],
  dragon: ['#fffeda','#a9efde','#68b6a2','#467985','#1c4860','#162741'],
  canyon: ['#fff3c4','#eaad65','#c3703e','#8c3938','#461d33','#1f1129'],
  forge: ['#ffe379','#ff9332','#ba4c22','#732941','#392038','#170f22'],
  clock: ['#fffdde','#ffdb98','#cb8042','#8b4e51','#4b3354','#172442'],
  storm: ['#edffff','#77f4ff','#668ce7','#4c4b97','#27274c','#151434'],
  ruin: ['#fff7be','#ffe4ac','#ba84ce','#7651a0','#403272','#150e3c'],
  book: ['#fafff5','#bfd8ff','#8a92f9','#5042a9','#312270','#130f38'],
  dream: ['#fffdb2','#ffba8c','#ff77ad','#983979','#481d62','#271743'],
  ice: ['#ffffff','#d2ffff','#79c7ff','#4670dd','#263ca0','#151451'],
  eclipse: ['#fffccc','#ffb44e','#c95536','#89304a','#401f50','#130e34'],
  heart: ['#fffdc1','#9af9be','#2adab6','#23778a','#1d3961','#151039'],
};
const decks = Object.keys(colors);
const surfaces = ['rock','rock','wood','tile','tile','wood','rock','tile','wood','tile','wood','metal','metal','metal','tile','tile','wood','ice','metal','rock'];

export function gem(p, x, y, r, color) {
  const { at, poly, line, vertical, across, glow, star } = p;
  at(x, y, r/40, () => {
    poly([-44,0,0,-44,44,0,0,44], vertical(-44,44,...gold), '#6a2a32',3);
    poly([-31,0,0,-31,31,0,0,31], vertical(-30,30,'#f8ffff', color, '#332565'), '#633456',3);
    poly([-31,0,0,-31,-12,1,0,31], '#ffffff8a');
    poly([31,0,0,-31,10,0,0,31], '#34116b4d');
    line(-34,1,0,-34,across(-32,0,...pearl),3);
    glow(-7,-10,18,color,.67);
    star(-14,-12,8);
  });
}

// Plank joints and tile grout fan out from a vanishing point behind the
// encounter. The shared y=510 baseline sits inside the light band of the deck.
export function deck(p, id, boss) {
  const { at, repeat, poly, path, line, rect, oval, random, pick, vertical, across, glow, star, jewel, rock, foliage, blossom } = p;
  const [light, top, edge, face, dark, black] = colors[decks[id-9]];
  const surface = surfaces[id-9];
  const metal = surface === 'metal', wood = surface === 'wood', ice = surface === 'ice', soil = surface === 'rock';
  const trim = metal || boss ? gold : bronze;
  const accent = [12,15,19,20,21,27].includes(id) ? '#ff9932' : [11,14,18,22,28].includes(id) ? '#22fff2' : '#ff73e0';
  const lip = soil ? 526 : 537;
  rect(0,490,1280,230,vertical(490,720,face,black,dark));
  // Underside of the bridge, visible beneath the transparent battle controls.
  if (soil) {
    repeat(23, i => rock(i*67-70, 718, random(45,116), random(115,200), face, edge, dark));
    repeat(28, i => rock(i*51-67, 730, random(38,104), random(18,111), dark, face, black));
  } else {
    for (let i = -3; i <= 3; i++) {
      at(640+i*228, 566, 1, () => {
        if (wood) {
          for (const side of [-1,1]) {
            const shade = vertical(0,138,...bronze);
            line(0,175,side*133,-5,dark,32);
            line(0,175,side*133,-5,shade,20);
          }
        } else {
          const d = 'M-95 174V108A95 95 0 0 1 95 108V174';
          path(d, vertical(15,155,black,dark,face), black,26);
          path(d, null, vertical(15,155,edge,face),14);
          path(d, null, light+'a0',2);
          glow(0,107,100,accent,.44);
        }
        rect(96,0,36,180,across(96,132,dark,edge,face,dark),black,4);
        rect(85,38,58,18,vertical(38,56,...trim),dark,3,4);
      });
    }
  }
  rect(0,lip,1280,57,vertical(lip, lip+57,face,dark,black));
  if (soil) {
    repeat(30, i => rock(i*47-28,lip+34,random(36,59),random(22,51),face,edge,dark));
  } else {
    rect(0,550,1280,16,vertical(550,566,...trim),dark,2);
    repeat(33, i => {
      const x = i*40;
      poly([x-16,557,x,548,x+16,557,x,565],vertical(549,565,top,face),dark,1);
      jewel(x,556,3);
    });
    for (let x = -160; x < 1470; x += 160) {
      rect(x-17,lip-1,34,46,across(x-17,x+17,...trim),dark,2,5);
      jewel(x,lip+32,6);
    }
    if (!wood || boss) {
      oval(640,601,80,80,vertical(521,681,...trim),black,4);
      oval(640,601,66,66,vertical(535,667,dark,face,dark),light,3);
      repeat(12, i => at(640,601,1,() => {
        poly([0,-62,-10,-29,0,-15,10,-29],vertical(-62,-15,...gold),dark,2);
      },i*tau/12));
      gem(p,640,601,34,accent);
    }
  }

  if (ice) {
    repeat(75, i => {
      const x = i*18, h = random(22,117);
      poly([x-15,537,x+17,537,x,537+h],across(x-12,x+12,edge,light,face),top,1.7);
    });
  }
  if (soil) {
    const growth = id===15 ? ['#705626','#aebf24','#ebef39'] : id===10 ? ['#9b6073','#ff8874','#ffe687'] : ['#1c5478','#15b1a6','#87ffbe'];
    repeat(44, i => foliage(i*31,544+random(-7,10),random(19,43),growth,true));
    repeat(37, () => blossom(random(0,1280),random(534,553),random(3,8),pick([light,'#fff0c2',accent])));
  }
  rect(0,490,1280,lip-490,vertical(490,lip,edge,light,top,edge),dark,2);
  line(0,492,1280,492,light,3);
  if (!soil) {
    const n = wood ? 4 : 3;
    for (let j = 0; j < n; j++) {
      const y = 491 + Math.floor((lip-491)*(j/n)**1.43), h = Math.ceil((lip-491)*((j+1)/n)**1.43)-y+491;
      const w = (wood ? 260 : 102) + j*18;
      for (let i = -9; i <= 9; i++) {
        const x = 640+w*(i+.5*(j%2));
        const dx = (x-640)*h*.0017;
        poly([x,y,x+w,y,x+w+dx+w*h*.0017,y+h,x+dx,y+h],pick(['#ffffee23','#ffb74325','#6615341a','#ffce8024']),dark+'a3',1.5);
        line(x+3,y+1.3,x+w-3,y+1.3,light+'d7',1.6);
        line(x+2,y,x+dx+2,y+h-2,light+'a3',1.5);
        if (wood || metal) for (const side of [9,w-9]) oval(x+dx*.5+side,y+h*.52,2.4,1.2,dark,light,.6);
      }
    }
    rect(0,lip-1,1280,12,vertical(lip,lip+11,light,edge,face),dark,2);
    repeat(12, i => {
      const x = 64+i*108;
      line(x,lip,x+1,lip+10,dark,2);
      line(x+2,lip,x+3,lip+8,light,1.5);
    });
  }
  repeat(wood ? 600 : 320, () => {
    const u = random(0,1280), v = random(494,lip-1);
    oval(u,v,random(1,wood ? 37 : 9),random(.3,1.3),pick([light+'78',face+'53',light+'9c']));
  });
  if (soil) {
    repeat(140, () => {
      const x = random(0,1280), y = random(518,533);
      oval(x,y,random(3,12),2,face+'77');
      oval(x,y-1.8,random(2,9),2,top);
    });
  }
  if (metal) {
    for (const y of [497,527]) {
      rect(0,y-2,1280,5,dark);
      rect(0,y,1280,2,light);
    }
  }
  if (boss && !soil && !wood) {
    for (const r of [132,148,184]) oval(640,510,r,r*.098,null,light,2);
    oval(640,510,137,14,null,dark+'88',1);
    poly([449,510,617,506,640,494,664,506,831,510,660,515,640,528,620,515],light+'d5',face,1.2);
  }
  repeat(10, i => {
    const x = 128*i+random(4,92), y = random(495,lip);
    glow(x,y,55,light,.42,.19);
    if (i%3===0) star(x,y,random(4,9));
  });
  // Keep the central footline bright with the low corners shaded for the HUD.
  rect(0,489,1280,231,across(0,1280,black+'60',black+'00',black+'00',black+'00',black+'60'));
  rect(0,550,1280,170,vertical(550,720,black+'00',black+'44'));
}
