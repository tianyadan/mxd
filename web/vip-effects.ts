import { vipCrest, vipCrestUrl } from './vip-crest';

// Name colours have different breakpoints from the four crest designs.
export function vipColors(level:number) {
  if(level===14) return ['#ffbda2','#ff5651','#ed152f','#690c21'] as const;
  if(level>=10) return ['#f5ccff','#d785ff','#a04bff','#3a0b65'] as const;
  return ['#bef5ff','#51c5ff','#2781ff','#072559'] as const;
}

export function vipNameStyle(level:number) {
  const [light,ink,shade,edge]=vipColors(level);
  return `--vip-light:${light};--vip-ink:${ink};--vip-shade:${shade};--vip-edge:${edge}`;
}

export function vipMark(level?:number) {
  return level ? vipCrest(level,true) : '';
}

// The same compact art is drawn on the canvas every frame once decoded.
const badges=new Map<number,HTMLImageElement>();
export function battleName(c:CanvasRenderingContext2D,level:number, text:string, x:number, y:number, size:number,
    team:string, now:number, reduced:boolean) {
  const [light,ink,shade,edge]=vipColors(level);
  c.save();
  c.textAlign='center';
  c.textBaseline='middle';
  c.lineJoin='round';
  c.font='900 '+size+'px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",system-ui,sans-serif';
  // The caller reserves 85 px on either side, including team outlines.
  const width=Math.min(110,c.measureText(text).width);
  const label=x+27, left=x-width/2-27;
  c.strokeStyle=team;
  c.lineWidth=6;
  c.strokeText(text,label,y,width);
  c.strokeStyle=edge;
  c.lineWidth=3;
  c.strokeText(text,label,y,width);
  const sheen=c.createLinearGradient(x,y-size*.5,x,y+size*.5);
  sheen.addColorStop(0,light);
  sheen.addColorStop(.42,ink);
  sheen.addColorStop(.78,shade);
  sheen.addColorStop(1,ink);
  c.fillStyle=sheen;
  c.fillText(text,label,y,width);
  let badge=badges.get(level);
  if(!badge && typeof Image!=='undefined') {
    badge=new Image();
    badge.src=vipCrestUrl(level,true);
    badges.set(level,badge);
  }
  if(badge?.complete && badge.naturalWidth) c.drawImage(badge,left,y-15,50,30);
  else {
    c.fillStyle='#ffec88';
    c.strokeText('V'+level,left+25,y,45);
    c.fillText('V'+level,left+25,y,45);
  }
  if(level>=9) {
    c.translate(left+39,y-9);
    const r=reduced?3:3+1.5*Math.sin(now/340);
    c.beginPath();
    c.moveTo(0,-r*1.25);
    for(let i=1;i<8;i++){
      const angle=i*Math.PI/4, dist=i%2?r*.32:r;
      c.lineTo(Math.sin(angle)*dist,-Math.cos(angle)*dist*1.25);
    }
    c.closePath();
    c.fillStyle='#fffdeb';
    c.fill();
  }
  c.restore();
}
