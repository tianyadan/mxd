// Flower-crowned stag • painted as separate rigid parts, never cut out of
// a flattened portrait. The smaller portrait is a render of the rest pose.
import { createCanvas } from '@napi-rs/canvas';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { brush } from './beasts-brush.mjs';
import { drawStag, stagMotion, stagParts } from '../web/flower-stag-rig.mts';

function painter(c) {
  const {p,line,at,oval,leaf,feather,gem,star,orb,gleam,eye,clip}=brush(c);
  function blossom(x,y,s,turn=0) {
    at(x,y,s,turn,()=>{
      for(let i=0;i<7;i++) at(0,0,1,i*360/7,()=>{
        p('M0 4C-9 -3 -21 -20 -12 -29Q-8 -33 0 -29Q8 -35 13 -27Q20 -19 0 4Z','ivory',2.3,'#804135');
        p('M0 0Q-8 -10 -6 -18Q-2 -14 -1 -18L1 -10L7 -18Q5 -5 0 0Z','#ffb849',0);
      });
      orb(0,0,10,'gold',2);
      star(1,-2,5);
    });
  }
  function garland(x,y,turn,s) {
    at(x,y,s,turn,()=>{
      leaf(0,0,.73,'jade',45);
      leaf(9,4,.67,'leaf',88);
      leaf(-9,4,.59,'jade',-64);
      leaf(-4,5,.63,'leaf',-24);
      blossom(32,-10,.60,-15);
      blossom(-25,0,.62,20);
      blossom(1,12,.94);
      orb(22,30,7,'gold',1.6);
      orb(-24,25,5,'sun',1.5);
    });
  }
  return {
    antlers(){
      // The two antlers sweep up and outward, leaving space around the ears.
      p('M-57 7C-108 -69 -141 -7 -172 -89Q-148 -73 -119 -74Q-150 -100 -138 -146Q-125 -109 -87 -98Q-99 -125 -81 -145Q-83 -113 -59 -99Q-34 -83 -33 -47Q-56 -66 -74 -66Q-14 -20 -19 6Z','gold');
      line('M-29 -7Q-54 -72 -102 -76Q-137 -90 -138 -130M-48 -70Q-81 -103 -80 -129','#fffde4',4);
      p('M-15 -3C39 -95 119 -41 147 -112Q157 -74 131 -48Q182 -57 199 -99Q212 -132 196 -159Q241 -142 227 -92Q261 -97 273 -142Q289 -99 255 -69Q305 -63 324 -103Q322 -42 251 -37Q212 -35 188 -22Q263 -14 269 11C149 -16 88 -7 34 11Z','gold');
      line('M5 -11C69 -61 164 -10 213 -88Q225 -113 207 -145M217 -63Q266 -77 273 -120M117 -46L142 -88M235 -52Q290 -44 315 -82','#fff9ad',4.8);
      line('M28 -2Q142 -31 183 -25Q204 -38 243 -42M-152 -69Q-114 -43 -96 -55','#b34a1699',5);
      p('M18 1Q72 -12 63 -68Q99 -47 75 0Z','sun',3);
      garland(-94,-59,-20,.85);
      garland(103,-38,-19,1.02);
      garland(247,-49,18,1.12);
      blossom(205,-102,.66);
      for(const [x,y] of [[-131,-115],[26,-41],[225,-136],[269,-89],[302,-62]]) star(x,y,12);
    },
    ear(){
      p('M-7 -13C29 -68 85 -39 125 -74Q115 9 13 4Z','ivory',5);
      p('M6 -9Q37 -46 104 -56Q82 -8 6 -9Z','sand',2);
      p('M5 -10L53 -35L41 -24L73 -32Q53 -9 5 -10Z','#fff9e1',0);
      orb(72,-13,7,'sun',2);
    },
    face(){
      p('M-112 -34Q-103 -86 -36 -78Q34 -82 66 -46L97 -56L76 -24Q103 -20 113 -30Q98 -5 75 -2Q95 22 104 16Q98 34 65 38Q70 59 92 66L37 61Q-31 43 -78 76Q-106 80 -120 58Q-148 39 -119 23Q-118 -4 -112 -34Z','ivory',5);
      p('M-107 -36Q-106 -73 -47 -75C3 -83 34 -72 65 -42L91 -51L65 -17L92 -19Q62 6 43 1Q54 24 83 30Q62 38 31 21Q10 11 -25 21Q-73 12 -97 39Q-78 -2 -107 -36Z','sand',1.5);
      p('M-137 38Q-127 27 -104 36Q-110 51 -127 54Z','bark',3);
      gleam(-126,37,5);
      line('M-126 52Q-94 60 -68 40M-72 40L-63 42','#6c3029',3);
      p('M-97 2Q-103 -19 -119 -18Q-113 -6 -96 10Z','#62202c',2);
      p('M-72 -1Q-40 -37 37 -48L69 -57Q55 -28 26 -22Q45 -15 55 -22Q28 -2 -12 -11Q-42 -14 -72 -1Z','ivory',3);
      p('M-68 -15Q-106 -52 -123 -59L-96 -60Q-112 -72 -106 -91Q-69 -62 -59 -71Q-42 -81 -6 -88L-24 -65Q10 -75 37 -68Q16 -68 -7 -48Q-49 -29 -68 -15Z','gold',4);
      gem(-66,-55,25,'jade',12);
      gleam(-75,-64,8);
      for(const [x,y] of [[23,24],[40,28],[33,37]]) star(x,y,6,'#ffc143');
    },
    eye(){
      eye(-4,0,.85,'jade',false,true);
      line('M-37 -2Q-12 -20 29 -22L39 -26Q33 -17 25 -15','#471929',4.3);
    },
    shut(){
      line('M-31 8Q-13 -6 29 0M-23 -11L-3 -7','#532834',6);
    },
    body(){
      p('M-128 -86Q-34 -49 62 -68Q143 -99 193 -26Q218 31 176 62L147 83L117 65L66 60Q19 84 -33 74L-81 93Q-165 48 -128 -86Z','ivory',5);
      p('M-111 -75Q-37 -49 61 -68Q145 -93 186 -30Q204 -2 193 25Q163 -5 148 15L153 2Q118 5 96 33L101 21Q55 67 -41 30Z','sand',0);
      line('M-26 67Q27 88 54 59M105 47Q84 18 107 0','#ac5b40',3);
      for(const [x,y] of [[76,4],[95,-9],[120,-6],[148,-25],[167,-11]]) oval(x,y,7,4,'#fff5ad',0,-15);
    },
    cape(){
      p('M-11 -21Q102 -6 152 -17C267 -53 237 64 301 48Q276 90 227 54Q249 86 204 99Q209 80 185 70L199 90Q64 33 -1 45Z','jade',5);
      p('M8 32C70 52 119 0 172 4Q211 -4 242 41Q195 23 167 46Q109 87 8 32Z','gold',3);
      p('M48 35Q130 28 150 12Q191 -1 210 23C164 9 146 80 48 35Z','jade',2);
      line('M74 38Q131 38 173 14','#fffca8',3);
      gem(128,38,18,'tide',-16);
      for(let i=0;i<6;i++) feather(155+i*12,10,.58,'jade',107+11*i,.51);
      garland(163,-5,24,.74);
    },
    mane(){
      p('M-112 -81Q-63 -63 8 -87C89 -114 82 -35 131 9L99 1Q120 36 133 39L102 32Q106 66 86 99L76 71Q68 116 29 134L30 110Q-20 134 -48 153Q-91 134 -101 95Q-90 113 -81 106Q-119 69 -123 29L-101 36Q-125 26 -128 -9Q-102 -12 -112 -81Z','ivory',4);
      p('M-90 -70Q-54 -78 -22 -91Q-72 -71 -77 -36L-95 -22Q-36 -27 4 -72Q-22 -7 -49 16Q-4 -2 17 -36Q3 16 -48 47Q-71 76 -65 99Q-126 39 -90 -70Z','#fffdf0',0);
      line('M-87 0Q-91 -27 -27 -56M-66 27Q-26 17 -8 -22M84 44Q75 75 48 96L53 80Q38 124 -11 134M76 -41Q68 8 51 10','#b97144a1',3.3);
      p('M-112 -58Q-63 -98 -28 -76C27 -58 67 -27 97 -76Q127 -50 114 0Q82 -17 46 25L12 52Q29 28 27 12Q-4 51 -62 54Q-23 12 -11 -20Q-36 -5 -77 2Q-61 -16 -59 -48Z','#92462532',0);
      p('M-125 5Q-100 8 -46 56Q-17 18 41 6Q96 -4 92 -69Q128 -60 128 -22Q131 22 72 44Q12 63 -35 99Q-62 66 -99 56Q-121 44 -125 5Z','gold',5);
      p('M-111 24L-47 70Q-3 26 57 16Q106 -3 108 -44Q118 -7 65 23Q-5 53 -32 80Q-105 44 -111 24Z','jade',2);
      gem(-49,62,29,'jade',10);
      gleam(-57,48,6);
      garland(89,-8,26,.79);
    },
    tail(){
      for(const [x,y,turn,length,width,color] of [
        [19,2,77,1.4,1.35,'jade'],[47,12,105,1.3,1.14,'leaf'],
        [25,15,94,1.42,1.51,'tide'],[7,22,104,1.32,1.37,'jade'],
      ]) feather(x,y,length,color,turn,width);
      p('M-11 -10Q18 -78 62 -73Q113 -64 119 -126C175 -65 102 43 15 20Z','ivory',4);
      p('M-2 -2Q50 -76 78 -55Q109 -56 131 -96Q108 -25 59 -23L87 -39Q71 -10 -2 -2Z','gold',2);
      gem(20,4,21,'tide',54);
    },
    thigh(){
      p('M-42 -20Q-11 -57 35 -32Q62 -4 44 34L26 85Q6 108 -20 89Q-52 32 -42 -20Z','ivory',4);
      p('M-40 1Q0 -11 45 -17Q49 20 31 42Q14 65 19 69Q0 61 -8 37L-15 44Q-31 16 -40 1Z','sand',0);
      line('M16 15Q40 30 11 43Q-8 47 -3 31Q-1 19 12 27','#fffacd',4.4);
    },
    leg(){
      p('M-21 0Q-1 -21 21 0L17 64L25 94L-26 86Q-13 54 -18 23Z','ivory',3.7);
      p('M-30 27L2 51L28 32L22 81L-19 89Z','gold',3);
      p('M-21 45L1 63L20 48L17 68L-20 76Z','jade',2);
    },
    hoof(){
      p('M-48 34Q-41 10 -19 1L13 -2L21 33Z','bark',4);
      line('M-22 35L-11 8','#57243d',3);
      gleam(-30,19,9,-45);
      p('M-33 15L-25 -13Q-1 -1 25 -10L24 13L-10 22Z','gold',2.8);
      gem(-8,8,9,'tide');
    },
    drop(){
      orb(0,-2,9,'sun',2);
      gem(0,31,20,'tide');
      for(const i of [-1,0,1]) feather(i*3,59,.3,'jade',180-i*24,.31);
    },
  };
}

export function stagSheet() {
  const sheet=createCanvas(1024,658);
  const c=sheet.getContext('2d');
  const paint=painter(c);
  for (const [key,[x,y,w,h,left,top]] of Object.entries(stagParts)) {
    c.save();c.translate(x-left,y-top);
    paint[key]();
    c.restore();
    const data=c.getImageData(x,y,w,h).data;
    for(let i=0;i<w*h;i++){
      if ((i<w||i>=w*(h-1)||i%w===0||i%w===w-1) && data[4*i+3]>12)
        throw new Error('Stag sprite edge: '+key+' @ '+(i%w)+','+Math.floor(i/w));
    }
  }
  return sheet;
}

export async function buildFlowerStag(output) {
  const atlas=stagSheet();
  const portrait=createCanvas(690,606);
  const c=portrait.getContext('2d');
  c.translate(275,598);
  drawStag(c,atlas,stagMotion({kind:'idle',t:0},0,true),true);
  const dir=path.join(output,'boss');
  await mkdir(dir,{recursive:true});
  for(const [name,canvas] of [['01',portrait],['01-rig',atlas]]) {
    const dest=path.join(dir,name+'.webp'),tmp=dest+'.'+process.pid+'.tmp';
    await writeFile(tmp,await canvas.encode('webp',96));
    await rename(tmp,dest);
  }
}
