// Our shape masks use only absolute M/L/H/V/Q/C/Z commands. Trace them on
// Canvas2D directly, including on mini-game runtimes without a Path2D class.
const paths=new Map<string,string[]>();
export function trace(c:CanvasRenderingContext2D,d:string) {
  let commands=paths.get(d);
  if(!commands) {
    commands=d.match(/[MLHVQCZThA]|-?(?:\d*\.?\d+)(?:e[-+]?\d+)?/g)!;
    if(paths.size<256)paths.set(d,commands);
  }
  c.beginPath();
  let x=0,y=0,i=0,qx=0,qy=0;
  const num=()=>Number(commands![i++]);
  while(i<commands.length) {
    switch(commands[i++]){
      case 'M': c.moveTo(x=num(),y=num());break;
      case 'L': c.lineTo(x=num(),y=num());break;
      case 'H': c.lineTo(x=num(),y);break;
      case 'V': c.lineTo(x,y=num());break;
      case 'Q': c.quadraticCurveTo(qx=num(),qy=num(),x=num(),y=num());break;
      case 'T': c.quadraticCurveTo(qx=x*2-qx,qy=y*2-qy,x=num(),y=num());break;
      case 'h': c.lineTo(x+=num(),y);break;
      case 'A': {
        // The only arcs in the built-in emblems are unrotated circular arcs.
        const r=num();num();num();
        const large=num(),sweep=num(),ex=num(),ey=num(),dx=ex-x,dy=ey-y;
        const k=(large===sweep?-1:1)*Math.sqrt(Math.max(0,r*r/(dx*dx+dy*dy)-.25));
        const cx=(x+ex)/2-k*dy,cy=(y+ey)/2+k*dx;
        c.arc(cx,cy,r,Math.atan2(y-cy,x-cx),Math.atan2(ey-cy,ex-cx),!sweep);
        x=ex;y=ey;break;
      }
      case 'C': c.bezierCurveTo(num(),num(),num(),num(),x=num(),y=num());break;
      case 'Z': c.closePath();break;
    }
  }
}
