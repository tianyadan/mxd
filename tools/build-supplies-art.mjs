// Draw card boxes and smithing supplies on the same 200-unit grid as
// build-market-art.mjs. Each stamp is rasterised once, on the build host.
import { createCanvas, Path2D } from '@napi-rs/canvas';
import { mkdir, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ink='#512035', bronze='#993711', indigo='#272057', white='#fff';
const gold=['#fffdd5','#ffe456','#ffad12','#db5c0e','#ffdd42'];
const pearl=['#fff','#fffbe1','#ffda94','#df884b'];
const ice=['#e8feff','#79faff','#2fbdff','#1760c8','#4be3ff'];
const sky=['#fff','#bceeff','#7392d9','#453888','#c0bdff'];
const plum=['#fff4ff','#fa96ff','#b22dde','#5316a1','#ff65ff'];
const coral=['#ffeda0','#ff9170','#f73939','#9e133a','#ff7b47'];
const leaf=['#fdffc6','#beff3d','#54c61d','#11773b','#61ff69'];
const jade=['#f0fff1','#8bffca','#24e6bf','#028b92','#3dffd9'];
// Face highlight, midtone, trim shadow, seal background, reflected light.
const packs={
  any:['#e7aaff','#995af5','#5a1da3','#341365','#c885ff'],
  relic:['#fff9a2','#ffd322','#ff870a','#922619','#fff555'],
  1:['#e7ff83','#92e637','#239230','#0c5947','#bcff53'],
  2:['#ffbb95','#ff5460','#ba1533','#7b113e','#ff7e4a'],
  3:['#b2e2ff','#4f87ff','#3536c4','#211864','#99adff'],
  4:['#fff08a','#ff9b1b','#d14911','#731e16','#ffdb50'],
  5:['#e2ffff','#6cfcff','#00adc8','#075691','#81ffff'],
};

function stamps(canvas) {
  const c=canvas.getContext('2d');
  c.scale(canvas.width/200,canvas.height/200);
  c.lineJoin=c.lineCap='round';
  function paint(path,fill,edge,width=4) {
    const shape=typeof path==='string'?new Path2D(path):path;
    if(fill) { c.fillStyle=fill; c.fill(shape); }
    if(edge) { c.strokeStyle=edge; c.lineWidth=width; c.stroke(shape); }
  }
  const line=(d,edge,width=3)=>paint(d,null,edge,width);
  function oval(x,y,rx,ry,fill,edge,width,rot=0) {
    const shape=new Path2D();
    shape.ellipse(x,y,rx,ry,rot,0,Math.PI*2);
    paint(shape,fill,edge,width);
  }
  const dot=(x,y,r,...args)=>oval(x,y,r,r,...args);
  function place(x,y,s,r,fn) {
    c.save(); c.translate(x,y); c.rotate(r); c.scale(s,s); fn(); c.restore();
  }
  function pair(fn) {
    fn(); c.save(); c.scale(-1,1); fn(); c.restore();
  }
  function gradient(base,colors) {
    colors.forEach((color,i)=>base.addColorStop(i/(colors.length-1),color));
    return base;
  }
  const linear=(x,y,a,b,colors)=>gradient(c.createLinearGradient(x,y,a,b),colors);
  const v=(a,b,colors)=>linear(0,a,0,b,colors);
  const radial=(x,y,r,colors)=>gradient(c.createRadialGradient(x,y,0,x,y,r),colors);
  const glow=(x,y,r,color)=>dot(x,y,r,radial(x,y,r,[color+'db',color+'5a',color+'00']));
  function glint(x,y,r,color='#fff075') {
    place(x,y,r/10,0,()=>{
      glow(0,0,15,color);
      const d='M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12Z';
      paint(d,white,color,2);
      paint(d,white);
    });
  }
  function gem(x,y,r,colors=gold,edge=bronze) {
    dot(x,y,r,radial(x-r*.35,y-r*.5,r*1.65,colors),edge,Math.max(1.5,r*.22));
    oval(x-r*.28,y-r*.45,r*.4,r*.22,white,null,0,-.54);
  }
  function star(x,y,s,rot=0) {
    place(x,y,s,rot,()=>{
      paint('M-3-39Q0-46 4-39L14-16L39-13Q46-12 40-6L22 11L26 35Q27 42 20 39L0 27L-20 39Q-27 42-26 35L-22 11L-40-6Q-46-12-39-13L-14-16Z',
        v(-40,40,['#fff','#fff77b','#ffcf04','#ff860e','#fff245']),bronze,4);
      paint('M0 2V-37L13-14ZM0 2L37-10L20 10ZM0 2L23 34L0 24ZM0 2L-23 34L-19 12ZM0 2L-37-10L-13-14Z',
        v(-38,35,['#ffeb39','#ff9900','#cc3d00']));
      line('M-34-10L-12-13L-2-34M-18 10L-21 32L-5 24M7-22L12-13L32-10','#ffffd3',3);
      glow(0,0,16,'#fff875');
    });
  }
  function wing(x,y,s,rot,colors=pearl) {
    place(x,y,s,rot,()=>{
      paint('M-4-14Q24-11 44-38Q47-17 34-6L44-12Q41 6 25 10L35 9Q22 27 0 17Z',v(-28,20,colors),bronze,3.6);
      line('M38-10Q30-4 16-3M28 9Q21 12 11 9','#cf7025',2.8);
      line('M7-11Q23-10 40-30',white,3.7);
    });
  }

  const emblems={
    any(){
      oval(0,1,49,16,null,indigo,9,-.4);
      oval(0,1,49,16,null,v(-19,16,ice),5,-.4);
      star(-1,-3,.95,.09);
      const orbit='M-45 20C-35 36 49-3 45-19';
      line(orbit,indigo,9); line(orbit,v(-18,21,ice),5);
      line('M-25 22Q2 19 31-4',white,2.3);
      glint(22,-29,8);
    },
    relic(){
      pair(()=>wing(4,7,.88,0));
      paint('M-12 10L-14-25L0-50L14-25L12 10Z',v(-47,10,ice),ink,3.7);
      paint('M0-44L-10-25V5H0Z',v(-42,10,[white,'#c7ffff','#4ef6ff']));
      paint('M0-40L10-22V3L0-9Z','#95cfff');
      line('M-11-20L0-40M0-29V-5',white,2.5);
      paint('M-6 17H6V33H-6Z',v(19,31,coral),ink,3);
      gem(0,34,8);
      paint('M-31-1L0 6L31-1L23 15L0 22L-23 15Z',v(0,22,gold),ink,3.4);
      gem(0,11,11,coral,ink);
      glint(11,-25,8);
    },
    1(){
      pair(()=>{
        paint('M0 30Q5-7 46-9Q45 30 10 34Z',v(-6,34,leaf),'#124e37',3.5);
        line('M4 31Q22 9 36 2','#fff881',2.8);
      });
      const dew='M0-46C-7-30-27-14-27 2A27 27 0 0 0 27 2C27-14 7-30 0-46Z';
      paint(dew,v(-45,27,ice),'#11396d',4);
      paint('M-16 3Q-1 11 18-7Q26 10 9 19Q-6 26-16 3Z',v(-8,21,['#12fff2','#e0fffa']));
      line('M-17-4Q-16-11-7-21',white,6);
      glint(14,9,8,'#bbffff');
    },
    2(){
      paint('M-14 7L-22 27Q-23 40 0 41Q23 40 22 27L14 7Z',v(5,40,pearl),ink,4);
      paint('M-40 8C-48-4-25-40 0-40C25-40 48-4 40 8Q33 18 0 14Q-33 19-40 8Z',v(-40,14,coral),ink,4.5);
      line('M-31-10Q-19-34 5-35','#ffbd78',4);
      oval(-7,-15,13,10,'#fff6d9',null,0,-.48);
      oval(23,-11,7,10,white,null,0,-.55);
      oval(-29,2,5,5,'#fffcbb');
      pair(()=>{oval(7,26,2.8,5,ink);oval(14,31,3,2,'#fb8955');});
      glint(-19,-24,7);
    },
    3(){
      const crescent='M21-36A42 42 0 1 0 38 19C1 39-21-17 21-36Z';
      paint(crescent,v(-36,40,gold),indigo,4);
      line('M-33 15Q-44-12-16-29','#fff9c0',4);
      place(11,2,.79,0,()=>{
        paint('M-30-38L-10-26Q0-28 10-26L30-38L28-15Q43 20 0 38Q-43 20-28-15Z',v(-38,37,plum),indigo,4.5);
        pair(()=>{
          dot(15,-1,15,v(-12,13,pearl),indigo,3);
          dot(14,-1,8,indigo); dot(11,-4,3.5,white);
        });
        paint('M-7 10L0 6L7 10L0 20Z','#ffb910',ink,2.5);
      });
      glint(23,-33,9);
    },
    4(){
      const hour='M-28-31Q-29-12-10 0Q-29 12-28 31H28Q29 12 10 0Q29-12 28-31Z';
      paint(hour,v(-28,31,ice),ink,4);
      paint('M-19-20H19Q17-10 0-3Q-17-10-19-20ZM-21 29Q-1 2 21 29Z',v(-21,25,gold),bronze,2);
      line('M0-6V8','#ffeb65',4);
      line('M-22-24Q-21-16-16-13M-22 24Q-21 15-16 13',white,4);
      for(const y of [-35,35]) place(0,y,1,0,()=>{
        paint('M-34-6H34L38 1L34 7H-34L-38 1Z',v(-7,7,gold),ink,3.5);
        gem(0,0,7,jade,ink);
      });
      glint(25,-18,8);
    },
    5(){
      const feather='M-32 31Q-32 0-13-17L-12-7L-7-23Q5-32 37-41Q37-19 29-5L14 2L27 1Q22 15 5 20L-3 18L1 23Q-12 29-32 31Z';
      paint(feather,linear(-6,-23,19,15,[white,'#effbff','#93fbff','#6788fa','#c2ffff']),indigo,4);
      paint('M-27 27L28-30Q10-29-4 4L-9-1Z',white);
      line('M-37 37L24-25','#466ccc',6);
      line('M-37 35L24-26',white,3.5);
      glint(-23,-21,13,'#aaffff'); glint(24,16,8,'#91feff');
    },
  };

  function box(id) {
    const [light,mid,dark,deep,rim]=packs[id];
    place(90,106,1,-.15,()=>{
      // Gilt exposed page edges, spine and the shaded right side of the lid.
      paint('M-59-72L-37-84Q-32-86-26-86H80Q88-86 88-78V55Q88 60 82 63L61 72Z',
        v(-85,72,[light,dark,deep,dark]),ink,5);
      paint('M-59-72L-38-82H78L60-71Z',v(-82,-69,pearl),ink,3);
      line('M-42-75H57L66-81M-37-79H50','#ce7333',1.8);
      line('M-37-80H66',white,2);
      paint('M62-45L87-60V35L62 49Z',linear(62,0,88,0,[deep,dark,mid,dark]),ink,3);
      for(const y of [-66,-47,47,65]) {
        place(0,y,1,0,()=>paint('M62-4L87-18V-10L62 4Z',linear(62,0,87,0,gold),ink,2.5));
      }
      line('M72-30V19M80-35V15',light,2.3);
      paint('M75-25L84-10L75 10L66-6Z',v(-26,10,gold),ink,2);
      // Colour-coded enamel cover with a broad central seal.
      const cover='M-53-73H53Q62-73 62-64V64Q62 73 53 73H-53Q-62 73-62 64V-64Q-62-73-53-73Z';
      paint(cover,linear(-39,-70,27,72,[light,mid,dark,deep,dark]),ink,5);
      paint('M-58 9V-60Q-58-69-50-69H50L-52 21Z','#ffffff29');
      line('M-58-9V-61Q-58-69-49-69H39',white,3);
      line('M57 13V61Q57 68 51 68H-44',rim,3.5);
      const frame='M-50-41L-30-62H30L50-41V41L30 62H-30L-50 41Z';
      line(frame,deep,7); line(frame,v(-62,62,gold),3.7);
      for(const angle of [0,Math.PI]) place(0,0,1,angle,()=>{
        pair(()=>{
          paint('M57-46L57-63Q57-68 52-68H34L43-58L48-59L48-55Z',v(-70,-46,gold),bronze,2);
          line('M16-55L34-54L41-45','#ffde66',2);
        });
        paint('M-16-62L0-70L16-62L0-51Z',v(-70,-51,gold),ink,2.6);
        gem(0,-61,4.6,[white,rim,dark,deep],ink);
      });
      dot(0,0,48,radial(-8,-15,68,[light,mid,dark,deep]),deep,6);
      dot(0,0,48,null,v(-46,47,gold),3);
      dot(0,0,43,radial(4,1,50,[deep,dark,mid]),deep,1.8);
      for(let i=0;i<14;i++) place(0,0,1,i*Math.PI/7,()=>{
        paint('M-5-42L0-23L5-42Z','#ffffff26');
      });
      emblems[id]();
      glint(-49,-57,13); glint(50,48,8);
    });
    glint(17,133,9,packs[id][4]);
    glint(176,46,13); dot(185,30,3,'#ffdb41');
  }


  // A shared eight-cut mount makes the four synthesis stones a set. The
  // animal profiles remain different when displayed in small bag cells.
  const beasts={
    bird(){
      // Vermilion bird. Recurved wing tips surround a pale flame-shaped breast.
      paint('M-5 55C-10 39-42 39-50 7Q-41 15-34 14Q-51 4-50-23Q-42-8-29-7Q-45-29-38-51Q-25-22-6-19Q24-14 18 13C34 7 44-3 48-17Q55 17 21 27L38 26Q29 42-5 55Z',
        v(-51,52,['#fff','#fffa87','#ffc228','#ff6423','#ffdf62']),ink,4);
      paint('M-36-39Q-32-9-12-6L-5 8Q-21 8-39-9Q-32 10-14 18Q-25 20-38 13L-10 38L0 15L0-13Z',
        v(-29,38,['#ffdb56','#ff8720','#eb4017','#b5140d']));
      const head='M-4 51C-4 33-27 25-23 4Q-21-11-5-17Q-20-34-15-53Q-8-40 5-34Q7-45 17-54L15-36Q26-43 36-42L25-32Q39-29 39-15L49-7L25-1Q9 6 16 21Q18 39-4 51Z';
      paint(head,v(-35,48,[white,'#fffeea','#ffe48a','#ffa61c','#fff584']),ink,3.8);
      paint('M0-21Q8-32 18-30Q9-25 6-18L23-22Q2-11-5 3Q-10-14-6-22L-12-36Z','#ff9132');
      paint('M26-8L37-15L48-7L26-3Z','#ffbf11',bronze,2.5);
      paint('M4-23Q22-15 31-24Q29-13 17-12Q9-15 4-23Z',ink);
      dot(23,-19,2,white);
      line('M8-6Q-10 2 2 23Q-17 9-8-5','#ff7934',4);
      line('M-32-28Q-23-16-15-16M2 40Q11 29 8 19',white,3);
      glint(-28,7,8);
    },
    shell(){
      // Black tortoise with a deep-water shell and a gold hexagonal scute.
      paint('M-37 3L-54-5Q-55 11-40 16Q-52 32-40 42Q-32 43-23 25H24Q30 44 39 42Q44 37 42 25L38 6Z',
        v(-2,41,ice),indigo,4);
      const dome='M-45 10Q-41-41-4-41Q32-39 37 10Q-2 25-45 10Z';
      paint(dome,v(-41,15,['#cbffff','#3cdbff','#4373d3','#252166','#5e9ddd']),indigo,4.3);
      line('M-43-1L-23-9L-21-35M4-38L2-25L25-16M-14 12L-13 3M10 11L7 1',indigo,4);
      paint('M-23-9L-16-26L2-28L15-14L7 2L-13 5Z',v(-28,4,gold),indigo,3.5);
      paint('M-17-10L-12-20L0-22L8-13L3-4L-10-2Z',v(-22,-2,ice),indigo,2);
      line('M-36-13Q-29-31-11-35',white,4);
      paint('M-47 6Q-6 20 36 5L37 18Q1 31-40 20Q-49 16-47 6Z',v(7,24,gold),ink,4);
      paint('M13 11Q7-19 31-20Q53-20 53 1Q51 16 37 14Q32 27 13 21L20 14Z',v(-20,24,['#fff','#c3ffff','#3fe6ff','#278bc6']),indigo,4);
      line('M22-11Q28-17 37-14',white,4);
      oval(39,-4,5,7,indigo); dot(40,-7,2,white);
      line('M41 7Q46 9 50 6',indigo,2.5);
      oval(29,5,4,2.6,'#ff9e96');
      glint(-23,-25,8);
    },
    dragon(){
      // Azure dragon with branching antlers and a long curled whisker.
      const mane='M35-8Q35-29 16-35L10-55L5-44L-3-48L3-32L-20-48L-17-36L-39-35L-29-24L-51-14L-37-8Q-54 6-52 23L-42 16Q-35 42-3 49Q26 54 31 29L6 37L-15 22L-9 2Z';
      paint(mane,v(-45,48,['#fff','#daff94','#58e754','#0bac66','#faff55']),indigo,4);
      paint('M-28-21L-43-33L-40-45L-30-34L-29-49L-21-34L-3-22Z',v(-48,-20,gold),ink,3.2);
      const face='M-9-28Q-22-23-17-8L-34-16Q-29 1-16 0Q-41 22-10 40Q4 46 18 38Q-4 38-5 18L17 13L31 23Q35 18 30 9L43 10Q52 4 48-11L33-12L20-29L13-32L2-25L-8-39L-7-28Z';
      paint(face,v(-34,38,['#efffe9','#8dffcf','#1bcda6','#0fbeb8','#8affde']),indigo,4);
      paint('M-2-14L20-8L14-2L-1-7Z',ink,ink,2.6);
      dot(12,-7,2.6,'#fff781');
      line('M-10-22L10-16L17-20',white,4);
      paint('M25 7L32 18L37 9Z',white,ink,2);
      dot(42,-5,3,indigo);
      const whisker='M37 3Q53 15 39 29C22 46 4 36 9 23Q12 17 18 24';
      line(whisker,ink,7); line(whisker,v(2,35,gold),4);
      line('M-28 14Q-35 28-14 37M-44 6Q-37-5-28-5','#ebff99',3.5);
      glint(-23,-31,8);
    },
    tiger(){
      pair(()=>{
        dot(30,-27,18,v(-45,-11,pearl),ink,4.3);
        dot(31,-27,10,'#f88778',ink,3);
      });
      const mask='M0-40Q37-41 43-9L51 5L44 6L51 17L40 19L41 28Q14 43 0 43Q-14 43-41 28L-40 19L-51 17L-44 6L-51 5L-43-9Q-37-41 0-40Z';
      paint(mask,v(-40,39,['#fff','#fff','#fff6d5','#ffcc7c']),ink,4.5);
      for(const [y,w] of [[-30,15],[-22,11],[-13,16]]) line('M'+(-w)+' '+y+'H'+w,indigo,4.2);
      line('M0-29V-14',indigo,4.5);
      pair(()=>{
        paint('M4-2Q21 0 30-13Q29 8 18 9Q10 9 4-2Z',indigo);
        dot(19,1,3,'#61e5ff');
        paint('M40-9L29 3L43-1ZM45 13L28 10L37 18ZM37 26L25 17L30 30Z',indigo);
        paint('M9 23L16 36L22 23Z',white,ink,2.5);
        line('M0 18Q11 30 21 20',ink,3);
        oval(23,14,4,2.4,'#ff9b73');
      });
      paint('M-8 12Q0 7 8 12L0 20Z','#fc775a',ink,3.2);
      glint(-35,-36,8);
    },
  };

  function stone(id,colors) {
    const [light,mid,dark,deep,rim]=colors;
    const cut='M-38-76H38L76-38V38L38 76H-38L-76 38V-38Z';
    place(100,101,1,0,()=>{
      paint(cut,linear(-47,-74,33,82,gold),ink,14);
      line(cut,linear(-60,-72,38,76,gold),6);
      place(0,0,.96,0,()=>paint(cut,v(-76,76,[light,dark,deep,rim]),ink,3.5));
      const corners=[[-35,-73],[35,-73],[73,-35],[73,35],[35,73],[-35,73],[-73,35],[-73,-35]];
      const facets=[light,mid,dark,deep,mid,rim,dark,white];
      for(let k=0;k<8;k++){
        const a=corners[k],b=corners[(k+1)%8];
        paint('M'+a+'L'+b+'L0 0Z',facets[k]);
      }
      place(0,0,.78,0,()=>paint(cut,radial(-7,-8,75,[mid,dark,deep,dark]),deep,3));
      for(let i=0;i<4;i++) place(0,0,1,i*Math.PI/2,()=>{
        paint('M-18-76L0-89L18-76L0-62Z',v(-89,-61,gold),ink,3.2);
        gem(0,-76,6,[white,rim,dark],ink);
        paint('M-35-72L-59-59L-72-35L-67-56L-56-67Z',v(-72,-36,gold),bronze,2.7);
        line('M-61-51L-66-39M-54-61L-40-67','#fffdda',2);
      });
      beasts[id]();
      line('M-69-21V-31L-29-69H-17M45 59L67 37',white,3.1);
      glint(-59,-59,13,rim);
      glint(57,58,10);
      glint(80,-32,8,rim);
    });
  }

  function blessing() {
    // A gold pearl in a winged crown.
    place(100,106,1,0,()=>{
      glow(0,-9,92,'#ffb51f');
      oval(0,-74,44,12,null,ink,10,-.18);
      oval(0,-74,44,12,null,v(-92,-61,gold),6.5,-.18);
      line('M-35-73Q-23-81-2-82',white,2.4);
      pair(()=>wing(28,23,1.45,-.23));
      dot(0,-6,58,radial(-16,-36,93,['#ffffd4','#ffed62','#ffad0c','#ff7e10','#ffe856']),ink,5);
      dot(0,-6,52,null,'#ffeda5',2.5);
      oval(-19,-40,19,8,white,null,0,-.55);
      dot(-42,-19,5,white);
      paint('M-44 9Q-2 33 44-19Q48 16 11 34Q-21 45-44 9Z',v(-14,37,['#ffbb1c','#ffec49','#fffebb']));
      star(1,-3,.77);
      paint('M-55 28L-27 45L-23 33L0 48L23 33L27 45L55 28L43 58Q0 76-43 58Z',v(27,67,gold),ink,4);
      paint('M-39 57Q0 66 39 57L33 70L0 81L-33 70Z',v(59,80,gold),ink,4);
      pair(()=>gem(28,59,6,coral,ink));
      paint('M-19 60L0 37L19 60L0 81Z',v(37,80,gold),bronze,3);
      paint('M-11 60L0 46L11 60L0 73Z',v(46,72,coral),ink,2.5);
      line('M-5 59L0 52',white,3);
      glint(41,-37,12); glint(-73,-14,9); glint(47,-81,8);
    });
  }

  function soul() {
    // A whisper of spirit fire suspended inside a hollow geode.
    place(100,100,1,.11,()=>{
      pair(()=>{
        paint('M39 29L76-19L88 17L69 53L33 72Z',v(-12,62,plum),indigo,4);
        paint('M76-15L73 13L83 16Z M73 13L46 50L65 47Z','#ffaaff');
        line('M53 13L74-12M73 18L64 35',white,3);
      });
      const crystal='M0-91L49-56L65 24L34 72L0 90L-34 72L-65 24L-49-56Z';
      paint(crystal,v(-86,89,plum),indigo,5);
      pair(()=>{
        paint('M0-88L47-55L31-37L0-54Z',v(-89,-37,['#fff','#e694ff','#893cff']));
        paint('M46-55L62 23L45 18L31-37Z',v(-48,35,sky));
        paint('M61 25L32 70L29 50L45 18Z',v(18,69,plum));
        paint('M32 70L0 86L0 63L29 50Z','#8137df');
        line('M1-85L30-43L43 2M57 21L31 48L4 62','#fff8',3);
      });
      place(0,6,.68,0,()=>paint(crystal,radial(-5,4,64,['#c43ae0','#7440e2','#390e87','#7833e6']),indigo,4));
      const flame='M-4 52C-42 39-38 16-27-6L-22 8C-16-9 5-17 1-41Q22-27 18-5L28-14Q40 20 26 38Q12 52-4 52Z';
      paint(flame,v(-36,50,[white,'#affffb','#8ae5ff','#fff5ff']),indigo,3.5);
      paint('M-11 8Q10 0 7-28Q19-5 6 4L17 1L9 12Z',white);
      pair(()=>{oval(11,23,4,7,indigo);dot(10,21,1.3,white);});
      line('M-3 32Q0 36 3 32',indigo,2.4);
      line('M-34-55L-5-80M-53 2L-46-42 M25 66L4 79',white,4.5);
      glint(-42,-44,15,'#dbbcff'); glint(51,28,11,'#da8fff');
      glint(71,-37,9,'#ee98ff');
    });
  }

  function spirit() {
    place(100,103,1,0,()=>{
      // Jade orb and the orbit of its twin leaves.
      glow(0,0,94,'#97fff7');
      const ring='M-82 47C-118-8 54-92 83-53C117-10-52 92-82 47Z';
      line(ring,indigo,13); line(ring,v(-63,56,gold),7);
      gem(-52,-35,8,jade,indigo);
      dot(0,-3,69,radial(-15,-35,110,['#f6fff4','#75ffda','#10e3bf','#0088ab','#50ffb7']),indigo,5);
      dot(0,-4,63,null,'#ddfff4',2.4);
      paint('M-49 16Q2 46 50-18Q56 25 8 49Q-21 53-49 16Z',v(-10,45,['#03bfa8','#44ffca','#dbff86']));
      oval(-23,-45,21,9,white,null,0,-.5); dot(-49,-22,5,white);
      const leaf1='M-6 15Q-22-27 34-38Q41 7-6 15Z';
      paint(leaf1,v(-37,13,leaf),'#005b62',4);
      line('M-3 10L20-18','#fffec7',4);
      paint('M-9 16Q-11-13-40-8Q-40 19-9 16Z',v(-10,16,leaf),'#005b62',3);
      line('M-10 17L-27 2','#fff9bc',3);
      const arc='M-82 47C-56 84 101-1 85-48';
      line(arc,indigo,13); line(arc,v(-42,56,gold),7);
      line('M-50 54Q-5 49 44 10',white,2);
      gem(68,-13,12,coral,ink);
      gem(-64,53,9,plum,indigo);
      paint('M-27 61L0 51L27 61L0 84Z',v(50,83,gold),ink,4);
      gem(0,66,9,jade,indigo);
      glint(-41,-43,13,'#96ffff'); glint(52,29,10,'#8fffff');
      glint(-81,-12,7,'#8fffff');
    });
  }

  function ore() {
    place(100,100,1,0,()=>{
      // Loose star ore in an iron-bound cedar pail.
      paint('M-68-5L-44 63Q0 93 44 63L68-5Z',linear(-57,0,65,0,['#7d321f','#e48238','#ffd372','#d67928','#7e2514']),ink,4.5);
      pair(()=>{
        line('M13 19L10 73 M45 12L30 66','#8c3016',2.9);
        line('M17 28L15 69M48 28L39 56','#ffc057',2.2);
      });
      paint('M-55 39Q0 64 55 39L46 64Q-2 91-46 64Z',v(42,74,sky),indigo,4);
      oval(0,-6,68,27,'#854029',ink,4);
      const shard='M0 10L-20-17L-20-51L0-79L20-51L20-17Z';
      function chunk(x,y,s,angle,colors) {
        place(x,y,s,angle,()=>{
          paint(shard,v(-77,6,colors),ink,4.5);
          paint('M0-73L-15-48L0-34Z M3-31L16-47L16-19L3 0Z','#fff9');
          line('M-15-49L0-34L16-50M0-34V-1 M-15-49V-25',white,2.7);
        });
      }
      chunk(-32,1,.76,-.75,plum);
      chunk(-21,-2,.87,-.28,ice);
      chunk(27,9,1.04,.43,plum);
      chunk(47,-3,.58,.81,ice);
      chunk(1,-3,1.1,.07,gold);
      paint('M-61 2L-48-16L-38-11L-27-18L-17-8L-8-21L4-14L17-23L31-11L42-18L56-13L60 0Q1 48-61 2Z',v(-21,15,gold),bronze,3);
      for(const [x,y,r] of [[-40,-5,5],[-23,6,8],[0,-4,7],[25,-4,6],[37,3,5]]) gem(x,y,r);
      paint('M-68-7Q-49 12 0 12T68-7L64 17Q3 49-64 17Z',v(-7,29,sky),indigo,4);
      line('M-62 3Q-33 16-11 15M21 14Q41 13 58 4',white,3.5);
      pair(()=>{gem(48,13,5,gold,ink);gem(36,59,5,gold,ink);});
      star(0,34,.59);
      chunk(-66,63,.52,-.5,ice);
      chunk(-64,80,.38,.32,plum);
      gem(62,71,12,gold,bronze);gem(76,58,8);
      glint(9,-59,13); glint(-53,-29,9,'#f5c7ff'); glint(55,6,9);
    });
  }

  const names={};
  for(const id of Object.keys(packs)) names['cardPack-'+id]=()=>box(id);
  for(const [id,theme] of Object.entries({bird:2,shell:3,dragon:1,tiger:4})) {
    names['smith-'+id]=()=>stone(id,packs[theme]);
  }
  for(const [id,draw] of Object.entries({blessing,soul,spirit,ore})) names['smith-'+id]=draw;
  return names;
}

export async function buildSuppliesArt(out) {
  const dir=path.join(out,'market');
  const changed=(await stat(new URL(import.meta.url))).mtimeMs;
  await mkdir(dir,{recursive:true});
  const master=createCanvas(800,800);
  const brush=master.getContext('2d');
  const canvas=createCanvas(256,256);
  const scaled=canvas.getContext('2d');
  scaled.imageSmoothingQuality='high';
  for(const [key,draw] of Object.entries(stamps(master))) {
    const file=path.join(dir,key+'.webp');
    const previous=await stat(file).catch(error=>{ if(error.code!=='ENOENT') throw error; });
    if(previous && previous.mtimeMs>=changed) continue;
    brush.clearRect(0,0,200,200);
    brush.save();
    draw();
    brush.restore();
    scaled.clearRect(0,0,256,256);
    scaled.drawImage(master,0,0,256,256);
    const temp=file+'.'+process.pid+'.tmp';
    await writeFile(temp,await canvas.encode('webp',94));
    await rename(temp,file);
  }
}
