// Common art for the baked inventory icon, hand pose and ultimate close-up.
// The local origin is the centre of the silver lip. Heights are relative to
// the model's projected length so the fire stays seated while aiming.
export function torchFlame(c:CanvasRenderingContext2D, height:number, phase:number, charge:number) {
  const {sin,cos}=Math;
  const w=sin(phase), curl=cos(phase*2.1), tip=sin(phase*1.77);
  c.save();
  c.scale(height/100,height/100);
  const glow=c.createRadialGradient(0,-32,0,0,-32,62);
  glow.addColorStop(0,'#ffffedef');
  glow.addColorStop(.29,'#ffdf4cca');
  glow.addColorStop(.61,'#ff602535');
  glow.addColorStop(1,'#ff4b1b00');
  c.fillStyle=glow;
  c.fillRect(-63,-94,126,124);
  c.scale(.9+.19*charge,1+charge*.32+.044*tip);
  const fire=(x:number,lean:number,scale:number,h:number,heat:string[])=>{
    c.save();
    c.translate(x,0);
    c.transform(scale,0,lean,h,0,0);
    const g=c.createLinearGradient(0,0,0,-98);
    heat.forEach((color,i)=>g.addColorStop(i/(heat.length-1),color));
    c.fillStyle=g;
    c.beginPath();
    c.moveTo(-18,0);
    c.bezierCurveTo(-18,-22,-43,-30,-22+w*3,-66);
    c.quadraticCurveTo(-25+w*6,-48,-15,-48);
    c.bezierCurveTo(-7,-67,-21+curl*6,-64,3+tip*7,-83);
    c.quadraticCurveTo(14+tip*7,-94,9+w*11,-106);
    c.bezierCurveTo(32+w*6,-83,3+w*8,-76,15,-60);
    c.quadraticCurveTo(26,-46,25+curl*5,-64);
    c.bezierCurveTo(43,-36,18,-29,25,-19);
    c.quadraticCurveTo(32,-28,36+tip*4,-28);
    c.quadraticCurveTo(33,-11,17,0);
    c.closePath();
    c.fill();
    c.restore();
  };
  const outer=['#2155ff','#02e8ff','#ffb7b4','#ff7938','#f43712'];
  const middle=['#1184ff','#34eaff','#ffffda','#ffb336','#ff6631'];
  const heart=['#6ffaff','#ffffff','#ffffff','#fff6b3'];
  fire(3,-.34+.07*w,.61,.66+.065*curl,outer);
  fire(-2,.3+.075*tip,-.67,.67-.075*curl,outer);
  fire(0,-.04+.12*curl,.98,.97,outer);
  fire(0,-.04+.12*curl,.78,.88,middle);
  fire(-1,.23+.05*w,-.52,.6,middle);
  fire(2,-.29-.06*w,.43,.5,heart);
  fire(-1,.08+.07*curl,.39,.62,heart);
  fire(-3,.24+.08*tip,-.34,.46,heart);
  const core=c.createRadialGradient(0,-20,2,0,-20,32);
  core.addColorStop(0,'white');core.addColorStop(1,'#fffac200');
  c.fillStyle=core;c.fillRect(-32,-52,64,64);
  c.restore();
}
