type Ctx=CanvasRenderingContext2D;
type Texture=CanvasImageSource|undefined;

// The ribbon ends are behind the skirt. Rotation is relative to the
// existing waist bone. The two tails lag the moving hem by different amounts.
function ribbons(ctx:Ctx,sheet:CanvasImageSource,time:number) {
  for(const dir of [-1,1]) {
    ctx.save();
    ctx.translate(21*dir,5);
    ctx.scale(-dir,1);
    const reach=dir>0 ? 153 : 125;
    ctx.rotate((dir>0 ? .24 : .05)+.093*Math.sin(time/370+dir*.7));
    ctx.drawImage(sheet,258,694,272,291,-reach,-8,reach+6,123);
    ctx.restore();
  }
}

export function sorbetSlot(c:Ctx,slot:string,shirt:Texture,skirt:Texture,shoes:Texture,time:number) {
  if(shirt && slot==='top') {
    c.drawImage(shirt,4,4,310,163,-40,-47,80,skirt?68:59);
  } else if(skirt && slot==='bottom') {
    ribbons(c,skirt,time);
    c.drawImage(skirt,4,168,310,196,-86,shirt?10:-3,172,shirt?86:100);
  } else if(shirt && slot==='armL') {
    // The non-waving hand always carries the bear. Pivot at its raised paw.
    c.rotate(13*Math.PI/180);
    c.save();
    c.translate(65,63);
    c.rotate(.08*Math.sin(time/417));
    c.drawImage(shirt,4,694,248,288,-17,-17,91,107);
    c.restore();
    c.drawImage(shirt,450,4,120,264,-17,-16,95,95);
  } else if(shirt && slot==='armR') {
    c.rotate(-12*Math.PI/180);
    c.drawImage(shirt,322,4,120,264,-90,-19,107,91);
  } else if(shirt && slot==='greeting') {
    c.scale(-1,1);
    c.rotate(.54);
    c.drawImage(shirt,580,217,228,228,-23,-94,116,119);
  } else if(shirt && slot==='palm') {
    // The open palm is part of the greeting sleeve.
  } else if(shoes && slot==='legL') {
    c.rotate(-.095);
    c.drawImage(shoes,536,694,124,388,-10,4,36,120);
  } else if(shoes && slot==='legR') {
    c.rotate(.045*Math.sin(time/406));
    c.drawImage(shoes,665,694,224,166,-1,-1,87,72);
  } else if(shoes && (slot==='bootL'||slot==='bootR')) {
    // The standing leg and bent leg each include their own sock and shoe.
  } else return false;
  return true;
}
