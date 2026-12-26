// The jacket, sleeves, hem and boots are four independent drawings. Original
// tailoring coordinates are 200 × 300 standing and 400 × 150 prone.
export function skinLayer(part,b) {
  const {c,light,main,dark,trim:ink,surface:p,silk,line,halo,mirror} = b;
  if(part==='hand') {
    p('M38 50Q32 79 18 117Q6 126 7 141C5 149 10 149 12 145Q14 154 20 147Q24 150 27 146L34 133Q35 140 40 132Q44 124 39 116Q60 86 64 60Z',
      silk(12,53,dark,light,main,dark),ink,1.9);
    line('M13 145L18 134M20 147L25 137M33 133L34 128M38 118L24 123',dark,1.7);
  } else {
    c.translate(100,0);
    mirror(()=>{
      p('M1 127Q-2 168 9 186Q5 206 14 226L12 240H36L39 212Q42 193 38 184L43 130Z',
        silk(3,42,dark,main,light,main,dark),ink,1.8);
      p('M8 171Q19 180 39 173L41 144H7Z',halo(25,144,43,dark,'#a9353300'),null);
    });
  }
}

export function garment(id,part,b) {
  const { c,light,main,dark,trim,stone,ink,honey,cream,sun,shine,shade,
    wash,silk,halo,gold,silver,cloth,surface:p,line,oval,dot,place,mirror,
    clip,spark,pearl,gem,jewel,star,bloom,leaf,feather,bow,bell,chain } = b;
  const is = (...ids)=>ids.includes(+id);
  const formal=is(7,10,14), robe=is(8,9,16,21,38,39), puff=is(12,13,18,19,20,22,23,24,25,26);
  const skirt = +id>=17&&!is(23,38);
  const darkPants=is(8,10,14,15);
  const contrast=is(7,10,13,16,17,18,19,21,22,23,25,26) ? trim : cream;
  const satin=(left,right)=>silk(left,right,dark,main,light,main,dark);
  const ivory=(top,bottom)=>wash(top,bottom,'#fff',cream,'#d4b8b7');
  // The same design is embroidered on sleeves, cuffs, skirt panels and shoes.
  function crest(x,y,r) {
    if(is(38,39)) bloom(x,y,r,trim,5,sun);
    else if (is(18,19,21,23,25)) bloom(x,y,r,is(23)?stone:is(21)?trim:main,is(23)?12:6,is(23)?honey:sun);
    else if (is(7,14,15,26)) star(x,y,r,sun);
    else if (is(9,17)) {
      leaf(x-r*.1,y+r*.6,r*1.64,.54,is(9)?light:trim,dark);
      pearl(x-r*.32,y+r*.38,r*.31);
    } else if (is(8,12)) bell(x,y,r*.83);
    else if (is(11,13,16,20,24)) jewel(x,y,r*.78,stone);
    else if (is(22)) {
      place(x,y,r/10,0,()=>{
        p('M0 -10C-15 -9 -13 12 1 10Q9 10 11 2C2 11 -8 -1 0 -10Z',gold(-10,10),honey,.8);
        spark(5,-4,5);
      });
    } else gem(x,y,r*.74);
  }

  if (part==='cuff') return crest(25,25,21);
  if (part==='sleeve') {
    const color=is(7,10,23,25) ? trim : main;
    if(puff) {
      p('M61 13Q32 8 26 33Q12 42 22 61Q20 71 39 74Q50 84 61 67Q77 61 73 41Q82 22 61 13Z',
        halo(42,26,53,cream,color,color,dark),dark,2.2);
      p('M22 59Q39 67 42 41Q43 61 35 67Q53 70 58 45Q62 62 52 72Q33 71 22 59',shade,null);
      p('M20 58Q44 72 60 65L54 80Q42 86 18 71Z',gold(59,80),honey,1.6);
      if (skirt) {
        for(let i=0;i<6;i++) pearl(20+i*6,72+1.4*i,4.5);
        crest(36,66,13);
      } else {
        p('M26 78L11 119L38 128L54 84Z',silk(15,51,dark,color,light,color),dark,1.6);
        line('M14 110L41 120',sun,3.2);
        crest(35,70,11);
      }
    } else {
      const d=robe?'M65 17Q42 11 33 37Q23 74 5 103L12 134L46 121L62 75L69 50Q80 27 65 17Z':
        'M67 21Q41 10 34 34L12 108L44 119L64 72Q80 33 67 21Z';
      p(d,silk(8,78,dark,color,light,color,dark),dark,2.2);
      p('M39 80Q27 96 19 97Q31 89 39 80M44 70Q46 90 39 105L50 76Z',shade,null);
      if (robe) {
        line('M7 104L15 127L41 116L51 95',gold(94,126),5);
        line('M44 24L19 97',contrast,2.4);
        crest(25,99,12);
      } else {
        p('M13 88L49 100L43 124L7 113Z',is(11)?silver(87,120):wash(88,124,trim,main,dark),dark,2);
        line('M15 90L47 101M9 110L42 121',sun,3);
        crest(29,106,8.5);
      }
      if (formal) {
        if(!is(10)) for(let i=0;i<6;i++) {
          const x=31+6*i;
          line(`M${x} 30l-4 19`,honey,6); line(`M${x} 30l-4 18`,sun,4);
        }
        oval(48,30,23,12,is(10)?cloth(19,42):gold(19,42),is(10)?dark:honey,2,-.17);
        pearl(44,28,4);
      } else if(is(11,15)) {
        for(let i=0;i<4;i++) feather(61-i*6,24+i*5,41,Math.PI+.3+i*.12,is(11)?cream:main,dark);
      } else if (is(17)) bloom(48,44,12,trim);
    }
    return;
  }

  if (part==='stand-top') {
    c.translate(100,0);
    const body='M-20 4L-51 17Q-61 22 -56 45Q-40 60 -43 99Q0 108 43 99Q40 60 56 45Q61 22 51 17L20 4Z';
    p(body,is(7,23) ? ivory(15,95) : satin(-57,57),dark,2.1);
    p('M-45 46Q-29 59 -5 81L-39 61L-32 86L-43 86ZM45 45L44 79L22 85L39 71L27 74Z',shade,null);
    if (robe) {
      p('M22 5L-42 71L-40 92L45 18Z',is(16,21)?gold(10,76):ivory(10,76),dark,2.2);
      p('M-25 3L14 43L5 55L-45 18Z',is(16,21)?gold(10,48):ivory(10,48),dark,2);
      line('M29 13L-40 81M-32 13L7 48',dark,2);
      crest(24,65,14);
      if (is(38,39)) {
        mirror(()=>{
          leaf(8,57,49,.95,main);
          leaf(8,49,46,1.25,light);
          chain(0,51,50,30,21,2.2);
          bloom(39,36,14,trim,5);
          line('M10 34L32 12M24 21L22 10M16 30L36 27',sun,3);
        });
        jewel(0,43,17,stone);
        pearl(0,74,5);
      } else if (is(16,21)) {
        chain(25,61,-26,72,10,2.5);
        crest(-28,63,8);
      } else {
        leaf(26,79,30,-.38,light,dark); leaf(22,80,26,.54,light,dark);
      }
    } else if(formal) {
      p('M-32 8H32L0 75Z',ivory(7,72),dark,1.7);
      mirror(()=>{
        p('M26 11L45 24L32 31L39 42L1 78Z',is(7)?cloth(5,78):satin(8,46),dark,1.8);
        line('M42 24L29 32L35 42L1 74',sun,2);
        if (!is(7)) for(let i=0;i<3;i++) pearl(24-i*2,49+13*i,4,sun);
      });
      if(is(7)) {
        p('M0 34L12 41L7 50L17 79L0 68L-17 79L-7 50L-12 41Z',wash(30,76,stone,'#a6172e'),ink,1.8);
        gem(0,46,7,stone);
      } else if(is(14)) {
        for(let i=0;i<3;i++) line(`M-18 ${49+i*13}h36`,sun,2.8);
        crest(0,29,12);
      } else {
        bow(0,31,23,dark,stone);
        chain(-25,49,24,76,20,2.4); gem(25,66,10,stone);
      }
    } else if(is(11,15)) {
      mirror(()=>{
        p('M3 46L44 16L53 35L6 81Z',cloth(15,80));
        line('M37 28L15 57',silver(29,56),3);
        for(let i=0;i<4;i++) feather(9+i*10,16,46-i*3,2.1+i*.13,is(11)?cream:main,dark);
      });
      jewel(0,48,15); line('M0 69L0 90',sun,2.4);
    } else if (is(12,13,17)) {
      p('M-6 23L41 7L48 40L18 61L0 51L-18 61L-48 40L-41 7Z',
        silk(-46,47,dark,trim,cream,trim,dark),dark,1.8);
      if (is(12)) {
        mirror(()=>jewel(24,68,11,trim));
        bell(0,48,12);
      } else {
        line('M0 52V90',dark,2);
        for(let i=0;i<3;i++) gem(0,60+i*12,3.8,stone);
        crest(0,43,12);
      }
    } else if(is(23)) {
      mirror(()=>{
        p('M11 72L25 9L43 16L33 72Z',satin(18,41),dark,1.7);
        line('M27 21L20 64',sun,1.5);
      });
      p('M-34 46H34V94H-34Z',satin(-35,35),dark,2);
      line('M-16 60V76L0 82L16 76V60Z',cream,1.7);
      pearl(-24,53,5.2,sun); pearl(24,53,5.2,sun); crest(1,66,14);
    } else {
      p('M-28 22Q-3 56 0 44Q18 32 28 22L18 92H-18Z',wash(17,91,cream,contrast,light),dark,1.8);
      mirror(()=>{
        for(let i=0;i<3;i++) line(`M15 ${47+13*i}l-30 13`,dark,2.5);
        for(let i=0;i<4;i++) pearl(16,47+13*i,3);
      });
      if(is(18,19,22,24)) bow(0,35,38,trim,stone);
      else {
        mirror(()=>{
          for(let i=0;i<4;i++) {
            if(is(26)) feather(1,40+i*3,49-i*4,1.02+.26*i,trim,honey);
            else leaf(i*4,46,42,1.13-.37*i,trim,dark);
          }
        });
      }
      crest(0,40,13);
    }
    p('M-43 83Q0 90 43 83L44 102Q0 111 -44 102Z',
      silk(-43,43,dark,contrast,light,contrast,dark),dark,1.8);
    line('M-40 99Q0 107 40 99',gold(93,105),2.5);
    if(is(7,10,14,23)) {
      p('M-14 85H14V105H-14Z',gold(82,107),honey,1.4);
      p('M-8 90H8V100H-8Z',dark,null);
      line('M0 95H10',sun,2.2);
    } else crest(0,96,12);
    return;
  }

  if (part==='stand-bottom') {
    c.translate(100,0);
    if (!skirt) {
      const long=is(9,10,11,13,14,15,16);
      const hem=long ? 216 : 171;
      mirror(()=>{
        const leg=puff ? `M0 88H39C50 94 75 135 55 ${hem-17}L46 ${hem}Q28 ${hem+6} 7 ${hem}L1 ${hem-15}L-1 122` :
          `M0 88H39Q58 105 49 ${hem-29}L43 ${hem}Q27 ${hem+5} 6 ${hem}L-1 129`;
        p(leg,darkPants ? silk(2,50,ink,dark,main,dark,ink) : satin(0,55),dark,2);
        if (is(12,13)) {
          p(`M27 100Q50 ${hem-30} 21 ${hem}L36 ${hem}Q64 135 27 100`,trim,null);
          crest(32,142,13);
        } else {
          line(`M40 108Q50 128 38 ${hem-10}`,contrast,2.6);
          line('M13 115L29 130M11 121L20 134',shade,2.5);
          if(is(7,10,11,14,23)) {
            line('M14 118Q30 123 46 111',sun,2.2);
            pearl(30,119,4);
          }
        }
        p(`M5 ${hem-10}Q28 ${hem-1} 46 ${hem-10}L43 ${hem+7}H7Z`,
          silk(4,46,dark,main,light,main,dark),dark,1.7);
        line(`M8 ${hem+3}H42`,gold(hem,hem+4),3);
        if(is(8,9,15,16,38)) {
          const tip=is(16) ? 217 : is(8) ? 174 : 196;
          p(`M10 93H41L79 ${tip-31}L45 ${tip}L16 137Z`,silk(8,77,dark,main,light,main,dark),dark,2.3);
          line(`M22 123L47 ${tip-8}L73 ${tip-32}`,sun,3);
          if (is(15)) feather(32,119,69,2.56,main,dark);
          else crest(48,tip-42,14);
        }
      });
      if (is(16,38)) {
        p('M-18 99H18L22 186L0 209L-22 186Z',satin(-21,21),honey,2);
        line('M-15 114L-17 185L0 201L17 185L15 114',sun,2.8);
        jewel(0,140,14,trim); pearl(0,170,5);
      }
    } else {
      const hem=is(21,26) ? 221 : is(20,24,25,39) ? 198 : is(17) ? 155 : 178;
      function flounce(y,w,color,edge=sun) {
        const shape=`M-41 89Q${-w*.84} ${y-42} ${-w} ${y-18}Q${-w} ${y-4} ${-w*.62} ${y-7}Q${-w*.29} ${y+6} 0 ${y-2}Q${w*.29} ${y+6} ${w*.62} ${y-7}Q${w} ${y-4} ${w} ${y-18}Q${w*.84} ${y-42} 41 89Z`;
        p(shape,silk(-w,w,dark,color,light,color,dark,color,light,color,dark),dark,2);
        clip(shape,()=>{
          for(let i=-3;i<=3;i++) place(11*i,92,1,-.14*i,()=>{
            p(`M0 1Q4 19 12 ${y-73}H-11Q3 24 0 1`,wash(94-y,y-84,'#ffffff00',shade),null);
          });
          line(`M${-w} ${y-28}Q0 ${y+5} ${w} ${y-28}`,edge,3);
        });
        for(let i=-6;i<=6;i++) pearl(i*w/7,y-7-i*i*.29,3.4);
      }
      flounce(hem,94,is(17,18)?trim:main);
      if(is(39)) {
        flounce(hem-18,84,trim);
        flounce(hem-39,70,main);
        for(let i=-2;i<=2;i++) crest(i*24,140-i*i*3,12);
      }
      if(is(18,19,22,24,26)) flounce(hem-19,82,is(18,19)?main:trim);
      if(is(18,22)) flounce(hem-38,71,is(22)?main:trim);
      if(is(17)) {
        flounce(141,81,main,trim);
        for(let i=-2;i<=2;i++) crest(i*26,116,9);
      }
      if(is(19)) {
        p('M-37 92H37L51 146Q0 171 -51 146Z',ivory(96,166),dark,1.6);
        for(let i=-5;i<=5;i++) pearl(i*10,157-i*i*.4,5);
        bloom(0,128,15,light); bow(0,103,25,stone,main);
      }
      if(is(20)) {
        for(let i=0;i<4;i++) for(let j=-2;j<=2;j++) {
          const x=j*(16+i*3), y=109+i*16;
          place(x,y,1+i*.1,-j*.13,()=>p('M-11 0Q0 27 11 0Z',wash(0,12,main,light),cream,1.5));
        }
        mirror(()=>feather(30,104,88,2.6,main,cream));
      }
      if(is(21,26)) {
        mirror(()=>{
          p('M8 96L43 96Q75 163 87 191L48 203L9 125Z',satin(14,86),honey,1.8);
          line('M17 112L51 195L81 187',sun,3);
          if(is(26)) feather(36,115,75,2.59,trim,honey);
          else {
            bloom(55,172,17,trim,7); bloom(47,145,10,trim);
            leaf(66,157,29,-.31,trim,honey);
          }
        });
        chain(-45,109,45,109,30,2.5); jewel(0,142,12,stone);
      }
      if(is(24,25)) {
        mirror(()=>{
          for(let i=0;i<3;i++) {
            const t=is(24)?(i%2?main:trim):(i%2?trim:light);
            place(16+i*7,92,.95,2.36+i*.29,()=>{
              p('M0 -5C-38 -19 -32 -64 0 -95C29 -60 31 -23 0 -5Z',wash(-95,0,cream,t,main),dark,1.7);
              line('M0 -12L0 -77M0 -38L19 -53M0 -53L-16 -70',cream,2);
              pearl(0,-81,4);
            });
          }
        });
        jewel(0,120,11,stone);
      }
      if(is(18,22)) mirror(()=>{ bow(52,119,20,main,stone,.32); crest(45,150,10); });
    }
    return;
  }

  if (part==='stand-shoes') {
    c.translate(100,0);
    mirror(()=>{
      const toe = is(8,9,12,13,16), winter = is(11,22), rain = is(17);
      const dance = skirt && !winter && !rain;
      if (dance) {
        p('M8 222Q24 219 40 222Q44 244 43 258L48 271L13 276Z',ivory(219,275),dark,1.7);
        line('M11 228L40 250M38 226L15 249',main,4);
        p('M10 258Q23 266 34 260Q46 250 56 270Q68 290 46 294H17L8 287Z',satin(7,58),dark,2.2);
        line('M10 282Q24 296 57 284',honey,4);
        line('M10 282Q24 296 57 284',sun,2.2);
        if(is(19,24,26)) bow(26,251,21,trim,stone,.15);
        else {
          for(let k=0;k<5;k++) pearl(11+k*7,246+2*Math.sin(.8*k),4.2);
          crest(28,248,9);
        }
        crest(38,270,10);
        if(is(20,24,26)) feather(45,270,28,.61,trim,honey);
        if(is(18,19,25)) for(let k=0;k<5;k++) pearl(10+k*7,226+1.8*Math.sin(.8*k),4.5);
      } else if(toe) {
        p('M8 222H40L40 255Q52 276 68 261Q70 286 46 292L12 293Q6 279 10 258Z',satin(8,61),dark,2.2);
        p('M4 220L44 220L49 248L19 239L6 243Z',
          is(12,13)?wash(220,246,trim,main,dark):satin(4,46),dark,1.8);
        line('M10 239L19 235L43 242M11 283Q48 296 65 271',sun,3.2);
        line('M14 243L38 259M12 251L32 263',contrast,2.5);
        crest(33,266,10);
        if(is(8,12,13)) bell(65,259,7);
        else pearl(63,263,5);
      } else {
        p('M7 222Q23 217 41 222L40 257Q58 263 59 281Q62 296 27 295Q5 295 4 284L8 255Z',
          silk(6,57,dark,main,light,main,dark),dark,2.2);
        p('M5 278Q28 292 58 278L58 290Q27 301 5 289Z',rain?trim:wash(278,297,main,dark),ink,1.8);
        p('M15 269Q34 246 53 269Q33 260 15 269',shine,null);
        p('M4 221L46 220L43 240Q26 245 6 240Z',rain?trim:satin(4,45),dark,1.7);
        line('M6 236L42 236',sun,2.6);
        if (winter) {
          for(let i=0;i<5;i++) dot(9+i*8,228,9,is(11)?silver(218,235):trim,dark,.7);
          crest(26,231,10);
        }
        if (is(15)) feather(42,266,39,.59,main,dark);
        else if(!rain) line('M8 244L42 258M40 243L10 256',cream,2.4);
        crest(36,265,9);
      }
    });
    return;
  }

  // The straight far leg lies on the ground. The near knee is bent, with its
  // toe lifted upwards. These share an ankle pivot when the player crawls.
  if (part==='low-shoes') {
    const sock = is(8,10,11,14,15,16,22) ? wash(27,115,light,main,dark) : ivory(32,111);
    const dance = skirt && !is(17,22);
    function boot(x,y,angle) {
      place(x,y,1,angle,()=>{
        const outline = dance ? 'M57 5L56 34Q37 49 6 37C-11 24 6 5 22 9Q41 21 48 2Z' :
          'M61 3L60 44Q23 50 7 34Q-9 16 6 3Q15 -4 32 4L46 1Z';
        p(outline,satin(0,59),dark,2.3);
        line('M4 11Q0 30 26 36M49 5L48 37',sun,3);
        line('M38 9L48 30M47 8L37 30',cream,2);
        if(dance) bow(47,8,13,trim,stone,.3);
        crest(24,23,11);
      });
    }
    p('M36 76Q60 74 93 79Q132 85 141 111Q117 132 81 115L26 98Z',sock,dark,2.3);
    boot(0,73,-.12);
    p('M77 28Q93 68 132 77L151 106Q134 120 111 118Q87 110 71 81L51 35Z',sock,dark,2.3);
    boot(40,1,.45);
  } else if (part==='low-bottom') {
    const outline=skirt?'M99 116Q89 84 112 76Q113 53 138 52Q146 33 173 41Q207 41 233 63L239 125Q168 153 115 134Q95 136 99 116Z':
      'M108 115Q94 85 130 62Q157 32 206 64L240 72L230 127Q126 154 108 115Z';
    p(outline,halo(156,56,99,light,main,dark),dark,2.8);
    clip(outline,()=>{
      if(skirt) {
        for(let i=0;i<3;i++) place(228-i*18,54+i*3,1,0,()=>{
          p('M-39 -17Q-93 10 -78 42Q-95 64 -57 99L34 77L-3 -18Z',cloth(-12,98),dark,1.9);
          line('M-43 -11Q-84 14 -68 45Q-84 63 -48 96',contrast,4);
        });
      } else {
        line('M116 53Q108 108 143 137M131 51Q125 110 156 143',contrast,6);
        line('M126 77Q172 58 191 82M143 105Q148 119 169 124',shade,3.5);
      }
      line('M206 47Q179 95 202 148',dark,19);
      line('M208 47Q181 95 204 148',sun,3.5);
      line('M195 47Q168 95 191 148',sun,3.5);
    });
    if (robe||is(15)) {
      p('M119 43L190 56L173 131L106 98Q123 75 119 43Z',satin(107,190),dark,2.1);
      line('M128 49Q130 79 115 95L167 121',sun,3);
    }
    crest(151,87,23); pearl(184,85,6);
  } else if(part==='low-top') {
    p('M186 115Q180 66 199 50L243 30Q258 20 278 44Q305 78 317 123L252 138L186 131Z',
      wash(28,133,light,main,dark),dark,2.5);
    p('M204 48Q246 39 277 95L255 121L207 100L195 80Z',satin(192,267),dark,2.2);
    line('M205 49Q201 84 247 103M222 39Q218 70 258 89',contrast,5);
    if(skirt) bow(224,76,32,trim,stone);
    crest(216,76,16);
  } else throw new Error('Unknown garment layer '+part);
}
