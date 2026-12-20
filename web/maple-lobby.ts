// Lobby-only joints traced on the original 400 × 546 Maple standing painting.
// No redraw or tint: the face, fabric and silhouette come from maple-stand.
type Point=readonly [number,number];
type Clip=readonly Point[];
type Ctx=CanvasRenderingContext2D;
const head:Clip=[[0,0],[400,0],[400,354],[217,354],[207,322],[174,318],[160,323],[143,322],[131,330],[0,356]];
// Small overlaps at the neckline, shoulders and under the skirt keep the
// seams closed when these artwork layers move away from their neutral pose.
const torso:Clip=[[132,319],[176,318],[188,334],[189,354],[189,378],[195,403],[212,454],[194,468],[126,468],[112,455],[122,420],[134,391],[132,369],[126,352]];
const leftArm:Clip=[[124,326],[145,334],[142,353],[138,371],[133,386],[130,398],[127,410],[124,422],[119,431],[98,431],[98,405],[109,365]];
const rightArm:Clip=[[174,330],[190,325],[199,348],[204,378],[214,394],[229,431],[207,431],[203,420],[198,406],[193,394],[189,379],[184,358]];
const leftLeg:Clip=[[127,446],[166,445],[166,546],[124,546]];
const rightLeg:Clip=[[163,448],[201,447],[197,546],[161,546]];
const deg=Math.PI/180;
function joint(c:Ctx,x:number,y:number,angle:number) {
  c.translate(x,y);c.rotate(angle*deg);c.translate(-x,-y);
}
function paint(c:Ctx,texture:CanvasImageSource,clip:Clip) {
  c.save();c.beginPath();c.moveTo(...clip[0]!);
  for(const p of clip.slice(1)) c.lineTo(...p);
  c.closePath();c.clip();c.drawImage(texture,0,0);c.restore();
}
type Gesture='wave'|'coy'|'ballet'|'joy';
const isGesture=(s:string|undefined):s is Gesture=>s==='wave'||s==='coy'||s==='ballet'||s==='joy';

export function paintMapleGesture(c:Ctx,texture:CanvasImageSource,action:string|undefined,time:number=0) {
  if(!isGesture(action)) return false;
  const t=Number.isFinite(time) ? time : 0;
  const wave=Math.sin(t/104), sway=Math.sin(t/234), breath=Math.sin(t/370);
  const lift=action==='joy'?14*Math.pow(Math.sin(t/179),2):action==='ballet'?3+3*sway:0;
  const lean=action==='ballet'?4+3*sway:action==='coy'?2:action==='joy'?-2-2*wave:1;
  const nod=action==='coy'?-11+2*breath:action==='ballet'?5+3*sway:action==='joy'?-5+2*wave:-3+2*breath;
  const arms=action==='wave'?[80+11*wave,-9+3*breath]:action==='coy'?[14+2*breath,-15+2*breath]:
    action==='ballet'?[44+11*sway,-57+7*sway]:[89+9*wave,-94-9*wave];
  c.save();
  c.translate(0,-lift);
  c.save();
  if(action==='ballet') joint(c,149,453,14+5*sway);
  else if(action==='joy') joint(c,149,454,9+5*wave);
  paint(c,texture,leftLeg);c.restore();
  c.save();
  if(action==='ballet') {c.translate(0,-5);joint(c,180,454,-19+5*sway);}
  else if(action==='joy') joint(c,180,454,-8-4*wave);
  paint(c,texture,rightLeg);c.restore();

  joint(c,164,446,lean);
  // Arm pixels are painted before the torso; the collar and cuffs retain
  // their layering without thin cracks at the shoulder pivot.
  c.save();joint(c,137,346,arms[0]!);paint(c,texture,leftArm);c.restore();
  c.save();joint(c,186,345,arms[1]!);paint(c,texture,rightArm);c.restore();
  paint(c,texture,torso);
  c.save();joint(c,158,321,nod);paint(c,texture,head);c.restore();
  c.restore();
  return true;
}
