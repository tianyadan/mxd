import { Path2D } from '@napi-rs/canvas';

// Light, local colour, reflected colour, shadow and the colour of the ink.
const palette = {
  ivory: 'fffffd fffbe5 ffe5bd d79273 683128',
  snow: 'ffffff fffaff e2e4ff 9991c7 432647',
  ice: 'ffffff b7fbff 61c3ff 5666cd 182378',
  sky: 'ebffff 63f4ff 1b9de6 244cbb 172657',
  blue: 'b4eaff 527bff 3440c4 201778 170e42',
  tide: 'dbfff4 43f6db 12b3b5 16668f 122c5a',
  jade: 'e3ffbc 5cea94 06ac72 0d5a63 083846',
  leaf: 'f6ffa6 b8ec43 56b924 197344 193823',
  lime: 'ffffca e6fb58 a3d424 5f9215 314219',
  sun: 'ffffed fffb83 ffc62a ff7223 893816',
  gold: 'fffee2 ffdf61 ffaa1e d65e08 74280c',
  bronze: 'ffdd8f fc9746 c45a2d 79382c 471e20',
  sand: 'ffeda6 ffc774 f49c5f af5040 5b211f',
  red: 'ffdc9c ff6949 e81c2d 9b0a3d 4f102b',
  orange: 'fff993 ffac35 ff5d17 c51c1f 671121',
  pink: 'fff2f4 ffafb8 ff647a b72f64 64163c',
  rose: 'ffe5f7 ff77c2 ed3687 992482 531041',
  lilac: 'fff3ff e8b9ff b57efa 673abb 351551',
  violet: 'ffe3ff b575ff 7e36da 3b168e 21104e',
  plum: 'ffbdf5 b24cb0 702576 3a164c 250f2b',
  night: '99d1fd 5364a4 343472 1f174a 110f2d',
  steel: 'ffffff d6eef8 8ba6cb 4e537c 271d42',
  smoke: 'e8d4c8 98869a 655375 372443 1f1428',
  coal: '7486a8 45496e 282447 17132e 110a21',
  bark: 'ffca8b d87949 984030 5d2330 361826',
  cream: 'ffffee fff3db ffd8bb e09a8c 652735',
};
for (const [key, value] of Object.entries(palette)) palette[key] = value.split(' ').map(c => '#' + c);

const tau = Math.PI * 2;
const ink = '#29132b';
const white = '#fff';
const shape = d => typeof d === 'string' ? new Path2D(d) : d;
const tone = (name, index) => palette[name]?.[index] ?? name;

export function brush(c) {
  c.lineJoin = c.lineCap = 'round';

  function at(x, y, scale, degrees, draw, height = scale) {
    c.save();
    c.translate(x, y);
    c.rotate(degrees * tau / 360);
    c.scale(scale, height);
    draw();
    c.restore();
  }
  function mirror(x, y, draw, far = .88) {
    at(x, y, -far, 0, () => draw(-1), 1);
    at(x, y, 1, 0, () => draw(1));
  }
  function clip(d, draw) {
    c.save();
    c.clip(shape(d));
    draw();
    c.restore();
  }
  function line(d, color = ink, width = 3) {
    c.lineWidth = width;
    c.strokeStyle = tone(color, 4);
    c.stroke(shape(d));
  }
  // Cel shadows, an enamel rim and a narrow reflected light along the lower edge.
  function p(d, fill, width = 4, edge = tone(fill, 4)) {
    const path = shape(d);
    const colors = palette[fill];
    if (colors) {
      const [x, y, right, bottom] = path.computeTightBounds();
      const w = right - x, h = bottom - y;
      const paint = c.createLinearGradient(x + .28*w, y, x + .5*w, bottom);
      for (const [f, i] of [[0,0],[.22,1],[.55,2],[.89,3],[1,2]]) paint.addColorStop(f, colors[i]);
      c.fillStyle = paint;
      c.fill(path);
      const rim = Math.min(Math.max(Math.min(w,h)*.1, 3), 19);
      clip(path, () => {
        c.save();
        c.translate(-rim*.43, -rim*.44);
        line(path, colors[4]+'41', rim);
        c.restore();
        c.translate(rim*.27, rim*.29);
        line(path, colors[0]+'85', rim*.55);
        // The enclosing clip restores both transforms.
      });
    } else {
      c.fillStyle = fill;
      c.fill(path);
    }
    if (width > 0) line(path, edge, width);
    return path;
  }
  function oval(x,y,rx,ry,fill,width = palette[fill] ? 4 : 0,degrees = 0,edge = tone(fill,4)) {
    const d = new Path2D();
    d.ellipse(x, y, rx, ry, degrees*tau/360, 0, tau);
    return p(d,fill,width,edge);
  }
  function gleam(x,y,r,degrees = -27) {
    oval(x,y,r,r*.43,'#ffffffd9',0,degrees);
    oval(x+r*1.45,y-r*.29,r*.27,r*.27,'#ffffffb5');
  }
  function orb(x,y,r,fill,width = 3) {
    oval(x,y,r,r,fill,width);
    oval(x-r*.3,y-r*.36,r*.32,r*.22,white,0,-35);
    oval(x+r*.3,y+r*.42,r*.18,r*.1,tone(fill,0),0,-35);
  }
  function gem(x,y,r,fill,angle = 0,setting = true) {
    at(x,y,r/20,angle,()=>{
      if (setting) p('M0 -34L26 0L0 34L-26 0Z','gold',3);
      p('M0 -26L19 0L0 26L-19 0Z',fill,2);
      p('M0 -24L-8 -2L-18 0Z',tone(fill,0),0);
      p('M0 -24L18 0L6 -2Z',tone(fill,2),0);
      p('M0 24L-8 -2L-18 0Z',tone(fill,3),0);
      p('M0 24L6 -2L18 0Z',tone(fill,1),0);
      p('M-8 -2L0 -13L6 -2L0 10Z','#ffffff70',0);
      line('M-18 0L-8 -2L0 -24M6 -2L18 0','#ffffffc9',1.5);
    });
  }
  function star(x,y,r,fill = '#fffcb0',angle = 0) {
    at(x,y,r/25,angle,()=>{
      p('M0 -31Q4 -5 24 0Q4 4 0 31Q-4 5 -24 0Q-5 -5 0 -31Z',fill,palette[fill] ? 2 : 0);
      oval(0,0,3,7,white);
    });
  }
  function crown(x,y,s,stone,angle = 0) {
    at(x,y,s,angle,()=>{
      p('M-60 8L-77 -48Q-32 -35 -33 -13Q-28 -55 0 -76Q27 -57 33 -15Q38 -40 79 -51L60 8Q-3 25 -60 8Z','gold');
      p('M-60 -29Q-39 0 -22 -10Q-21 -35 -2 -55Q17 -35 21 -10Q45 -3 62 -32L50 -1L-50 1Z','red',2);
      p('M-61 -6Q-3 8 61 -7L59 10Q-3 29 -61 10Z','gold',3);
      for (const sign of [-1,1]) {
        orb(76*sign,-48,9,'sun');
        orb(38*sign,6,6,'ivory',1.5);
      }
      orb(0,-77,11,'sun');
      gem(-4,-8,22,stone);
    });
  }
  // Local origin is the centre of the iris. The upper lid angles toward the nose.
  function eye(x,y,s,fill,far = false,fierce = true,angle = 0) {
    at(x,y,s,angle,()=>{
      const d = fierce
        ? (far ? 'M-32 -30Q-8 -28 30 -9Q30 24 4 28Q-34 31 -32 -30Z' : 'M-34 -8Q-8 -24 34 -30Q36 26 -2 27Q-32 27 -34 -8Z')
        : 'M-31 3C-31 -46 33 -44 33 3C33 48 -31 48 -31 3Z';
      p(d,'snow',3.6,ink);
      clip(d,()=>{
        const dx = far ? -2 : -6;
        oval(dx,-3,24,29,fill,3,0,ink);
        oval(dx-3,-6,14,20,'#1d0a29');
        oval(dx-10,-11,7.5,7.5,white);
        oval(dx+12,7,3.8,3.8,white);
        oval(dx+1,18,7,2.5,tone(fill,0));
        if (fierce) line(far ? 'M-38 -26Q-9 -21 39 0' : 'M-40 1Q-3 -24 42 -22','#380f3880',7);
      });
      if (fierce) p(far
        ? 'M-44 -42Q-14 -39 34 -12Q35 -3 24 -4Q-10 -23 -33 -25Z'
        : 'M-42 -8Q2 -38 47 -39L34 -25Q6 -26 -29 -3Q-37 1 -42 -8Z',ink,0);
      else line('M-31 -6Q-22 -43 13 -29Q25 -24 32 -8',ink,5);
    },s*(fierce?1:1.06));
  }
  function grin(x,y,s,fangs = true) {
    at(x,y,s,0,()=>{
      const d = 'M-37 -13Q-6 -2 44 -18Q36 17 6 22Q-27 25 -37 -13Z';
      p(d,'#491027',4,ink);
      clip(d,()=>{
        oval(1,21,27,16,'pink',1);
        if(fangs) p('M-33 -16L-20 3L-10 -13L18 -14L24 -1L37 -19Z','ivory',2);
      });
    });
  }
  function nose(x,y,s,smile = true) {
    at(x,y,s,0,()=>{
      if (smile) line('M-1 6Q-1 26 -20 16M-1 11Q11 27 30 10',ink,3.6);
      p('M-17 -5Q-11 -13 17 -6Q17 3 -2 11Q-14 7 -17 -5Z','coal',2);
      oval(-7,-4,6,2,'#ffffef');
    });
  }
  function paw(x,y,s,fill,claw,angle = 0) {
    at(x,y,s,angle,()=>{
      p('M-57 8C-58 -12 -46 -22 -26 -26Q-13 -53 19 -45Q53 -40 54 10C57 34 34 37 21 32Q3 39 -20 32Q-54 36 -57 8Z',fill);
      line('M-20 30Q-31 9 -15 0M21 31Q9 12 22 3',tone(fill,4)+'bb',3);
      if(claw) for (let j=0;j<3;j++) {
        at(-39+38*j,17-j*2,.83,j*11-10,()=>p('M-14 6Q-15 18 -20 27Q1 26 12 8Q13 -18 -8 -10Z',claw,3));
      }
      gleam(-22,-23,10);
    });
  }
  function ear(x,y,s,fill,inside,angle = 0,flip = false) {
    at(x,y,flip ? -s : s,angle,()=>{
      p('M-46 6Q-53 -47 33 -110Q57 -48 37 5L19 24Z',fill);
      p('M-30 0Q-30 -40 24 -87Q37 -40 17 4Z',inside,2.5);
      p('M-36 1L-29 -32L-17 -19L-7 -45L-1 -29L17 -41L6 -6Z','ivory',1.4);
    },s);
  }
  function leaf(x,y,s,fill,angle = 0,width = s) {
    at(x,y,width,angle,()=>{
      p('M0 0Q-56 -33 6 -102Q7 -89 21 -68Q47 -29 0 0Z',fill,3);
      p('M0 -2Q-25 -28 5 -97Q-5 -61 0 -2Z',tone(fill,0)+'80',0);
      line('M0 -2Q-10 -26 0 -68M-5 -28L16 -50',tone(fill,4)+'9a',2.5);
      gleam(-13,-53,6,-72);
    },s);
  }
  function feather(x,y,s,fill,angle = 0,width = s) {
    at(x,y,width,angle,()=>{
      p('M0 0Q-42 -21 -15 -70L-12 -58Q1 -100 17 -126Q10 -95 24 -48L28 -62Q41 -5 0 0Z',fill,3);
      p('M0 -5Q-22 -35 13 -109Q-1 -52 0 -5Z',tone(fill,0)+'99',0);
      line('M0 -3Q-8 -34 5 -75',tone(fill,4)+'98',2.4);
    },s);
  }
  function flame(x,y,s,fill = 'orange',angle = 0) {
    at(x,y,s,angle,()=>{
      p('M0 0C-44 -3 -47 -31 -33 -61L-24 -43C-25 -84 22 -92 7 -135Q39 -103 26 -62L43 -78Q35 -58 45 -37Q49 -4 0 0Z',fill,3);
      p('M-1 -5Q-31 -10 -17 -46L-11 -35Q-12 -55 14 -80Q9 -46 23 -35L29 -49Q33 -15 -1 -5Z','sun',0);
      p('M-2 -6Q-16 -16 5 -43Q1 -31 13 -23Q19 -12 -2 -6Z','#fffce0',0);
    });
  }
  return {p,at,mirror,clip,line,oval,gleam,orb,star,gem,crown,eye,nose,grin,paw,ear,leaf,feather,flame};
}
