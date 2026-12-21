// Compact tier marks for the limited space beside a battle name or portrait.
export function vipColors(level:number) {
  if(level>=13) return ['#fff5a3','#ff5986','#87073f'] as const;
  if(level>=10) return ['#ffe8fc','#ec98ff','#5d1787'] as const;
  if(level>=7) return ['#ffe884','#ff9425','#902913'] as const;
  if(level>=4) return ['#b5fff8','#56dffd','#14418f'] as const;
  return ['#ffed9a','#ffd775','#75421d'] as const;
}

export function vipMark(level?:number) {
  if(!level) return '';
  const [ink,edge,base]=vipColors(level);
  return `<em aria-label="VIP ${level}" class="vip-mark" style="--ink-v:${ink};--rim-v:${edge};--bg-v:${base}">V${level}</em>`;
}

export function battleName(c:CanvasRenderingContext2D,level:number, text:string, x:number, y:number, size:number,
    team:string, now:number, reduced:boolean) {
  const [ink,edge,base]=vipColors(level);
  c.save();
  c.textAlign='center';
  c.textBaseline='middle';
  c.lineJoin='round';
  c.font='900 '+size+'px "PingFang SC","Microsoft YaHei",system-ui,sans-serif';
  const width=Math.min(119,c.measureText(text).width);
  c.lineWidth=4;
  c.strokeStyle=team;
  c.strokeText(text,x+23,y,width);
  const sheen=c.createLinearGradient(x,y-size*.5,x,y+size*.5);
  sheen.addColorStop(0,'#fff');
  sheen.addColorStop(.55,ink);
  sheen.addColorStop(1,edge);
  c.fillStyle=sheen;
  c.fillText(text,x+23,y,width);
  c.translate(x-width/2-3,y);
  c.beginPath();
  c.moveTo(-22,0);
  for(const [dx,dy] of [[-16,-10],[16,-10],[22,0],[16,10],[-16,10]] as const) c.lineTo(dx,dy);
  c.closePath();
  c.fillStyle=base;
  c.fill();
  c.strokeStyle='#4d1a18';
  c.lineWidth=3.5;
  c.stroke();
  c.strokeStyle=sheen;
  c.lineWidth=1.6;
  c.stroke();
  c.fillStyle=ink;
  c.font='italic 900 16px system-ui';
  c.fillText('V'+level,0,0,32);
  if(level>=7) {
    c.translate(15,-9);
    const r=level>=10 && !reduced?4+2*Math.sin(now/340):4;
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
