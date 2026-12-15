import {drawFriends} from '../web/friends-render';
import {starterLook} from '../assets/scripts/online/look';
import {trace} from '../web/trace';
import type {Session} from './session';
import type {Stage} from './ui';

// All hit rectangles and painted controls are in the same 1280 × 720 design space.
function airship(u:Stage,x:number,y:number,width:number,roll:number){
  const c=u.c;
  c.save();c.translate(x+width/2,y+width*.414);c.rotate(roll);c.scale(width/157,width/157);c.translate(-78,-65);
  c.strokeStyle='#8d5152';c.lineWidth=2;
  const shape=(d:string,fill?:string|CanvasGradient)=>{
    trace(c,d);if(fill){c.fillStyle=fill;c.fill();}c.stroke();
  };
  shape('M34 48L54 100M68 48L70 101M104 45L91 100M133 43L104 98');
  shape('M28 41L4 20L10 47L3 66L31 55Z','#319aad');
  shape('M22 41C22 -7 150 -7 150 41C150 89 22 89 22 41Z',u.gradient(8,69,'#fff5b2','#e7753c'));
  shape('M66 7Q26 39 66 75L79 77Q52 41 79 5ZM102 6Q138 41 102 76L117 72Q155 39 117 10Z',u.gradient(7,65,'#ffb198','#c33e4d'));
  shape('M86 19Q87 37 98 37Q87 39 86 56Q84 40 72 37Q84 35 86 19Z','#fff9c9');
  shape('M37 89L55 94L62 82L91 82L95 93L125 87Q99 128 54 112Z','#995039');
  shape('M47 101Q77 107 111 100Q84 128 54 112Z','#3596b0');
  c.strokeStyle='#fff7df';c.lineWidth=5;c.lineCap='round';shape('M37 34Q43 20 61 17M79 15L93 14');
  c.strokeStyle='#ffda60';shape('M42 94Q92 107 120 92');c.restore();
}
function sky(u:Stage,creating:boolean){
  const c=u.c,t=u.animation;
  const ease=(period:number)=>(1-Math.cos(Math.PI*t/period))/2;
  c.save();c.translate(585,600);c.scale(1.012+.052*ease(23000),1.012+.052*ease(23000));
  c.translate(-590+23*ease(23000),-600);u.background('sky-garden');c.restore();
  airship(u,(creating?542:640)-170*ease(26000),(creating?168:118)+90*ease(26000)-8+21*ease(5000),
    creating?104:133,.07-.19*ease(5000));
  for(let i=0;i<18;i++){
    c.save();c.translate(i*137%750,120+i*89%470);
    const f=.5+Math.sin(t/690+i)*.5;c.scale(f,f);
    trace(c,'M0 -12L2 -3L10 0L2 3L0 12L-2 3L-10 0L-2 -3Z');
    c.fillStyle='#fffbe1';c.fill();c.restore();
  }
  const friends=u.art.image('summer-friends');
  if(friends){
    c.save();c.translate(0,creating?222:160);
    if(creating)c.scale(.88,.88);
    drawFriends(c,friends,t,false);c.restore();
  }
  c.save();c.translate(creating?108:139,34+8*ease(4200));c.rotate(-.017*ease(4200));
  c.shadowBlur=6;c.shadowColor='#27539c99';c.shadowOffsetY=6;
  u.image('logo',0,0,creating?452:490,creating?149:161);c.restore();
  for(let i=0;i<22;i++){
    const f=(t+1710*i)/(7000+(i%5)*1600)%1;
    c.save();c.translate(i*101%1440-240+350*f+56*Math.sin(f*10),-40+800*f);c.rotate(11.5*f);
    c.scale(i%5===4?1.4:1,.75+.4*Math.cos(f*12));
    trace(c,'M-11 5Q-9 -6 11 -5Q9 6 -11 5Z');
    c.fillStyle=u.gradient(-4,10,i%4?'#fff3e4':'#eeff91',i%4?'#ff91ae':'#66b640');c.fill();c.restore();
  }
}

function book(u:Stage,g:Session){
  const m=g.creating,x=m?678:783,y=m?75:131,w=m?550:429,h=m?590:485,cx=x+w/2,cy=y-1;
  const c=u.c;
  c.save();c.shadowOffsetY=13;c.shadowBlur=19;c.shadowColor='#123b6d77';
  u.rect(x,y+6,w,h,'#783710',39);c.restore();
  u.rect(x+2,y+2,w-4,h-4,'#ffde80',37,'#9a4b20',4);
  u.rect(x+9,y+9,w-18,h-20,u.gradient(y,h,'#fffdf9','#ffedbf'),30,'#fff9d8',5);
  u.rect(cx-139,cy-29,278,65,'#873b13',32);
  const sheen=u.gradient(cy-32,64,'#ffd374','#ff9017');
  sheen.addColorStop(.32,'#ffab31');sheen.addColorStop(.55,'#ff8b11');sheen.addColorStop(.56,'#ed6712');
  u.rect(cx-139,cy-32,278,62,sheen,31,'#994013',3);
  u.rect(cx-135,cy-28,270,53,'#00000000',27,'#ffe583',3);
  for(const side of [-1,1]){
    c.save();c.translate(cx+side*135,cy-25);c.scale(side,1);
    trace(c,'M-8 8Q0 -13 26 -12Q19 7 -8 8Z');
    c.fillStyle=u.gradient(-11,19,'#eafb77','#60bd23');c.fill();c.strokeStyle='#487636';c.lineWidth=2.7;c.stroke();
    c.translate(-35,23);c.rotate(.7854);u.rect(-7,-7,14,14,'#fffacf',1,'#ffb42e',2);c.restore();
  }
  u.text(g.invite?'加入房间 '+g.invite:'浮 岛 营 地',cx,cy,30,'#fffde4',182,'#ae4c12');
  const ty=m?119:181,tw=m?241:169;
  u.rect(cx-tw-4,ty-4,tw*2+8,52,'#ebc48769',16);
  ['账号登录','创建角色'].forEach((label,i)=>{
    const active=Boolean(i)===m,tx=cx+(i-1)*tw;
    if(active){
      u.rect(tx,ty+3,tw,44,'#187368',13);
      u.rect(tx,ty,tw,44,u.gradient(ty,44,'#47d9bf','#059888'),13,'#88fde0',1);
    }
    u.text(label,tx+tw/2,ty+22,21,active?'#fff':'#8f5925',136,active?'#157669':'');
    u.hit(tx,ty,tw,44,()=>{
      if(!active){
        g.creating=!!i;g.password='';g.account=g.creating?'':g.remembered;
        g.remember=!g.creating&&!!g.remembered;
      }
    },label);
  });
}

export function login(u:Stage,g:Session){
  const m=g.creating,c=u.c;
  sky(u,m);book(u,g);
  if(m){
    u.text('选择角色性别',769,191,20,'#86461e');
    (['male','female'] as const).forEach((gender,i)=>{
      const x=708+i*251,active=gender===g.gender;
      u.rect(x,213,239,146,u.gradient(213,146,i?'#ffe0e2':'#d1f3ff','#fff6dd'),15,active?'#14b7a1':'#e5ad55',active?4:2);
      u.hero(starterLook(gender),x+61,354,137);
      u.circle(x+217,232,11,'#fff9ed','#dfb273',2);
      if(active)u.circle(x+217,232,7,'#20bca3');
      u.text(i?'女':'男',x+163,274,25,i?'#dc4590':'#1085cf');
      u.text(i?'橘花旅人':'青林探险家',x+163,305,18,'#824419',136);
      u.hit(x,213,239,146,()=>g.gender=gender,i?'女角色':'男角色');
    });
    u.image('weapon/01-01',823,365,36,34);
    u.text('赠送新手装和橡果手炮 · 属性相同',987,381,17,'#90511d',263);
  }
  const x=m?824:825,w=m?374:345;
  const field=(name:string,label:string,hint:string,value:string,y:number,save:(s:string)=>void,secret=false)=>{
    const limit=secret?128:12;
    u.text(label,m?764:x+(secret?21:53),m?y+27:y-20,20,'#76431e');
    u.rect(x,y,w,55,'#fffef4',16,'#dfb676',2);
    const saved=secret&&g.useSaved;
    const s=value?(secret?'•'.repeat(Math.min(24,value.length)):value):saved?'••••••••':hint;
    c.save();c.font='21px sans-serif';c.textAlign='left';c.fillStyle=value||saved?'#663718':'#aa8c69';
    c.fillText(s,x+18,y+27);c.restore();
    u.hit(x,y,w,55,()=>g.keyboard(value,limit,save),label,{
      name,hint,value,secret,limit,save,submit:()=>g.login(),
      autocomplete:secret?(m?'new-password':'current-password'):'username'
    });
  };
  field('name','冒险家账号','输入角色名',g.account,m?410:275,s=>g.account=s);
  field('password','密码',m?'设置至少 6 位密码':'输入密码',g.password,m?480:376,s=>g.password=s,true);
  if(!m){
    u.rect(825,448,25,25,g.remember?'#10b095':'#fffef1',7,'#cb8228',2);
    if(g.remember){
      c.save();trace(c,'M830 460L836 467L846 453');c.strokeStyle='white';c.lineWidth=4;c.stroke();c.restore();
    }
    u.text('记住密码',896,460,19,'#774320');
    u.text('仅限私人设备 · 30 天',1093,460,16,'#985822',156);
    u.hit(825,437,345,45,()=>g.toggleRemember(),'记住密码');
  }
  const bx=m?742:849,by=m?547:489,bw=m?421:297;
  u.rect(bx,by+5,bw,62,'#a44912',32);
  const grad=u.gradient(by,62,'#ffdf64','#ff901c');grad.addColorStop(.4,'#ffa111');grad.addColorStop(.65,'#ff7517');
  u.rect(bx,by,bw,62,grad,31,'#c15b18',3);
  u.rect(bx+4,by+4,bw-8,54,'#00000000',30,'#ffe271',3);
  const button=m?'创建并进入':'进入游戏';
  u.text(button,bx+bw/2,by+30,27,'#fffcef',230,'#b44c17');
  u.text('›',bx+bw/2+(m?94:80),by+29,30,'#fffaaf');
  u.hit(bx,by,bw,62,()=>g.login(),button);
  u.circle(bx+bw/2-79,by+85,5,'#7bc843','#46982e');
  u.text(m?'请记住账号和密码':'角色进度保存在本服',bx+bw/2+8,by+85,16,'#915e33');
  if(g.host.legacy){
    u.badge('旧版单机',1154,665,100,38,'#fffde4',16);u.hit(1154,665,100,38,g.host.legacy);
  }
  if(g.host.fullScreen){
    u.circle(1229,41,24,'#173e6899','#faffff',2);
    c.save();c.lineWidth=3;c.strokeStyle='white';trace(c,'M1217 37V29H1225M1233 29H1241V37M1241 45V53H1233M1225 53H1217V45');c.stroke();c.restore();
    u.hit(1204,16,50,50,g.host.fullScreen,'全屏');
  }
}
