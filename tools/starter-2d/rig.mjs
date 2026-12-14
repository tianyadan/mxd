// Positions are authored on the existing 400 × 546 dressing-room guide.
// Spine uses Y up, with its root at ground level. Battle uses the 598 × 378
// guide, keeping the aiming anchor at x=370 in either facing direction.
const rotate = (...keys) => keys.map(([time,value])=>({time,value}));
const move = (...keys) => keys.map(([time,x,y])=>({time,x,y}));
const switchArt = (...keys) => ({attachment:keys.map(([time,name])=>({time,name}))});
const round = v => Math.round(v * 1000) / 1000;

export function skeleton(suit, parts) {
  const girl=suit==='female';
  const doc={
    skeleton:{spine:'4.2.00',x:-200,y:-6,width:400,height:546,images:'./images/'},
    bones:[{name:'root'}],slots:[],skins:[{name:'default',attachments:{}}],animations:{},
  };
  const origin={root:[200,540]};
  const bone=(name,parent,x,y,rotation=0)=>{
    const [px,py]=origin[parent];
    origin[name]=[x,y];
    doc.bones.push({name,parent,x:round(x-px),y:round(py-y),rotation});
  };
  const slot=(name,bone,pieces,initial=pieces[0][0])=>{
    doc.slots.push({name,bone,...(initial?{attachment:initial}:{})});
    const attachments=doc.skins[0].attachments[name]={};
    for (const [key,sx,sy=sx,dx=0,dy=0] of pieces) {
      const {image,dx:u,dy:v}=parts[key];
      attachments[key]={
        x:round((image.width/2-u)*sx+dx),y:round((v-image.height/2)*sy+dy),
        width:round(image.width*sx),height:round(image.height*sy),
      };
    }
  };

  const nx=girl?187:184, ny=girl?316:314;
  const lean=girl?-10:-12.5;
  const hx=girl?.656:.719, hy=girl?.738:.748;
  bone('hips','root',196,403);
  bone('legL','hips',girl?177:174,415);
  bone('legR','hips',girl?205:212,416);
  bone('chest','hips',196,392);
  bone('coat','chest',193,girl?349:373);
  bone('armL','chest',161,319,girl?-13:-8);
  bone('armR','chest',girl?225:230,320,girl?12:4);
  bone('wrist','armR',origin.armR[0]+(girl?116:149)*.393,320+(girl?-1:-31)*.389);
  bone('neck','chest',nx,ny);
  bone('head','neck',nx,ny,lean);
  bone('eyes','head',nx,ny);
  if (girl) {
    bone('curlL','head',nx-83,ny-15,10);
    bone('curlR','head',nx+96,ny-48,10);
    slot('curlL','curlL',[['curlL',.414,.517]]);
    slot('curlR','curlR',[['curlR',.428,.556]]);
  }
  bone('low','root',girl?355:353,girl?248:251);
  bone('knee','low',origin.low[0]+(girl?-390:-357)*.6,origin.low[1]+(girl?120:111)*.578);
  slot('legL','legL',[['legL',.33,girl?.376:.368]]);
  slot('legR','legR',[['legR',.33,girl?.378:.368]]);
  slot('bootL','legL',[['bootL',.33,girl?.376:.368]]);
  slot('bootR','legR',[['bootR',.33,girl?.378:.368]]);
  const garment=name=>slot(name,'coat',[[name,girl?.413:.434,girl?.413:.414]]);
  const arms=()=>{
    slot('armL','armL',[['armL',.355,.376]]);
    slot('armR','armR',[['armR',.354,.38]]);
  };
  if (!girl) arms();
  garment('bottom');
  garment('top');
  if (girl) arms();
  slot('heel','knee',[['heel',.60,.578]],null);
  slot('prone','low',[['prone',.60,.578]],null);
  slot('portrait','head',[['head',hx,hy]]);
  slot('lids','eyes',[['closed',hx,hy],['happy',hx,hy]],null);
  slot('palm','wrist',[['palm',.393,.389]],null);
  slot('greeting','armR',[['greeting',.393,.389]],null);

  const anim=doc.animations;
  const period=4.8;
  const oscillate=(size,offset=0,cycles=1)=>{
    const result=[];
    for(let i=0;i<=24;i++) {
      const t=i*period/24;
      result.push([round(t),round(size*Math.sin((t-offset)*Math.PI*2*cycles/period))]);
    }
    return result;
  };
  anim.Idle={
    bones:{
      chest:{rotate:rotate(...oscillate(1.6)),translate:move(...oscillate(2.35,0,2).map(([t,y])=>[t,0,y]))},
      head:{rotate:rotate(...oscillate(2.5,.48)),translate:move(...oscillate(.82,.28,2).map(([t,y])=>[t,0,y]))},
      armL:{rotate:rotate(...oscillate(4,.3))},
      armR:{rotate:rotate(...oscillate(-5,.62))},
      coat:{rotate:rotate(...oscillate(-1.55,.12))},
    },
    slots:{lids:switchArt([0,null],[2.25,'closed'],[2.38,null],[period,null])},
  };
  if (girl) {
    anim.Idle.bones.curlL={rotate:rotate(...oscillate(-4,.59))};
    anim.Idle.bones.curlR={rotate:rotate(...oscillate(-4.7,.83))};
  }
  anim.Blink={slots:{lids:switchArt([0,null],[.48,'closed'],[.67,null],[1.65,null])}};
  anim.Wave={
    bones:{
      chest:{rotate:rotate([0,0],[.45,4],[1.5,3],[2.2,0])},
      head:{rotate:rotate([0,0],[.45,girl?6:-6],[1,3],[1.55,girl?5:-3],[2.2,0])},
      armL:{rotate:rotate([0,0],[.48,-13],[1.64,-9],[2.2,0])},
      wrist:{rotate:rotate([0,0],[.29,-8],[.48,8],[.68,-10],[.88,8],[1.08,-10],[1.28,8],[1.48,-9],[1.68,8],[1.86,0])},
      armR:{rotate:rotate([0,0],[.1,12],[.25,54],[.28,64],[.29,-16],[.48,10],
        [.68,-6],[.88,11],[1.08,-5],[1.28,11],[1.48,-5],[1.68,9],[1.86,-16],
        [1.87,64],[2.08,14],[2.2,0])},
    },
    slots:{
      armR:switchArt([0,'armR'],[.29,null],[1.87,'armR']),
      palm:switchArt([0,null],[.29,'palm'],[1.87,null]),
      greeting:switchArt([0,null],[.29,'greeting'],[1.87,null]),
      lids:switchArt([0,null],[1.2,'happy'],[1.47,null]),
    },
  };
  anim.Charge={
    bones:{
      head:{rotate:rotate([0,0],[1,8])},
      chest:{rotate:rotate([0,0],[1,6]),translate:move([0,0,0],[1,5,-6])},
      armL:{rotate:rotate([0,0],[1,-24])},armR:{rotate:rotate([0,0],[1,26])},
    },
  };
  anim.Hurt={
    bones:{
      head:{rotate:rotate([0,0],[.22,9],[.66,-4],[1,0])},
      chest:{translate:move([0,0,0],[.2,9,-9],[.65,-3,2],[1,0,0])},
      armR:{rotate:rotate([0,0],[.23,31],[1,0])},
    },slots:{lids:switchArt([0,null],[.08,'closed'],[.63,null])},
  };
  anim.Prone={
    bones:{
      neck:{translate:move([0,370-nx,ny-311]),scale:[{time:0,x:-1,y:1}]},
      low:{rotate:rotate([0,0],[1.1,.5],[2.4,0],[3.6,-.55],[4.8,0])},
      knee:{rotate:rotate(...oscillate(5.3,0,2))},
    },
    slots:{heel:switchArt([0,'heel']),prone:switchArt([0,'prone'])},
  };
  for (const name of ['legL','legR','bootL','bootR','top','bottom','armL','armR','greeting','palm']) anim.Prone.slots[name]=switchArt([0,null]);
  if (girl) {
    anim.Prone.bones.curlL={rotate:rotate([0,66]),scale:[{time:0,x:.62,y:.5}]};
    anim.Prone.bones.curlR={rotate:rotate([0,-90]),scale:[{time:0,x:.62,y:.77}]};
  }
  // Standalone action for Spine editors and preview playback.
  anim.Fire={bones:{
    neck:{translate:move([0,0,0],[.07,-7,6],[.19,-3,2],[.35,0,0])},
    head:{rotate:rotate([0,0],[.07,-9],[.19,-4],[.35,0])},
  },slots:{lids:switchArt([0,null],[.04,'closed'],[.14,null])}};
  return doc;
}
