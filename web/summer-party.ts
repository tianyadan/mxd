import { FrameGate, qualityScale } from './preferences';
import { canvasImage } from './scene-load';

type Ctx=CanvasRenderingContext2D;
export type Friend='spring'|'dragon'|'kitty'|'berry';
type Eye=[x:number,y:number,rx:number,ry:number,tilt:number,mask:string];
type Rig={
  id:Friend;
  // Feet in scene coordinates (1280 × 720), then in the untrimmed artwork.
  x:number; y:number; scale:number; u:number; v:number;
  box:[number,number,number,number];
  eyes:[Eye,Eye];
  arm:string;
  glint:[number,number];
};

const cast:Rig[]=[
  {
    id:'spring', x:134,y:561,scale:.554,u:917,v:1214,box:[662,620,547,611],
    eyes:[
      [839,893,32,18,.13,'M806 879 Q819 870 862 879 Q885 886 865 909 Q844 928 815 910Z'],
      [949,888,40,18,-.09,'M905 882 Q931 869 978 873 Q998 878 979 906 Q951 932 916 908 Q905 897 905 882Z'],
    ],
    arm:'M935 989 Q949 985 957 1002 L974 1049 Q978 1076 945 1086 Q928 1087 924 1067 L933 1045 Q920 1005 935 989Z',
    glint:[988,868],
  },{
    id:'dragon', x:449,y:562,scale:.61,u:920,v:585,box:[682,14,520,590],
    eyes:[
      [857,265,26,34,-.23,'M827 254 L849 226 Q880 230 885 268 C898 305 846 307 834 281Z'],
      [976,261,40,37,-.09,'M929 270 Q939 225 977 225 L1013 239 L1018 258 Q1005 293 977 295 Q935 298 929 270Z'],
    ],
    arm:'M843 307 L886 304 L890 347 L900 353 L898 380 Q877 397 852 377 Q837 356 844 336Z',
    glint:[1084,153],
  },{
    id:'kitty', x:274,y:691,scale:.555,u:310,v:1220,box:[99,619,511,615],
    eyes:[
      [245,906,27,33,-.24,'M208 892 Q216 889 230 867 C274 872 289 936 257 936 C230 936 223 923 221 911Z'],
      [358,900,43,37,-.10,'M309 902 Q319 859 371 862 L411 889 L387 915 Q385 933 347 933 Q313 931 309 902Z'],
    ],
    arm:'M241 971 Q262 952 283 955 Q298 971 283 985 L270 992 L269 1003 L279 999 L284 1021 Q236 1049 240 1010Z',
    glint:[457,795],
  },{
    id:'berry', x:626,y:679,scale:.615,u:310,v:582,box:[126,8,445,590],
    eyes:[
      [247,275,22,27,-.29,'M212 253 L223 242 Q267 243 273 283 C277 307 237 306 229 285 L223 264Z'],
      [348,276,40,27,-.02,'M302 272 C315 240 354 243 378 255 L395 269 L381 282 Q364 309 330 301 Q304 298 302 272Z'],
    ],
    arm:'M196 311 L221 310 L261 339 L259 368 L275 382 L271 409 L199 409Z',
    glint:[301,62],
  },
];

const cues={
  spring:[4140,1930,3480], dragon:[6080,1280,4300],
  kitty:[310,2640,3860], berry:[2230,3380,4050],
} as const;
const {PI,sin,cos}=Math;
function ease(t:number){
  const u=Math.max(0,Math.min(1,t));
  return u*u*(3-2*u);
}

export function gesture(id:Friend,ms:number) {
  const [start,first,period]=cues[id];
  const t=ms%8000-start;
  const b=(ms+period-first)%period;
  const wave=ease(t/280)*ease((1710-t)/330);
  return {
    wave, swing:sin((t-248)/560*2*PI)*wave,
    blink:ease(b/68)*ease((200-b)/91),
    breath:sin((ms-first)/640), shine:Math.max(0,cos((ms-start)/425))**10,
  };
}

function sparkle(c:Ctx,x:number,y:number,r:number){
  if(r<1)return;
  c.save();
  c.translate(x,y);
  c.scale(r,r);
  paint(c,'M0 -1.3 Q.06 -.08 1 0 Q.06 .08 0 1.3 Q-.06 .08 -1 0 Q-.06 -.08 0 -1.3','#fffde4');
  c.restore();
}

// Cover the iris with a descending lid. The last part raises the lower lid
// to meet the lashes. The camper's lenses and their gold rims stay in front.
function blink(c:Ctx,rig:Rig,k:number){
  if(k<=0)return;
  const glasses=rig.id==='spring';
  for(const [x,y,w,h,angle,mask] of rig.eyes){
    c.save();
    c.clip(new Path2D(mask));
    c.translate(x,y);
    c.rotate(angle);
    if(x===rig.eyes[0][0])c.scale(-1,1);
    c.scale(w,h);
    const tone=c.createLinearGradient(-.76,0,1.09,0);
    tone.addColorStop(0,'#fff1df');
    tone.addColorStop(.58,'#ffe8d5');
    tone.addColorStop(1,'#eea695');
    const lens=c.createLinearGradient(0,-1,0,1.56);
    lens.addColorStop(0,'#3f4364');lens.addColorStop(.52,'#859db2');lens.addColorStop(1,'#bfe1e8');
    const lash=-.67+.72*k, bend=-.80+1.42*k;
    c.fillStyle=glasses?lens:tone;
    c.beginPath();
    c.moveTo(-2,-2);
    c.lineTo(2,-2);
    c.lineTo(2,lash-.2);
    c.quadraticCurveTo(0,lash+bend*1.57,-2,lash+.09);
    c.fill();
    c.fillRect(-2,2-2.3*ease((k-.37)/.49),4,3);
    if(!glasses && k>.6){
      const blush=c.createLinearGradient(0,-1,0,1.04);
      blush.addColorStop(0,'#ea9b8750');blush.addColorStop(.55,'#fc957300');
      blush.addColorStop(1,'#fb87803d');
      c.globalAlpha=ease((k-.60)/.4);
      c.fillStyle=blush;c.fillRect(-2,-2,4,4);c.globalAlpha=1;
    }
    c.lineCap='round';
    c.lineWidth=glasses ? .18 : .14;
    c.strokeStyle=glasses?'#343857':'#391629';
    c.beginPath();
    c.moveTo(-.74,lash+.06);
    c.quadraticCurveTo(.04,lash+bend*.68,.86,lash-.13);
    if(rig.id==='dragon'||rig.id==='kitty') {
      c.moveTo(.66,lash+bend*.1);
      c.lineTo(.74,lash-.24);
    }
    c.stroke();
    c.restore();
  }
}

function paint(c:Ctx,d:string,fill:string|CanvasGradient,line='',width=3){
  const path=new Path2D(d);
  c.fillStyle=fill;c.fill(path);
  if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke(path);}
}

function enamel(c:Ctx,width:number,a:string,b:string,d:string){
  const g=c.createLinearGradient(-width,0,width,0);
  g.addColorStop(0,a);g.addColorStop(.38,b);g.addColorStop(1,d);
  return g;
}

// Fingers spread as the arm rises. The thumb points in towards the cheek.
function palm(c:Ctx,open:number){
  c.save();
  c.lineJoin='round';
  c.scale(.48+.4*open,.35+.48*open);
  const skin=enamel(c,23,'#f0a592','#fff4dd','#fabb9b');
  paint(c,'M-11 5 Q-12 -4 -18 -10 L-24 -19 C-28 -26 -20 -31 -16 -25 L-12 -20 L-16 -31 C-18 -38 -9 -41 -7 -34 L-3 -25 L-4 -39 C-4 -46 6 -46 6 -39 L6 -26 L10 -35 C13 -42 22 -38 20 -31 L16 -14 L22 -18 C31 -24 35 -14 28 -10 L12 1 L11 6Z',skin,'#552638',3.4);
  paint(c,'M-10 -8 Q1 0 10 -8 L10 4 L-10 4Z','#e47b7663');
  paint(c,'M2 -7 Q5 -15 15 -14 Q8 -12 2 -7','#d98673');
  c.restore();
}

function sleeve(c:Ctx,id:Friend,x:number,y:number,length:number,angle:number,cuff=false){
  c.save();
  c.translate(x,y);c.rotate(angle);
  const water=id==='dragon', shirt=id==='spring', width=water?19:shirt?16:12;
  const fabric=water?enamel(c,19,'#76ceff','#fcffff','#eb87cd'):
    shirt?enamel(c,16,'#9991bc','#fffeff','#dfc1dd'):enamel(c,12,'#f1a091','#fff1d9','#f7b796');
  // A tapered cuff and a rounded elbow. Shade the underside of the sleeve.
  const r=width, l=length;
  if (cuff) {
    paint(c,`M${-r} 0 Q${-r} ${-l/2} ${-r*.88} ${-l} Q0 ${-l-6} ${r*.88} ${-l}
      Q${r+2} ${-l/2} ${r} 0 A${r} ${r} 0 1 1 ${-r} 0`,fabric,water?'#594275':'#492135',3);
    paint(c,`M${-r+1} -4 Q${-r*.5} 8 ${r-1} -4 Q${r} ${r} 0 ${r} Q${-r} ${r} ${-r+1} -4`,water||shirt?'#65478150':'#d5676c55');
    if(water||shirt){
      paint(c,'M-12 -23 Q-7 -14 11 -16 Q-9 -9 -12 -23',water?'#6bbdf890':'#826cba59');
      paint(c,'M12 -10 Q6 -1 -6 -6 Q10 -4 12 -10','#fff9');
      if(water) sparkle(c,-9,-9,4.6);
    }
  }else{
    c.lineCap='round';
    c.beginPath();c.moveTo(0,0);c.lineTo(0,-length);
    c.lineWidth=2*width+5;c.strokeStyle=water?'#594275':'#522636';c.stroke();
    c.lineWidth=2*width;c.strokeStyle=fabric;c.stroke();
    if(id==='kitty')paint(c,'M-16 -6 C-24 -4 -19 7 -12 9 L9 9 Q21 7 16 -6 Q0 1 -16 -6',enamel(c,18,'#b699cc','#fffdfd','#7dc4ee'),'#513047',2);
  }
  if(cuff){
    c.translate(0,-length);
    if(id==='berry'){
      paint(c,'M-14 0 Q0 4 15 0 L16 10 Q0 17 -15 10Z',enamel(c,16,'#ee8614','#ffff80','#ffaa00'),'#7f4517',2);
    }else if(shirt||water){
      paint(c,'M-16 -1 Q0 3 16 -1 L17 8 Q0 15 -17 8Z',water?'#a3f4ff':'#fff7fe',water?'#715396':'#8f7da1',2);
    }
  }
  c.restore();
}

function greet(c:Ctx,rig:Rig,wave:number,swing:number) {
  const {id}=rig;
  const camp=id==='spring', water=id==='dragon', cat=id==='kitty';
  // The hand's resting pose hides a small section of the chin or costume.
  c.save();
  c.clip(new Path2D(rig.arm));
  if(camp) {
    c.fillStyle='#393e5b';c.fillRect(920,980,65,118);
    paint(c,'M946 989 Q954 1008 989 1014 L997 1058 L978 1064 L956 1061Z','#f59a24','#974114');
    paint(c,'M944 1007 L948 1050 L927 1066Z','#58789c');
    paint(c,'M913 1076 L953 1055 L958 1089 L925 1090Z','#262d4b');
    paint(c,'M924 1082 L951 1066 L929 1086Z','#43506b');
  }else if(water){
    paint(c,'M837 313 L902 333 L904 362 Q856 351 837 333','#4f3b58');
    paint(c,'M830 374 Q872 343 902 365 L904 396 L831 395Z','#f8c356','#50366d');
    paint(c,'M837 373 Q880 351 908 377 Q868 367 837 373','#fffde7');
    const cheek=c.createLinearGradient(865,308,858,337);
    cheek.addColorStop(0,'#ffe2ce');cheek.addColorStop(1,'#f2a395');
    paint(c,'M837 298 L906 298 L907 346 Q863 341 836 316Z',cheek);
    paint(c,'M837 313 Q864 337 906 343 Q866 342 837 318','#33162a');
  }else if(cat){
    paint(c,'M226 949 Q270 984 243 1026 L233 1037Z','#aa2555');
    paint(c,'M225 951 L300 970 L287 981 L246 975Z','#6b1448');
    const cheek=c.createLinearGradient(272,955,265,978);
    cheek.addColorStop(0,'#ffe4d4');cheek.addColorStop(1,'#f0ac98');
    paint(c,'M237 948 L301 944 L304 980 Q260 979 238 956Z',cheek);
    paint(c,'M234 954 Q256 976 301 978 Q260 983 234 958','#33142a');
  }
  c.restore();
  const [sx,sy,upper,lower]=camp?[945,1008,40,29+13*wave]:water?[896,366,26,32]:cat?[276,1010,22,32]:[273,384,17,31];
  // Rotate the upper arm from the shoulder, bend the elbow, then pivot
  // the hand at the cuff. Each costume has a different resting gesture.
  const shoulder=camp?2.90-.06*wave:cat?-1.84+.31*wave:water?-1.72+.05*wave:-2.19+.29*wave;
  const elbow=camp?-1.98+1.90*wave+.38*swing:
    cat ? .32-.82*wave+.41*swing : water ? -.20-.04*wave+.35*swing : -.73-.01*wave+.35*swing;
  const ex=sx+upper*sin(shoulder),ey=sy-upper*cos(shoulder);
  sleeve(c,id,sx,sy,upper,shoulder);
  sleeve(c,id,ex,ey,lower,elbow,true);
  c.save();
  c.translate(ex+lower*sin(elbow),ey-lower*cos(elbow));
  c.rotate(elbow+.29*swing);
  if(camp)c.scale(-1,1);
  if(water)c.scale(.91,.91);
  palm(c,wave);
  sparkle(c,-36,-34,8*wave*Math.max(0,-swing));
  sparkle(c,39,-45,7*wave*Math.max(0,swing));
  c.restore();
}

function drawActor(c:Ctx,sheet:CanvasImageSource,rig:Rig,ms:number) {
  const {id,u,v,scale,x,y,box:[sx,sy,w,h]}=rig;
  const {blink:lid,wave,swing,breath,shine}=gesture(id,ms);
  const hover=id==='kitty'?9+breath*6:id==='dragon'?2+breath*2:0;
  c.save();
  c.translate(x,y);
  c.scale(scale,scale);
  c.save();
  c.scale(id==='kitty'?145:180,24);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,'#60311e9c');g.addColorStop(1,'#50312300');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  c.translate(-u,-v-hover);
  // A slight lean towards the greeting, keeping the feet anchored.
  c.translate(u,v);
  c.rotate((id==='spring'?-1:1)*(.006*breath-.014*wave));
  c.translate(-u,-v);
  c.save();
  if(wave>0) {
    const clip=new Path2D(rig.arm);
    clip.rect(sx,sy,w,h);
    c.clip(clip,'evenodd');
  }
  c.drawImage(sheet,sx,sy,w,h,sx,sy,w,h);
  c.restore();
  blink(c,rig,lid);
  if(wave>0){
    greet(c,rig,wave,swing);
    // Keep the original folded hand visible while the fingers open.
    if(wave<.22){
      c.save();
      c.clip(new Path2D(rig.arm));
      c.globalAlpha=1-ease(wave/.22);
      c.drawImage(sheet,sx,sy,w,h,sx,sy,w,h);
      c.restore();
    }
  }
  sparkle(c,rig.glint[0],rig.glint[1],14*shine);
  c.restore();
}

// The 800 × 560 transparent stage is aligned with the bottom of the login view.
export function drawFriends(c:Ctx,sheet:CanvasImageSource,ms:number){
  c.clearRect(0,0,800,560);
  c.save();
  c.translate(0,-160);
  for(const rig of cast)drawActor(c,sheet,rig,ms);
  c.restore();
}

export async function startFriends(canvas:HTMLCanvasElement){
  const sheet=canvasImage('summer-friends');
  await sheet.decode();
  if(!canvas.isConnected)return;
  const c=canvas.getContext('2d')!;
  const density=Math.min(1.5,qualityScale(),devicePixelRatio || 1);
  canvas.width=Math.round(800*density);
  canvas.height=Math.round(560*density);
  c.scale(canvas.width/800,canvas.height/560);
  c.imageSmoothingQuality='high';
  const gate=new FrameGate();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start=performance.now();
  const step=(now:number)=>{
    if(!canvas.isConnected)return;
    if(!reduced)requestAnimationFrame(step);
    if(gate.due(now,30))drawFriends(c,sheet,now-start);
  };
  step(start);
}
