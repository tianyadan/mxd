// Flight sprites are deliberately separate from the equipment illustrations.
// The live trail and contact burst use these same colour stops and tier keys.
import { createCanvas, Path2D } from '@napi-rs/canvas';
import { mkdir, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { require as loadTs } from 'tsx/cjs/api';

const { palette, festivalMotifs } = loadTs('../web/projectile.ts',import.meta.url);
const { artIndex, steps } = loadTs('../web/weapon-forms.ts',import.meta.url);
const tau = Math.PI*2;
const ink='#4c2342', copper='#8d400e', white='#ffffed';
const gold=['#fffac3','#ffbe1e','#fff9aa','#ffb111','#b64613','#ffd346'];
const pearl=['#ffffff','#bfe7ff','#fcffff','#a5d8ff','#6580bf','#a6f4ff'];
const sea=['#f1ffef','#6dffda','#00bdbd','#2579b3','#5933a5'];
const berry=['#fffcbd','#ff84a1','#ff3383','#bc1552','#750e57'];

function illustration(stage,[light,shade,accent]) {
  const source=createCanvas(1280,1280), c=source.getContext('2d');
  c.translate(640,640);
  c.scale(2,2);
  c.lineJoin=c.lineCap='round';
  const final=stage===6, metal=stage>=4 ? gold : pearl;
  const tones=[white,light,accent,shade];
  function pose(x,y,size,angle,paint) {
    c.save(); c.translate(x,y); c.rotate(angle); c.scale(size,size); paint(); c.restore();
  }
  function pair(draw) {
    draw(); c.save(); c.scale(-1,1); draw(); c.restore();
  }
  function around(n,start,draw) {
    for(let i=0;i<n;i++) pose(0,0,1,start+i*tau/n,()=>draw(i));
  }
  function blend(g,colors) {
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
    return g;
  }
  const linear=(x,y,u,v,colors)=>blend(c.createLinearGradient(x,y,u,v),colors);
  const satin=(top,bottom,colors)=>linear(0,top,0,bottom,colors);
  const radial=(x,y,r,colors)=>blend(c.createRadialGradient(x,y,0,x,y,r),colors);
  function path(d,fill,edge,width=5) {
    const p=typeof d==='string'?new Path2D(d):d;
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke(p);}
  }
  function line(d,color,width) { path(d,null,color,width); }
  function oval(x,y,w,h,fill,stroke,width,a=0) {
    const p=new Path2D();p.ellipse(x,y,w,h,a,0,tau);path(p,fill,stroke,width);
  }
  function bead(x,y,r,colors) {
    oval(x,y,r,r,radial(x-r*.33,y-r*.48,r*1.55,colors),ink,Math.max(2,r*.11));
    oval(x-r*.29,y-r*.5,r*.28,r*.13,white,null,0,-.42);
  }
  function star(x,y,r,colors=gold,twist=0) {
    pose(x,y,r/50,twist,()=>{
      path('M0 -50L17 -18L51 -13L26 14L30 46L0 31L-30 46L-26 14L-51 -13L-17 -18Z',
        linear(-12,-42,12,45,colors),ink,6);
      around(5,0,()=>path('M0 -44L11 -14L0 0Z','#fffceaae'));
    });
  }
  function gleam(x,y,r,color=light) {
    pose(x,y,r/30,0,()=>{
      oval(0,0,50,50,radial(0,0,50,['#ffffff',color+'b0',color+'00']));
      path('M0 -34Q2 -2 27 0Q3 2 0 34Q-3 2 -27 0Q-3 -2 0 -34Z','#fff',color,1.5);
    });
  }
  function bow(x,y,size,colors) {
    pose(x,y,size,0,()=>{
      pair(()=>{
        path('M3 -8C46 -101 97 -83 85 -20Q81 0 11 4L0 0Z',satin(-70,6,colors),ink,6);
        path('M20 -6Q70 -49 73 -28Q68 -13 20 -6Z',colors[3]);
        line('M38 -45Q57 -64 68 -56',white,5);
      });
      bead(0,0,20,colors);
    });
  }

  function bubble(x,y,r) {
    pose(x,y,r/180,0,()=>{
      oval(0,0,180,180,radial(-5,-8,194,['#ffffff00',light+'11','#b6f7ff42',accent+'bd']),
        linear(-118,-161,109,154,['#4e68ae','#21e4eb','#ff96cf','#ffeb98','#c37bff','#1183c8']),10);
      oval(0,0,173,173,null,'#ffffffe1',4);
      path('M-147 -47C-113 -170 30 -196 117 -116Q51 -151 -35 -104Q-82 -128 -147 -47Z',
        linear(-119,-66,81,-136,['#ffe8bc82','#fffaff','#c8f9ff4a']));
      path('M-109 114C-46 155 35 158 137 72Q37 221 -109 114Z',
        linear(-99,129,115,83,['#ffffffcf','#ffd9f8','#bbffff90']));
      oval(-101,-91,39,17,'#fff',null,0,-.71);
      oval(-139,-39,11,16,'#fff',null,0,.31);
      oval(124,77,13,25,white,null,0,.61);
    });
  }

  function celebration() {
    // The last three bubbles carry a tiered strawberry cake.
    if(stage>=2) bubble(-146,113,44);
    if(stage>=3) bubble(171,-69,39);
    if(stage>=5) { bubble(-112,-151,33); bubble(132,130,43); }
    bubble(0,0,180);
    pose(0,4,1,-.16,()=>{
      const wrapping=final?gold:stage===2||stage===5?sea:stage===3?['#ffecf8','#d08bff','#b05ec6','#77368f']:berry;
      if(stage<4) {
        path('M-83 -24H83V77Q83 90 70 90H-70Q-83 90 -83 77Z',linear(-82,-28,72,83,wrapping),ink,6);
        path('M-81 3Q-10 37 81 15V-17H-81Z','#5814575f');
        path('M-95 -44Q-95 -54 -84 -54H84Q95 -54 95 -44V-8H-95Z',satin(-56,-6,wrapping),ink,6);
        const ribbon=stage===3?sea:gold;
        path('M-20 -54H20V90H-20Z',satin(-55,90,ribbon),copper,3);
        bow(0,-47,.88,ribbon);
        if(stage>=2) star(0,30,36,stage===2?berry:gold);
        if(stage===3) pair(()=>{ star(55,18,13,pearl);star(47,65,11); });
      } else {
        oval(0,72,115,35,satin(34,104,metal),ink,5);
        for(let i=0;i<(stage===4?1:2);i++) {
          pose(0,18-i*60,i ? .67 : 1,0,()=>{
            path('M-99 -28H99V42C99 86 -99 86 -99 42Z',satin(-24,75,wrapping),ink,6);
            line('M-94 25Q0 53 94 25','#ffe9b1',11);
            path('M-99 -31C-99 -77 99 -77 99 -31V-6Q82 27 65 -4Q45 -30 38 8Q23 36 -1 8Q-14 -13 -21 4Q-41 30 -59 -4Q-68 -14 -77 -2Q-99 10 -99 -31Z',
              satin(-68,26,['#fffdf6','#fffecd','#ffa69f']),ink,4);
            for(let j=-2;j<=2;j++) bead(j*31,-33-Math.abs(j)*4,16,berry);
          });
        }
        star(0,stage===4?-70:-98,45);
        if(final) pair(()=>star(64,-63,22,sea,.25));
      }
    });
    gleam(-135,-110,26,'#fffcdc');gleam(130,120,21,'#ffaeec');
  }

  function porcelain() {
    const glazes=[
      ['#f4ffe9','#bcf9d2','#76cfc2','#286686','#4d3063'],
      ['#fffadc','#d3faff','#80bdfa','#2160cb','#0b297e'],
      ['#9bfff4','#3ec0ff','#286bda','#003676','#4d158c'],
      ['#babdff','#986cff','#5837bf','#250869','#9360ce'],
      ['#86ffcd','#43e4a1','#019f84','#03614e','#133763'],
      gold,
    ];
    const glaze=glazes[stage-1],rim=gold;
    pose(0,12,.97,-.09,()=>{
      // The back crest, lip and foreground splash overlap in that order.
      path('M-97 -100C-188 -91 -192 -189 -238 -143C-205 -228 -135 -168 -109 -151C-112 -189 -131 -205 -150 -212Q-95 -227 -55 -155C-30 -254 54 -252 67 -207Q28 -224 14 -149C76 -203 115 -165 185 -212Q185 -134 102 -93Z',
        satin(-238,-103,sea),shade,5);
      path('M-185 -189Q-110 -107 -72 -168Q-52 -86 -5 -143Q18 -174 38 -103H-142Z','#ffffffa6');
      if(stage>=3) pair(()=>bead(140,-201,17,tones));
      oval(0,135,83,26,satin(110,162,rim),ink,6);
      const urn='M-112 -101C-125 -59 -178 -37 -161 58C-153 119 -78 147 0 147C78 147 153 119 161 58C178 -37 125 -59 112 -101Z';
      path(urn,radial(-61,-28,234,glaze),ink,8);
      pair(()=>{
        const ring='M130 -67C204 -71 189 31 147 4L127 -38Z';
        line(ring,ink,26);line(ring,satin(-70,11,gold),16);
        bead(132,-58,26,gold);
      });
      line('M-115 -82Q0 -31 115 -82',ink,13);
      line('M-115 -82Q0 -31 115 -82',satin(-92,-53,rim),9);
      oval(0,-100,138,36,satin(-140,-63,rim),ink,6);
      oval(0,-110,120,24,satin(-129,-83,['#194570','#24b7ff','#d0ffff']),ink,3);
      path('M-112 -108Q-76 -131 -15 -107Q18 -95 113 -113Q43 -70 -112 -108Z','#9fffff');
      line('M-93 -105Q-71 -93 -26 -96',white,5);
      pair(()=>{
        line('M110 -27Q139 -10 132 19','#ffffffa8',11);
        if(stage>=2) {
          line('M43 84Q91 21 122 58Q128 83 97 78Q108 59 127 92',copper,12);
          line('M43 84Q91 21 122 58Q128 83 97 78Q108 59 127 92',white,6);
        }
      });
      const radius=stage>=3?77:61;
      oval(0,30,radius,radius,satin(-35,92,rim),ink,6);
      oval(0,30,radius-12,radius-12,radial(-15,16,radius,sea),copper,4);
      pose(0,30,.82,0,()=>around(5,0,()=>{
        path('M0 0Q-27 -21 0 -48Q27 -21 0 0Z',satin(-43,0,stage===1?berry:pearl),shade,2);
      }));
      bead(0,30,12,gold);
      if(stage>=4) star(0,30,32);
      if(stage>=5) {
        pair(()=>{
          path('M85 110C166 55 193 65 210 -61C243 -2 228 85 185 86Q222 70 234 26Q234 135 85 110Z',
            satin(-60,128,tones),shade,5);
          line('M181 77Q206 52 209 14',white,4);
        });
      }
      gleam(-109,-76,20);gleam(44,99,24);
    });
  }

  function medic() {
    const mint=final?gold:stage===5?['#ffffef','#befc85','#48dd9e','#0b917b']:
      ['#efffff','#c3fffb','#57eddb','#0a86a8','#5785dc'];
    // A streak of mint light encloses a star and a white healing emblem.
    if(stage>=2) {
      pairVertical(()=>{
        for(let i=0;i<(stage>=4?3:1);i++) pose(-28,-19,.94-i*.12,.14+i*.37,()=>{
          path('M0 9Q-48 -45 -147 -45Q-105 17 0 9Z',satin(-46,10,tones),shade,4);
          path('M-8 5L-130 -36L-70 -8Z',white);
        });
      });
    }
    const body='M-47 -31L208 -27Q238 -23 263 -8C202 15 151 74 37 67L-52 20Z';
    path(body,satin(-31,67,final?gold:pearl),ink,7);
    path('M-27 6Q140 4 245 -9Q153 52 42 44Z',linear(18,5,177,45,mint),shade,3);
    line('M30 55Q109 81 248 -5',white,5);
    path('M63 -20L94 -22L54 37L19 21Z M108 -21H123L78 37H64Z','#ffffff95');
    path('M-33 -30Q-178 -52 -219 -22Q-255 -3 -217 17L-43 27Z',satin(-44,27,mint),ink,7);
    line('M-205 -15L-75 -16',white,7);
    if(stage>=3) {
      for(let i=0;i<3;i++) line('M'+(-177+i*24)+' -31l-13 45',shade,7);
      star(-211,1,34,metal);
    }
    if(stage>=5) {
      pose(-26,0,1,0,()=>around(4,0,()=>{
        path('M-26 -30L0 -100L26 -30Z',satin(-100,-36,metal),ink,5);
        path('M0 -89L0 -47L16 -47Z',accent);
      }));
    }
    bead(-26,0,62,metal);
    bead(-26,0,49,sea);
    pose(-26,0,1,0,()=>around(4,Math.PI/4,()=>bead(0,-24,17,['#ddff88','#55fc96','#039573'])));
    path('M-38 -38H-14V-12H12V12H-14V38H-38V12H-64V-12H-38Z',white,'#0d738b',4);
    gleam(166,-26,32);gleam(-78,-33,21);
  }

  function pairVertical(draw) {
    draw(); c.save(); c.scale(1,-1); draw(); c.restore();
  }
  function orchard() {
    const red=['#ffb583','#ff5742','#ed1839','#9f1043','#e56654'];
    const peel=final?gold:stage===2?['#ffef97','#ffbe31','#ff6a22','#c1330a','#ff9c2b']:
      stage===3?['#ffffad','#cbfc3a','#61ce1c','#0c883f','#c3f53f']:red;
    const circle=stage>=3;
    if(circle) oval(0,0,221,76,null,accent,12,-.38);
    pose(0,7,.99,-.15,()=>{
      path('M0 -113C-74 -157 -172 -97 -155 15C-143 107 -93 166 -39 151Q0 139 39 151C93 166 143 107 155 15C172 -97 74 -157 0 -113Z',
        radial(-67,-65,244,peel),ink,8);
      path('M-129 -2Q-116 87 -52 122Q-86 71 -94 5Z','#ffffce44');
      oval(-85,-71,41,22,'#fff6cb',null,0,-.56);
      oval(-116,-35,16,9,white,null,0,-.81);
      oval(-5,-92,46,15,'#680c324c');
      line('M0 -91Q-7 -149 34 -180',ink,23);
      line('M-3 -99Q-9 -144 30 -181','#b55d26',13);
      const leaf=(x,y,k,a)=>pose(x,y,k,a,()=>{
        path('M0 0Q41 -78 137 -33Q92 41 0 0Z',satin(-51,16,['#eaff9b','#a4e944','#38b535','#0a8653']),ink,6);
        path('M0 0L127 -32L81 -9L79 -24Z','#f3ffab');
      });
      leaf(0,-124,1,-.21);
      if(stage>=2) leaf(-3,-122,.79,-2.38);
      if(stage>=4) {
        star(20,5,70,final?berry:gold,.15);
        star(19,4,39,pearl,.15);
      }
      gleam(-121,22,25);
    });
    if(circle) pose(0,0,1,-.38,()=>{
      const arc='M-221 0C-221 102 221 102 221 0';
      line(arc,copper,16);line(arc,satin(0,75,gold),11);line(arc,white,3);
      bead(204,29,25,berry);
      if(stage>=4) {
        bead(-166,50,37,gold);
        if(stage>=5) {
          bead(-135,76,22,['#e8fcff','#7a85ff','#382276']);
          bead(-196,80,16,['#f6ffa9','#89ec57','#387416']);
          star(159,53,27,gold,.41);
        }
      }
    });
    gleam(107,62,29,'#fff4a4');
  }

  function whirl() {
    const n=stage+2;
    // Rotational symmetry keeps the axis stable while the feather tips spin.
    around(n,-.23,i=>{
      const green=['#f1ffec','#7bffc1','#10e6c4',shade];
      const colour=final ? (i%2?gold:sea) : (i%2?green:[white,light,'#4cead0',shade]);
      pose(0,0,1.04-.035*(stage-1),0,()=>{
        path('M-20 -26Q-64 -99 -36 -158L-25 -136Q-27 -178 27 -212L23 -186Q69 -229 143 -217Q125 -135 67 -116L91 -116Q71 -78 28 -64L48 -63Q15 -22 -20 -26Z',
          linear(-40,-110,83,-69,colour),ink,6);
        path('M-7 -43Q-18 -149 132 -210Q-20 -117 7 -49Z',final?'#fffcd3':'#fffff5');
        path('M-31 -140L-15 -75L-17 -103Z M13 -122L88 -177L20 -145Z M10 -69L63 -95L40 -70Z',light);
        if(stage>=3) {
          path('M33 -159Q87 -205 121 -197Q94 -160 65 -151Z',satin(-204,-150,metal),copper,3);
          bead(74,-176,14,final?berry:sea);
        }
        if(stage>=4) path('M-74 -112Q-54 -208 99 -248Q-7 -240 -74 -112Z',satin(-248,-112,tones));
      });
    });
    if(stage>=5) around(4,.31,()=>gleam(0,-203,24));
    bead(0,0,67,metal);
    bead(0,0,50,sea);
    around(3,.2,()=>path('M0 0Q-38 -27 21 -36Q-13 -27 2 -3Z',white));
    bead(0,0,16,gold);
  }

  function comet() {
    // The gilt cap points along the path. Loose strands flow to the left.
    const bristles=final?gold:stage===2||stage===4?['#a6ecff','#6f69f8','#3745cd','#21176a','#589be4']:
      stage===5?['#c8fffd','#3edcc7','#2995a8','#231677','#db91ff']:
      ['#ffcbff','#c589ff','#6851d6','#302381','#9048c2'];
    const handle='M-111 -22Q-41 -14 67 -27Q145 -33 191 -9L188 14Q112 -6 50 9Q-38 20 -111 11Z';
    path(handle,satin(-27,16,metal),ink,7);
    line('M-57 -8Q99 -29 169 -7',shade,6);
    if(stage>=3) {
      for(let i=0;i<3;i++) line('M'+(35+i*22)+' -24l11 28',copper,7);
      star(61,-7,23,metal);
    }
    const tufts=stage>=4?3:2;
    for(let i=-tufts;i<=tufts;i++) pose(-82,0,1-.105*Math.abs(i),i*.213,()=>{
      path('M0 8Q-129 99 -196 16Q-115 44 -158 -29Q-96 -58 0 -17Z',
        satin(-38,56,bristles),ink,6);
      path('M-14 -8Q-106 -6 -172 26Q-89 10 -23 10Z',white);
    });
    if(stage>=2) {
      pairVertical(()=>{
        path('M-70 -13Q-49 -105 -143 -123Q-77 -80 -92 -53L-121 -86Q-136 -61 -70 -13Z',
          satin(-126,-14,tones),ink,5);
        if(stage>=5) {
          path('M80 -36Q105 -100 220 -95Q117 -85 98 -36Z',satin(-96,-37,metal),shade,3);
          star(113,-78,22);
        }
      });
    }
    path('M-107 -51Q-71 -38 -42 -34V32Q-76 29 -107 46Z',satin(-47,44,metal),ink,6);
    if(stage>=3) {
      line('M-73 23Q-68 85 -7 80',ink,11);
      line('M-73 23Q-68 85 -7 80','#ffc125',6);
      pose(-7,79,1,-.44,()=>{
        bead(0,26,11,gold);
        path('M-19 9Q-19 -22 0 -22Q19 -22 19 9L29 20H-29Z',linear(-20,0,19,0,gold),ink,4);
      });
    }
    bead(-69,-4,36,stage>=4?berry:sea);
    star(-69,-4,26);
    if(stage>=4) {
      const moon='M200 -101Q109 -26 202 60C98 95 32 -69 200 -101Z';
      path(moon,satin(-93,59,gold),copper,6);
      path('M161 -85Q86 -26 155 42Q47 -21 161 -85Z',white);
    }
    star(192,-11,stage>=4?76:64,gold,.33);
    star(192,-11,stage>=4?46:39,stage>=5?sea:bristles,.33);
    gleam(159,-54,23);
    if(stage>=2) gleam(-123,57,31);
  }
  return {source,draw:{12:celebration,13:porcelain,14:medic,15:orchard,16:whirl,17:comet}};
}

export async function buildStarShots(output) {
  const target=path.join(output,'vfx');
  await mkdir(target,{recursive:true});
  const sources=[import.meta.url,'../web/projectile.ts','../web/weapon-forms.ts'];
  const stamp=Math.max(...await Promise.all(sources.map(async file=>(await stat(new URL(file,import.meta.url))).mtimeMs)));
  for(const id of Object.keys(festivalMotifs)) {
    const done=new Set();
    for(let form=0;form<steps.length;form++) {
      const stage=artIndex(form);
      if(done.has(stage)) continue;
      done.add(stage);
      const file=path.join(target,id+'-0'+stage+'.webp');
      const prev=await stat(file).catch(e=>{if(e.code!=='ENOENT') throw e;});
      if(prev && prev.mtimeMs>=stamp) continue;
      const {source,draw}=illustration(stage,palette(id,form));
      draw[id]();
      const canvas=trim(source,id==='16');
      const tmp=file+'.'+process.pid+'.tmp';
      await writeFile(tmp,await canvas.encode('webp',94));
      await rename(tmp,file);
    }
  }
}

// Keep the centre of the feather wheel exactly on the rotational axis.
function trim(source,centred=false) {
  const {width,height}=source;
  const data=source.getContext('2d').getImageData(0,0,width,height).data;
  let left=width,top=height,right=0,bottom=0;
  for(let i=3;i<data.length;i+=4) {
    if(data[i]<12) continue;
    const x=(i>>2)%width,y=Math.floor((i>>2)/width);
    left=Math.min(left,x);right=Math.max(right,x);
    top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  if(!left || !top || right>=width-1 || bottom>=height-1 || left>=right || top>=bottom) {
    throw new Error('Empty or clipped flight sprite');
  }
  if(centred) {
    left=top=Math.min(left,top,width-right-1,height-bottom-1);
    right=bottom=width-left-1;
  }
  const w=right-left+1,h=bottom-top+1,k=480/Math.max(w,h);
  const canvas=createCanvas(Math.round(w*k),Math.round(h*k)),ctx=canvas.getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(source,left,top,w,h,0,0,canvas.width,canvas.height);
  return canvas;
}
