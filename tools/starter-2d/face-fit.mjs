import { createCanvas, loadImage, Path2D } from '@napi-rs/canvas';
import { readFile } from 'node:fs/promises';

// Coordinates on a 162 × 154 proof sheet: face plate, eye centres, eye line,
// vertical scale, mouth centre. Use the same registration for all eyelid frames.
// Only the plate is shared. Each drawing supplies its brows, irises and expression.
export const eyeAnchors={
  '01':['27',48,115,104,.90,134], '02':['28',47,116,104,.94,130],
  '03':['28',47,116,106,1.04,134], '04':['27',48,115,104,.90,130],
  '05':['28',47,116,103,.94,129], '06':['27',47,116,101,.91,132],
  '27':['27',31,100,107,1,133], '28':['28',28,96,105,1,131],
  '29':['28',25,96,106,1.06,137], '30':['28',26,99,105,1.06,136],
  '31':['28',27,99,105,1,136], '32':['28',26,99,104,1,136],
  '33':['28',23,90,105,1.14,130], '34':['28',23,98,103,1.11,131],
  '37':['27',32,89,114,1.08,137], '90':['27',30,91,109,1.05,137],
  '91':['28',30,91,109,1.06,136],
};
const plates=new Map();
async function plate(id, tone, cleanMale=false) {
  const key=id+'-'+tone.join(',')+'-'+cleanMale;
  if(plates.has(key)) return plates.get(key);
  const master=await loadImage(await readFile(new URL('../../art-source/wardrobe/'+id+'-head.webp',import.meta.url)));
  const box=id==='27'?[743,177,364,405]:[692,65,474,475];
  const ctx=createCanvas(324,308).getContext('2d');
  ctx.drawImage(master,...box,0,0,324,308);
  const frame=ctx.getImageData(0,0,324,308);
  const data=frame.data;
  // Continue the blank forehead down the centre of the face. Preserve the
  // original edge, ears, jaw shading and transparency from the reference.
  for(let y=0;y<308;y++) for(let x=0;x<324;x++) {
    const i=(324*y+x)*4;
    const u=x/2,v=y/2;
    const warmCheek=clamp((data[i]-225)/21)*clamp((data[i+3]-180)/70);
    const wash=clamp(Math.max(oval(u,v,29,100,30,36),oval(u,v,98,97,34,37),oval(u,v,87,72,27,15),
      oval(u,v,64,131,22,13), cleanMale ? oval(u,v,32,120,24,18)*warmCheek*clamp((u-17)/10) : 0,
      cleanMale ? oval(u,v,100,120,26,18)*warmCheek*clamp((130-u)/10) : 0));
    const blush=Math.max(0,1-((Math.abs(u-64)-38)/29)**2-((v-123)/18)**2);
    const blank=[255,232-(cleanMale?15:38)*blush,220-(cleanMale?12:30)*blush];
    for(let k=0;k<3;k++) data[i+k]=(data[i+k]*(1-wash)+blank[k]*wash)*tone[k];
  }
  plates.set(key,frame);
  return frame;
}

const clamp=x=>Math.min(1,Math.max(0,x));
const oval=(x,y,cx,cy,rx,ry)=>clamp((1-((x-cx)/rx)**2-((y-cy)/ry)**2)*3);
export async function fitFace(source,id,tone) {
  const [base,left,right,eyeY,scale,mouth]=eyeAnchors[id];
  if(id===base) return source;
  const [,l,r,line,,lip]=eyeAnchors[base];
  const c=createCanvas(324,308).getContext('2d');
  c.imageSmoothingQuality='high';
  // Keep the mouth aligned with the jaw even on the narrow-eyed portraits.
  const width=(r-l)/(right-left);
  const split=eyeY+(mouth-eyeY)*.66;
  const cut=Math.round(2*(line+(split-eyeY)*scale));
  const offset=2*(l-width*left);
  c.drawImage(source.canvas,offset,2*(line-scale*eyeY),324*width,308*scale);
  // Move the mouth independently, without flattening the cheek paint.
  c.save(); c.beginPath(); c.rect(l+r-48,cut,96,308-cut); c.clip();
  c.drawImage(source.canvas,offset,2*(lip-mouth),324*width,308);
  c.restore();
  const result=c.getImageData(0,0,324,308);
  const cleanMale=id==='90';
  const dst=result.data, skin=(await plate(base,tone,cleanMale)).data;
  for(let y=0;y<308;y++) for(let x=0;x<324;x++) {
    const i=(y*324+x)*4;
    const u=x/2,v=y/2;
    const eye=Math.max(oval(u,v,l,line,26,23),oval(u,v,r,line,30,23));
    const brow=Math.max(oval(u,v,l,81,27,18),oval(u,v,r,81,30,18));
    const lips=oval(u,v,(l+r)/2,lip,21,['01','06','31','32','37'].includes(id)?13:7);
    const mark=id==='31'||id==='34'?oval(u,v,104,131,21,14):0;
    // Feather the surrounding skin, leaving saturated detail and lash ink opaque.
    const red=dst[i]/tone[0],green=dst[i+1]/tone[1],blue=dst[i+2]/tone[2];
    const colour=Math.max(red,green,blue)-Math.min(red,green,blue);
    const ink=clamp(Math.max((224-red)/65,(colour-40)/25,(blue-red)/30,(green-244)/10,lips,mark));
    // The base already provides skin. For the default male portrait, don't
    // paste the source's warm eye/mouth patches back over that same skin.
    // Keep dark linework, cool irises and bright sclera on the source layer.
    const warmSkin=cleanMale
      ? clamp((red-214)/26)*clamp((red-green-3)/8)*clamp((red-blue-4)/10)*clamp((244-green)/14)
      : 0;
    // Keep the tiny lip stroke connected without keeping its oval surround.
    const lipLine=cleanMale ? oval(u,v,(l+r)/2,lip,15,1.45)*clamp((251-red)/18) : 0;
    const opacity=Math.max(eye,brow,lips,mark)*dst[i+3]/255*(.45+.55*ink)*(1-warmSkin*(1-.66*lipLine));
    for(let k=0;k<3;k++) dst[i+k]=skin[i+k]+(dst[i+k]-skin[i+k])*opacity;
    dst[i+3]=skin[i+3];
  }
  c.putImageData(result,0,0);
  // The prince's earring extends past the jaw mask. Pin it to the new ear.
  if(id==='33') {
    c.save();
    c.translate(268,264); c.scale(1.12,1.12); c.translate(-210,-218);
    c.clip(new Path2D('M186 219 Q185 213 196 210 L199 198 Q201 190 208 197 L215 203 L229 202 Q237 202 231 214 L228 217 L235 230 L230 237 L218 236 L208 246 L199 244 L195 229 Z'));
    c.drawImage(source.canvas,0,0);
    c.restore();
  }
  return c;
}
