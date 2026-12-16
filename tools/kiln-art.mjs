// 窑火金砖. Draw the three visible planes in their own coordinates so the
// corner straps, fracture lines and recesses meet at the projected edges.
import { createCanvas, Path2D } from '@napi-rs/canvas';

const gold=['#fff8b1','#ffbf29','#fffcbe','#ffba14','#be490b','#ffbf2e'];
const bronze=['#ffe2a0','#fe8f35','#ffdd7d','#cb5b14','#832b18','#ff9d29'];
const ruby=['#fff4bb','#ff7b28','#ed252a','#ab0440','#680935'];
const jade=['#fffde1','#7effee','#12daba','#087d9a','#063874'];
const violet=['#ffe8ff','#ff9bdc','#be38e3','#7726c1','#3c1965'];
const edge='#58202a', shade='#83281c';

export function kilnFrame(stage,flight) {
  const cv=createCanvas(1280,1280), c=cv.getContext('2d');
  c.translate(640,640);c.scale(2,2);
  c.lineCap=c.lineJoin='round';
  const final=stage===6, ornate=stage>=3;
  const glaze=stage===3?jade:stage===4?violet:ruby;
  const trim=stage===2?bronze:gold;
  const fire=stage===3?jade:stage===4?violet:['#ffffdd','#fff98e','#ffce21','#ff5c0a','#bc1306'];
  const gradient=(g,colors)=>{
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    return g;
  };
  const blend=(x,y,u,v,colors)=>gradient(c.createLinearGradient(x,y,u,v),colors);
  const radial=(x,y,r,colors)=>gradient(c.createRadialGradient(x,y,0,x,y,r),colors);
  function pose(x,y,s,angle,paint) {
    c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);paint();c.restore();
  }
  function path(d,fill,stroke,width=2) {
    const p=typeof d==='string'?new Path2D(d):d;
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p);}
  }
  const line=(d,col,w)=>path(d,null,col,w);
  function box(x,y,w,h,r,fill,stroke,width) {
    const p=new Path2D();
    p.roundRect(x,y,w,h,r);
    path(p,fill,stroke,width);
  }
  function glow(x,y,r,color) {
    const g=radial(x,y,r,[color,color.slice(0,7)+'00']);
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  function glint(x,y,r) {
    glow(x,y,r*1.7,'#ffcf49cb');
    pose(x,y,r,0,()=>path('M-1 0Q0 -.04 0 -1.32Q.06 0 1 0Q0 .06 0 1.32Q-.06 0 -1 0','#fffef2'));
  }
  function jewel(x,y,s,colors) {
    pose(x,y,s,0,()=>{
      path('M0 -21L16 0L0 21L-16 0Z',blend(0,-24,0,23,gold),shade,2.5);
      path('M0 -16L12 0L0 16L-12 0Z',blend(0,-15,0,16,colors),colors[4],1.5);
      path('M-12 0L0 -16L-3 -2L0 16Z M12 0L0 16L6 0Z',colors[1]);
      path('M-12 0L0 -16L-5 -3Z M0 -16L6 -5L-3 -2Z','#fffbd6');
      path('M-2 -1L6 -5L2 8Z',colors[3]);
      line('M-11 1L0 15L9 3',colors[0],1.4);
    });
  }
  // Vitrified clay has tiny dark pores, pale flecks and broad bands of glaze.
  let seed=31;
  function random() {seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  function clay(w,colors) {
    box(0,0,w,128,8,blend(0,-8,w*.21,143,colors),edge,6);
    box(2,2,w-4,124,7,null,colors[1],3);
    box(7,7,w-14,114,4,blend(w*.16,0,w*.63,127,colors),colors[3],2);
    for(let i=0;i<w*2;i++){
      const x=11+(w-22)*random(), y=11+106*random();
      c.fillStyle=random()>.63?'#fff9c82e':'#490e242e';
      c.fillRect(x,y,.7+random()*3,.4+random()*2);
    }
    line('M12 2H'+(w-17),'#fff7ba',2);
    line('M15 125H'+(w-11),'#44122e8a',4);
  }
  function crack(d) {
    for(const [color,w] of [['#77132978',11],[fire[3],8],[fire[2],4.6],[fire[0],1.9]]) line(d,color,w);
  }
  // A raised seal carrying the same flame as the square impact stamp.
  function seal() {
    const shape='M0 -56L16 -40H25L48 -17V-9L57 0L48 9V17L25 40H16L0 56L-16 40H-25L-48 17V9L-57 0L-48 -9V-17L-25 -40H-16Z';
    pose(0,4,1,0,()=>path(shape,'#4d122c',edge,3));
    path(shape,blend(-14,-50,10,48,trim),shade,3.5);
    line('M-53 -1L-44 -10V-17L-24 -36H-16L0 -51L16 -36H25L44 -16','#fffaca',3);
    pose(0,0,.82,0,()=>path(shape,blend(0,-46,0,48,[glaze[1],glaze[3],glaze[4],glaze[2]]),shade,3));
    glow(0,0,44,fire[3]);
    const flame='M-5 35C-31 30 -36 7 -25 -10Q-25 -2 -17 0C-23 -17 2 -19 -4 -39C9 -30 17 -17 13 -9Q19 -11 22 -18C34 5 29 29 7 35Q19 20 7 9Q8 15 3 17Q4 5 -6 -4C-4 9 -21 16 -5 35Z';
    path(flame,blend(-9,-28,14,28,['#fff5aa','#fffcec','#ffc128','#ff8015','#ffdf47']),shade,3.5);
    line('M-20 21Q-29 10 -25 -5 M-13 2C-18 -13 4 -19 -3 -35Q9 -24 9 -14','#fffcd6',2.6);
    path('M-4 32Q-11 25 -4 18L0 11Q12 29 0 36Z','#fffaad');
    if(ornate)glint(-23,-37,8);
  }
  function mount() {
    const bracket='M0 0H47L35 12V38L46 50V78L35 90V116L47 128H0Z';
    path(bracket,blend(0,0,33,141,trim),shade,3.5);
    path('M5 4H40L30 13V42L40 51V77L30 86V115L39 124H5Z',blend(2,14,36,14,trim),shade,2);
    line('M2 120V4H37M30 43L40 53','#fff7bd',2.5);
    if(ornate) {
      path('M9 8H31L24 14V39L9 50Z M9 120H31L24 114V89L9 78Z',blend(5,15,32,5,glaze),shade,2);
      line('M13 13V36L20 31V21H17 M13 115V92L20 97V107H17',gold[0],2.5);
    }
    jewel(24,64,ornate?1.32:.89,glaze);
  }
  function inlay() {
    const meander='M-48 -44H-109V-29H-93V-15H-111V13H-93V28H-109V44H-48M-75 -20L-55 0L-75 20L-95 0Z';
    line(meander,shade,8);
    line(meander,blend(0,-55,0,55,trim),4.7);
    if(ornate) {
      const plume='M-31 -27Q-51 -50 -83 -36Q-62 -34 -54 -22Q-67 -24 -78 -35Q-74 -16 -38 -8Z';
      path(plume,blend(0,-40,0,-8,trim),shade,2);
      pose(0,0,1,Math.PI,()=>path(plume,blend(0,-40,0,-8,trim),shade,2));
      jewel(-75,0,.73,glaze);
    }
  }
  function front() {
    clay(320,final?['#fffedb','#ffea72','#ffbe17','#d4660a','#ffe347']:
      ['#ff8f67','#f45f33','#cc2c21','#82162b','#ea622c']);
    crack('M72 2L78 17L70 30L85 36L79 52 M73 28L53 32L44 45 M228 125L221 102L237 88L230 76 M226 97L256 104L273 96');
    if(stage>=4||flight)crack('M2 87L38 77L51 62L68 67L76 58 M307 21L278 32L261 23L246 44L232 43');
    if(stage>1) {
      mount();
      c.save();c.translate(320,0);c.scale(-1,1);mount();c.restore();
    } else {
      box(13,13,294,102,4,null,'#8a201c',7);
      box(13,13,294,102,4,null,blend(0,9,0,119,gold),3);
      for(const x of [29,291])jewel(x,64,.66,ruby);
    }
    pose(160,64,1,0,()=>{
      inlay();pose(0,0,1,Math.PI,inlay);
      if(stage>=5)glow(0,0,92,'#ff9d1880');
      pose(0,0,stage===1?.82:ornate?1.14:.98,0,seal);
    });
    if(stage>=2)glint(299,52,9);
  }
  function top() {
    clay(320,final?['#fffbe4','#fff6a4','#ffcf22','#ff9a11','#fff7ae']:
      ['#ffe29a','#ffa065','#f46236','#dd371d','#ffaf5a']);
    // Three deep rectangular frogs keep the brick silhouette readable at icon size.
    for(const x of [86,160,234]){
      box(x-29,25,58,83,12,null,'#ffe29e',5);
      box(x-29,21,58,84,12,blend(0,21,0,107,[edge,'#62152a','#a22421','#ff7e30']),shade,4);
      box(x-23,53,46,45,9,blend(0,55,0,101,[glaze[4],glaze[2],fire[2]]));
      if(stage>2||flight){
        glow(x,73,34,fire[2]+'ab');
        path('M'+x+' 51l10 24 -10 15 -10 -15Z',fire[0]);
      }
      line('M'+(x-20)+' 103h38','#fff5b0',2.6);
    }
    crack('M137 125L147 112L137 100L133 80 M213 5L199 19L204 32');
    if(stage>1)for(const x of [0,320]){
      c.save();c.translate(x,0);if(x)c.scale(-1,1);
      box(0,0,46,128,3,blend(0,0,49,11,trim),shade,3);
      box(8,5,29,116,4,blend(6,0,29,109,final?gold:ornate?glaze:bronze),shade,2);
      line('M4 120V4H42 M13 41V16H30V35H21V25 M13 87V112H30V93H21V103','#fff8a7',3);
      jewel(23,64,.93,ornate&&!final?gold:ruby);
      c.restore();
    }
    line('M9 126H310','#fff1aa',4);
    line('M57 122H105 M179 122H247','#fff8e0',3);
  }
  function end() {
    clay(128,final?['#ffd349','#dc7705','#a3350a','#842015','#eb6a12']:
      ['#dc522e','#b33122','#811531','#521232','#be4a37']);
    box(10,10,108,108,7,null,edge,9);
    box(10,10,108,108,7,null,blend(0,8,0,118,trim),5);
    crack('M1 31L32 47L43 43L50 56 M102 125L97 99L107 90L94 74');
    pose(64,64,1,0,()=>{
      const d='M0 -44L44 0L0 44L-44 0Z';
      path(d,blend(0,-43,0,42,trim),edge,4);
      pose(0,0,.78,0,()=>path(d,blend(0,-35,0,35,glaze),edge,2));
      jewel(0,0,1.26,ornate?gold:ruby);
    });
    if(stage>=4)for(const x of [22,106])for(const y of [23,105])jewel(x,y,.52,gold);
  }
  // Curled tongues of fire grow behind the upper edge on the last three forms.
  function wisp(x,y,k,a) {
    pose(x,y,k,a,()=>{
      const f='M-19 2C-44 -22 6 -59 -18 -85Q4 -81 8 -61Q19 -61 17 -80C47 -45 -9 -34 20 -12C48 -29 6 -38 45 -59Q34 -46 46 -26Q51 -3 28 8Z';
      path(f,blend(0,-80,0,7,[fire[2],fire[1],fire[3],fire[4]]),fire[3],2);
      path('M-9 6C-27 -23 20 -45 -8 -77C33 -54 -9 -36 21 -16Q36 -20 34 -31Q50 -4 27 4Z',
        blend(0,-77,0,2,[fire[0],fire[1],fire[2]]));
      line('M-10 -15Q3 -38 7 -53 M31 -13Q45 -21 37 -35',fire[0],3);
      path('M24 -73Q18 -83 24 -92Q32 -86 24 -73Z',fire[1]);
    });
  }
  if(!flight&&stage>=4){
    wisp(-120,-57,.75,-.52);wisp(91,-146,.91,.43);
    if(stage>=5){wisp(0,-111,1.05,-.12);wisp(162,-72,1.18,.61);}
    if(final){wisp(-170,-24,1,-.65);wisp(-56,-74,1.33,-.22);}
  }
  // The projectile is closer to a side elevation to keep its broad face
  // legible as it tumbles. The equipment illustration shows the top as well.
  const rise=flight?.11:.46, dx=flight?.56:.82, dy=flight?.38:.51;
  c.translate(-160+64*dx,160*rise-64+64*dy);
  function plane(a,b,d,e,x,y,draw) {
    c.save();c.transform(a,b,d,e,x,y);draw();c.restore();
  }
  plane(dx,dy,0,1,-128*dx,-128*dy,end);
  plane(1,-rise,dx,dy,-128*dx,-128*dy,top);
  plane(1,-rise,0,1,0,0,front);
  if(flight) {
    glint(81,-21,10);glint(255,91,11);
  } else {
    glint(9,1,stage>1?19:13);glint(278,-128,13);
    if(ornate) {glint(-96,50,11);glint(249,11,17);}
    if(stage>=4){
      const stream='M-65 129Q10 169 133 88Q99 120 74 127Q159 114 240 54C214 84 195 96 161 110Q270 73 307 17Q278 99 138 124C93 142 12 177 -65 129Z';
      path(stream,blend(145,91,178,133,[fire[2],fire[1],fire[0],fire[3]]),fire[2],1.8);
      line('M-58 132Q23 190 195 98 M153 117Q286 80 309 14',fire[0],2.2);
      glow(89,127,27,fire[1]+'9b');
      for(const [x,y,s,a] of [[47,160,.41,-.72],[87,129,.62,.33],[166,134,.36,.48]]){
        pose(x,y,s,a,()=>jewel(0,0,1,glaze));
      }
      if(final){
        path('M-89 56C-176 93 8 228 233 79Q175 131 45 145C-38 157 -195 88 -89 56Z',
          blend(-24,49,-22,163,gold),'#ffe24a',2);
        glint(-86,106,14);glint(157,114,13);
      }
    }
  }
  return cv;
}
