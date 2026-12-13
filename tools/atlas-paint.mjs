import { Path2D, createCanvas } from '@napi-rs/canvas';

export const tau = Math.PI * 2;
export const gold = ['#90411a', '#ffe281', '#fffad6', '#ffbd41', '#b4501a'];
export const bronze = ['#51253e', '#c26941', '#ffcc7b', '#a54a30', '#632038'];
export const jade = ['#06414d', '#16a980', '#88eff5', '#219dad', '#283479'];
export const pearl = ['#69568a', '#dcc2c3', '#fffddb', '#f4d6a6', '#967295'];

// Each plate owns its random stream. Regenerating a single missing file must
// give the same lights, foliage and clouds as a clean build of the whole map.
export function illustration(canvas, seed) {
  const c = canvas.getContext('2d');
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const random = (lo = 0, hi = 1) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return lo + (hi - lo) * seed / 4294967296;
  };
  const pick = (items) => items[Math.floor(random(0, items.length))];
  function repeat(count, draw) { for (let i = 0; i < count; i++) draw(i); }
  function paint(fill, stroke, width = 1, path) {
    if (fill) {
      c.fillStyle = fill;
      if (path) c.fill(path);
      else c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = width;
      if (path) c.stroke(path);
      else c.stroke();
    }
  }
  function path(d, fill, stroke, width) { paint(fill, stroke, width, new Path2D(d)); }
  function line(x, y, u, v, stroke, width) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    paint(null, stroke, width);
  }
  function poly(points, fill, stroke, width) {
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.closePath();
    paint(fill, stroke, width);
  }
  function rect(x, y, w, h, fill, stroke, width, r = 0) {
    if (!stroke && !r) {
      c.fillStyle = fill;
      c.fillRect(x, y, w, h);
      return;
    }
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    paint(fill, stroke, width);
  }
  function oval(x, y, rx, ry, fill, stroke, width, angle = 0) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, angle, 0, tau);
    paint(fill, stroke, width);
  }
  function at(x, y, scale, draw, angle = 0, aspect = 1) {
    c.save();
    c.translate(x, y);
    if (angle) c.rotate(angle);
    c.scale(scale * aspect, scale);
    draw();
    c.restore();
  }
  function fade(alpha, draw) {
    c.save();
    c.globalAlpha *= alpha;
    draw();
    c.restore();
  }
  function clip(d, draw) {
    c.save();
    c.clip(new Path2D(d));
    draw();
    c.restore();
  }
  function stops(g, colors) {
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  const vertical = (a, b, ...colors) => stops(c.createLinearGradient(0, a, 0, b), colors);
  const across = (a, b, ...colors) => stops(c.createLinearGradient(a, 0, b, 0), colors);
  const radial = (x, y, r, ...colors) => stops(c.createRadialGradient(x, y, 0, x, y, r), colors);
  function glow(x, y, r, color, intensity = 1, stretch = 1) {
    c.save();
    c.globalAlpha *= intensity;
    c.translate(x, y);
    c.scale(1, stretch);
    rect(-r, -r, 2*r, 2*r, radial(0, 0, r, color, color + '44', color + '00'));
    c.restore();
  }
  function jewel(x, y, r, color = '#ffc755') {
    oval(x, y, r, r, radial(x-r*.33, y-r*.4, r*1.5, '#ffffee', color, '#632149'), '#552640', .8);
    oval(x-r*.33, y-r*.44, r*.25, r*.16, '#ffffffd8');
  }
  function star(x, y, size, color = '#fffdd5') {
    glow(x, y, size*2.2, color, .65);
    at(x, y, size, () => path('M0 -1.2Q.06 -.08 .87 0Q.06 .08 0 1.2Q-.06 .08 -.87 0Q-.06 -.08 0 -1.2', color));
  }
  function dust(count, color, y0 = 0, y1 = 494, x0 = 0, x1 = 1280) {
    repeat(count, () => {
      const x = random(x0, x1), y = random(y0, y1), r = random(.4, 2.3);
      if (r > 2.15) star(x, y, r*random(2, 5), color);
      else {
        if (r > 1.75) glow(x, y, r*6, color, .5);
        oval(x, y, r, r, color + pick(['77','af','ff']));
      }
    });
  }
  function sky(...colors) { rect(0, 0, 1280, 720, vertical(0, 470, ...colors)); }
  function moon(x, y, r, color = '#ffffbd', night = false) {
    glow(x, y, r*5, color, .58);
    glow(x, y, r*1.7, color, .85);
    oval(x, y, r, r, vertical(y-r, y+r, '#ffffff', color), '#ffffef', 2);
    if (night) {
      repeat(15, () => {
        const a = random(0, tau), d = random(0, r*.77), w = random(.03, .18)*r;
        oval(x + Math.cos(a)*d, y + Math.sin(a)*d, w, w, '#6887cc18');
      });
    }
  }
  function cloud(x, y, scale, shadow, light = '#ffffee') {
    at(x, y, scale, () => {
      oval(0, 2, 156, 9, shadow);
      const puff = (u, v, r) => {
        const fill = radial(u-r*.25, v-r*.6, r*1.7, light, shadow, shadow);
        oval(u, v, r*1.16, r, fill);
        repeat(8, () => {
          const a = random(Math.PI, tau), p = r*random(.13, .35);
          oval(u+r*Math.cos(a), v+r*.8*Math.sin(a), p, p, fill);
        });
      };
      puff(-26, -34, 45);
      for (let j = -5; j <= 5; j++) {
        const r = random(18, 47) * (1 - Math.abs(j)/7);
        puff(j*21, -r*.6, r);
      }
      repeat(12, () => {
        const w = random(13, 86);
        oval(random(-150, 150), random(4, 24), w, random(.6, 2.3), shadow);
      });
    });
  }
  function clouds(y, shadow, light, n = 9) {
    fade(.8, () => repeat(n, i => cloud(1280*i/(n-1), y+random(-70, 69), random(.4, 1.25), shadow, light)));
  }
  function mist(y, color, height = 120) {
    rect(0, y-height, 1280, height*2, vertical(y-height, y+height, color+'00', color, color+'00'));
  }
  function rays(x, color = '#ffffd6', alpha = .12, drift = -200) {
    repeat(15, () => {
      const u = random(x-240, x+240), v = u + drift + (u-x)*.9;
      const w = random(2, 52);
      fade(random(.12, 1)*alpha, () => poly([u,0,u+w,0,v+w*3,480,v,480], vertical(0, 480, color, color+'00')));
    });
  }
  function birds(x, y, color, scale = 1) {
    repeat(8, i => at(x+i*26, y+random(-32, 32), random(.35, 1)*scale,
      () => path('M-17 -6Q-6 -7 0 -1Q9 -8 19 -5Q6 -4 0 3Q-8 -4 -17 -6', color), random(-.35, .35)));
  }
  // The ridges are displaced at two frequencies to break up each silhouette.
  function ridge(y, depth, color, light, snow = false) {
    const peaks = [];
    for (let x = -230; x < 1520; x += random(95, 208)) peaks.push([x, y-random(.32, 1)*depth]);
    const edge = [];
    for (let i = 1; i < peaks.length; i++) {
      const [u,v] = peaks[i-1], [x,h] = peaks[i];
      for (let j = 0; j < 24; j++) {
        const t = j/24;
        edge.push(u+(x-u)*t, v+(h-v)*t+Math.sin(t*Math.PI)*depth*.21+random(-5,5));
      }
    }
    poly([...edge, 1590,y,-230,y], vertical(y-depth, y, color, light));
    for (let i = 0; i < edge.length-2; i += 2) {
      const [x,v,u,h] = edge.slice(i,i+4);
      if (h <= v) continue;
      const size = random(8, 50);
      fade(random(.22, .84), () => poly([x,v,u,h,u-size*.5,h+size], snow && v<y-depth*.67?'#fffaff':light));
    }
    fade(.72, () => mist(y, light, depth*.57));
  }
  function rock(x, y, w, h, body, lit, shade) {
    at(x, y, 1, () => {
      const tip = random(-.48, .36)*w;
      const shoulder = random(.60,.93)*w, crest = -random(.60,.99)*h;
      const cleft = random(-.18,.28)*w, base = -random(.07,.57)*h;
      poly([-w,-.14*h,-.76*w,crest,tip,-h,shoulder,-.79*h,w,-.42*h,.91*w,.22*h,-.91*w,.25*h], vertical(-h,.1*h,body,shade));
      poly([-w,-.14*h,-.76*w,crest,tip,-h,cleft,base,-w*.42,-h*.56], vertical(-h,base,lit,body));
      poly([tip,-h,shoulder,-.79*h,w,-h*.42,cleft,base], across(tip,shoulder,lit,body));
      poly([shoulder,-h*.79,w,-h*.42,w*.91,.22*h,w*.29,-h*.18], shade);
      line(-w*.76,crest,tip,-h,'#fff8c060',1.6);
      line(cleft,base,tip,-h,'#fffac546',1);
      poly([tip,-h,cleft,base,cleft-w*.05,base-h*.12], '#1a112730');
      repeat(13, () => {
        const u = random(-.56,.54)*w, v = random(-.63,-.09)*h;
        poly([u,v,u+random(1,9),v-3,u-1,v+random(3,13)],pick(['#14102629','#fdfdf31d']));
      });
    }, random(-.12,.12), pick([-1,1]));
  }
  function outcrop(x, y, w, h, body, light, shade) {
    oval(x,y+h*.56,w*.9,h*.49,shade);
    for (let i = -4; i <= 4; i++) {
      const top = y+random(-.02,.11)*h+Math.abs(i)**3*h*.002;
      rock(x+i*w*.21, y+h, w*random(.2,.32), y+h-top, body, light, shade);
    }
    repeat(17, () => {
      const v = random(.3,1)*h;
      rock(x+random(-.9,.9)*w, y+v, random(.05,.16)*w, random(.16,.31)*h, body, light, shade);
    });
  }
  function water(y, top, deep, glint) {
    const h = 510-y;
    const mirror = createCanvas(1280, h);
    mirror.getContext('2d').drawImage(canvas, 0, y-h, 1280, h, 0, 0, 1280, h);
    rect(0, y, 1280, h, vertical(y, 510, top, deep));
    fade(.36, () => {
      for (let i = 0; i < h; i += 2) {
        const offset = random(-1,1)*(1+i/h*11);
        c.drawImage(mirror, 0,h-i-2,1280,2,offset,y+i,1280,2);
      }
    });
    repeat(470, () => {
      const u = random(0, 1280), v = random(y, 510), t = (v-y)/h;
      fade(random(.12,.87), () => oval(u, v, random(2, 33)*(t+.6), random(.4,1.8), pick([top, deep, glint, glint])));
    });
    dust(35, glint, y, 492);
  }
  // Clusters run from cool leaf shadows to isolated lit tips.
  function foliage(x, y, size, colors, spikes = false) {
    const [shadow, mid, light] = colors;
    oval(x, y, size, size*.45, shadow);
    repeat(51, i => {
      const u = random(-1, 1), v = -Math.sqrt(1-u*u)*random(.12, .79), w = random(.09,.31)*size;
      const a = u*1.25+random(-.55,.55);
      const color = i<14 ? shadow : v<-.5 && i%2 ? light : mid;
      oval(x+u*size, y+v*size, w*(spikes ? .2 : .55), w, color, null, 1, a);
      if (i%4 === 0) oval(x+u*size-1, y+v*size-w*.33, w*.15, w*.69, light, null, 1, a);
    });
  }
  function blossom(x, y, size, color) {
    repeat(5, i => {
      const a = tau*i/5;
      oval(x+size*Math.sin(a)*.58, y-size*Math.cos(a)*.58, size*.36, size*.55, color, '#7e2e6c5f', .65, a);
      oval(x+size*Math.sin(a)*.74, y-size*Math.cos(a)*.74, size*.18, size*.25, '#ffffff8a', null, 1, a);
    });
    jewel(x, y, size*.32);
  }
  function verge(x, y, w, colors, flowers = []) {
    repeat(12, () => foliage(x+random(-w,w), y+random(-5,5), random(17, 49), colors, true));
    if (flowers.length) repeat(25, () => blossom(x+random(-w,w), y-random(3,29), random(3, 10), pick(flowers)));
  }
  function lantern(x, y, s, shade = '#ff672d') {
    line(x, 0, x, y, '#51213d', 2*s);
    at(x, y, s, () => {
      glow(0, 27, 82, shade, .67);
      line(0, 53, 0, 83, shade, 6);
      jewel(0, 64, 5);
      rect(-14, 0, 28, 55, across(-14, 14, ...gold), '#612630', 2, 4);
      oval(0, 28, 23, 24, radial(-3, 24, 28, '#ffffe5', '#ffdd62', shade), '#79332c', 2);
      for (const w of [9, 16]) oval(0, 28, w, 23, null, '#ae37165e', 1.5);
      glow(0, 24, 35, '#fffa94', .54);
    });
  }
  return { c, random, pick, repeat, path, line, poly, rect, oval, at, fade, clip, vertical, across, radial,
    glow, jewel, star, dust, sky, moon, cloud, clouds, mist, rays, birds, ridge, rock, outcrop, water, foliage, blossom, verge, lantern };
}
