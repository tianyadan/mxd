// Shared drawing tools for the embroidered hems, jewellery and headdresses.
// Coordinates are local to each garment. No raster costume sheets are used.
import { Path2D } from '@napi-rs/canvas';

export function brushes(c, [light, main, dark, trim, stone]) {
  c.lineJoin = c.lineCap = 'round';
  const ink = '#492337', honey = '#8e451e', cream = '#fff7dd', sun = '#ffdf72';
  const shine = '#fffce690', shade = '#28153f55';
  function ramp(g, colors) {
    colors.forEach((color,i) => g.addColorStop(i/(colors.length-1), color));
    return g;
  }
  const wash = (top,bottom,...colors) => ramp(c.createLinearGradient(0,top,0,bottom),colors);
  const silk = (left,right,...colors) => ramp(c.createLinearGradient(left,0,right,0),colors);
  const halo = (x,y,r,...colors) => ramp(c.createRadialGradient(x,y,0,x,y,r),colors);
  const gold = (top,bottom) => wash(top,bottom,'#fffdcf','#ffdc62','#d88024','#fff692','#b55c22');
  const silver = (top,bottom) => wash(top,bottom,'#ffffff','#edf6ff','#a4b4ce','#fffdf6','#8192bd');
  const cloth = (top,bottom) => wash(top,bottom,light,main,main,dark);
  const surface = (d,fill=null,stroke=dark,w=2.6) => {
    const p = typeof d === 'string' ? new Path2D(d) : d;
    if (fill) { c.fillStyle=fill; c.fill(p); }
    if (stroke && w) { c.lineWidth=w; c.strokeStyle=stroke; c.stroke(p); }
  };
  const line = (d,stroke=dark,w=2) => surface(d,null,stroke,w);
  const oval = (x,y,rx,ry,fill,stroke=null,w=1.5,angle=0) => {
    const p=new Path2D();
    p.ellipse(x,y,rx,ry,angle,0,2*Math.PI);
    surface(p,fill,stroke,w);
  };
  const dot = (x,y,r,fill=cream,stroke=null,w=1.5) => oval(x,y,r,r,fill,stroke,w);
  function place(x,y,scale,turn,fn) {
    c.save(); c.translate(x,y); c.rotate(turn); c.scale(scale,scale);
    fn(); c.restore();
  }
  function mirror(fn) {
    fn();
    c.save(); c.scale(-1,1); fn(); c.restore();
  }
  function clip(d,fn) {
    c.save(); c.clip(new Path2D(d)); fn(); c.restore();
  }
  function rays(count,fn) {
    for (let k=0;k<count;k++) place(0,0,1,Math.PI*2*k/count,()=>fn(k));
  }
  function spark(x,y,size,fill='#fffef3') {
    place(x,y,size/10,0,()=>{
      surface('M-8 0Q-1.4 0 0 -12Q1.4 0 8 0Q1 1 0 12Q-1 1 -8 0Z',fill,null);
    });
  }
  function pearl(x,y,r,tint='#c2b4dd') {
    dot(x,y,r,halo(x-r*.3,y-r*.36,r*1.5,'#fff',cream,tint,'#94669d'),honey,r*.1+.45);
    dot(x-r*.34,y-r*.37,r*.22,'#fff');
  }
  function gem(x,y,r,color=stone,metal=true) {
    if (metal) dot(x,y,r*1.3,gold(y-r,y+r),honey,r*.11+.3);
    dot(x,y,r,halo(x+.2*r,y+.6*r,1.8*r,'#fff',color,dark),ink,r*.1+.5);
    oval(x-.32*r,y-.39*r,.47*r,.22*r,'#ffffffde',null,0,-.42);
    dot(x+.46*r,y+.22*r,.14*r,'#fff');
  }
  function jewel(x,y,r,color=stone) {
    place(x,y,r/20,0,()=>{
      surface('M0 -29L23 0L0 29L-23 0Z',gold(-25,25),honey,1.8);
      surface('M0 -22L16 0L0 22L-16 0Z',wash(-22,22,dark,color,cream),dark,1.3);
      surface('M0 -22L7 0L0 22L-7 0Z',wash(-22,22,cream,color,dark),null);
      surface('M0 -22L-7 0H-16Z',shine,null);
      spark(-5,-8,6);
    });
  }
  function star(x,y,size,color=sun,points=5,angle=0) {
    place(x,y,size/20,angle,()=>{
      const path=new Path2D();
      for(let i=0;i<points*2;i++) {
        const a=i*Math.PI/points, r=i%2===0 ? 20 : 9;
        path.lineTo(r*Math.sin(a),-r*Math.cos(a));
      }
      path.closePath(); surface(path,wash(-18,20,'#fffde4',color,color,'#d0682c'),honey,1.4);
      rays(points,()=>surface('M0 0V-19L5 -7Z',shine,null));
    });
  }
  function bloom(x,y,r,color=trim,n=6,core=sun) {
    place(x,y,r/25,.14,()=>{
      rays(n,()=>{
        surface('M0 1C-18 -6 -12 -28 0 -24C12 -28 18 -6 0 1Z',
          wash(-25,0,cream,color,color,dark),ink,1);
        surface('M0 -3Q-1 -15 -6 -19Q-1 -18 0 -3',shine,null);
      });
      gem(0,0,5.7,core);
    });
  }
  function leaf(x,y,h,turn,color='#69bb52',vein='#2b5f46') {
    place(x,y,h/50,turn,()=>{
      surface('M0 0C-19 -12 -14 -34 2 -50C-1 -34 29 -20 0 0Z',
        silk(-12,14,vein,color,cream),vein,1.7);
      line('M0 0Q3 -20 1 -41M1 -11L-7 -20M1 -19L10 -27M2 -25L-4 -32',vein,1.4);
    });
  }
  function feather(x,y,h,turn,color=cream,edge=dark) {
    place(x,y,h/100,turn,()=>{
      surface('M0 0Q-23 -9 -20 -28L-14 -23Q-23 -40 -13 -56L-11 -49Q-10 -73 21 -99Q16 -85 23 -71L17 -63L25 -67Q29 -48 18 -36L26 -40Q25 -21 9 -9L16 -9Q9 -2 0 0Z',
        wash(-100,0,cream,color,color,edge),edge,1.7);
      surface('M0 -3Q-10 -57 20 -95Q-2 -54 0 -3',shine,null);
      line('M-3 9Q-4 -50 17 -90M-1 -14L9 -23M1 -35L17 -49M4 -48L-7 -61M-2 -23L-12 -40',edge,1.3);
      line('M-1 4Q-2 -50 15 -85',cream,1.3);
    });
  }
  function bow(x,y,size,color=trim,core=stone,turn=0) {
    place(x,y,size/50,turn,()=>{
      mirror(()=>{
        surface('M2 4Q16 18 23 46L33 36L46 39Q30 19 26 0Z',wash(0,41,dark,color,color),dark,1.7);
        line('M26 40L33 33L39 34',sun,2);
        surface('M1 1C16 -19 47 -36 48 -14L49 16Q47 28 32 17Q19 9 2 8Z',
          silk(0,49,dark,color,cream,color),dark,2);
        surface('M10 3Q43 2 45 16Q35 15 10 3Z',shade,null);
        line('M9 -1Q33 -15 42 -15',shine,3);
      });
      gem(0,2,8,core);
    });
  }
  function bell(x,y,r) {
    place(x,y,r/15,0,()=>{
      dot(0,13,4,ink);
      surface('M-16 8C-11 4 -16 -15 0 -15C16 -15 11 4 16 8Q0 16 -16 8Z',gold(-14,13),honey,2);
      line('M-14 6Q0 11 14 6',honey,1.6);
      spark(-5,-7,5);
    });
  }
  function dangle(x,y,length,color=stone) {
    line(`M${x} ${y}v${length}`,honey,3);
    for(let i=1;i<length-8;i+=9) pearl(x,y+i,4);
    jewel(x,y+length,9,color);
  }
  function chain(x1,y1,x2,y2,dip,r=3) {
    const count=Math.floor(Math.hypot(x2-x1,y2-y1,dip*2)/(2*r));
    for(let k=0;k<=count;k++) {
      const t=k/count;
      pearl(x1+(x2-x1)*t,y1+(y2-y1)*t+4*dip*t*(1-t),r,'#ffb327');
    }
  }
  return { c,light,main,dark,trim,stone,ink,honey,cream,sun,shine,shade,
    wash,silk,halo,gold,silver,cloth,surface,line,oval,dot,place,mirror,clip,rays,
    spark,pearl,gem,jewel,star,bloom,leaf,feather,bow,bell,dangle,chain };
}
