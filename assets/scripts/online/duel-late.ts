import { bar, disc, island, polygon, type DuelMap, type Solid, type XY } from './duel-shapes';

// A matched pair of shores keeps the two sides equally far from cover.
// x coordinates are absolute world units. The two pairs may have different
// elevations within each pair, but the teams always get the same choices.
function shores(width:number, ...solids:Solid[]) {
  return [...solids,...solids.map(s=>{
    const flip=([x,y]:XY):XY=>[width-x,y];
    const n=s.rim ?? 0;
    return {...s,points:[...s.points.slice(0,n).map(flip).reverse(),...s.points.slice(n).map(flip).reverse()]};
  })];
}
function pair(width:number,x:number,y:number,dx=154,dy=0):DuelMap['spawns'] {
  return [{x,y},{x:x+dx,y:y+dy},{x:width-x-dx,y:y+dy},{x:width-x,y}];
}
function block(x:number,y:number,w:number,h:number,part:string) {
  return polygon([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],part);
}
function ledge(x:number,y:number,w:number,h:number) {
  return island([[x,y],[x+w,y]],[
    [x+w-4,y+h*.48],[x+w*.76,y+h*.85],[x+w*.43,y+h],[x+w*.14,y+h*.8],[x+5,y+h*.43],
  ]);
}

function harbor():DuelMap {
  const width=13*128, x=width/2;
  return {
    id:'11',name:'红帆湾',width,sky:'stage/12-2',material:'timber',
    colors:['#ffdc83','#ae5328','#46213a','#65f7eb'],spawns:pair(width,162,390,152),
    solids:[
      ...shores(width,
        island([[0,390],[434,390],[502,406],[570,406]],
          [[552,436],[510,436],[477,465],[364,465],[335,485],[66,485],[44,460],[0,460]]),
        block(399,372,26,64,'bollard'),
        block(484,436,38,66,'pier'),
      ),
      block(x-10,208,20,205,'mast'),
      polygon([[x+9,216],[x+51,207],[x+100,225],[x+85,240],[x+95,258],[x+50,244],[x+9,253]],'flag'),
      polygon([[x-97,248],[x-12,255],[x-4,283],[x-6,329],[x-17,358],[x-142,349],[x-117,322],[x-102,288]],'sail'),
      polygon([[x+15,268],[x+72,283],[x+112,324],[x+127,364],[x+10,353],[x+28,309]],'sail'),
      bar(x-148,351,x-102,413,7,'rope'),bar(x+124,365,x+147,396,7,'rope'),
      polygon([[x-202,357],[x-138,374],[x-76,383],[x+97,383],[x+114,368],[x+196,368],
        [x+180,424],[x+161,446],[x+120,471],[x-92,471],[x-154,438]],'hull'),
    ],
  };
}

function shell():DuelMap {
  const width=16*128, x=width/2;
  return {
    id:'12',name:'珊瑚王冠',width,sky:'stage/13-1',material:'coral',
    colors:['#ffcd99','#de5b83','#541969','#3afcea'],spawns:pair(width,180,370,162,39),
    solids:[
      ...shores(width,
        island([[0,370],[252,370],[283,409],[512,409],[558,393],[618,393]],
          [[600,433],[536,489],[431,478],[349,509],[310,489],[246,485],[204,459],[82,475],[0,461]]),
        ledge(663,365,138,62),ledge(775,456,172,46),
        polygon([[530,420],[547,348],[529,334],[520,306],[533,299],[547,323],[562,330],[585,308],[584,281],
          [599,277],[604,316],[588,345],[603,358],[624,342],[628,318],[642,321],[640,353],[611,375],[583,371],
          [577,412]],'coral'),
      ),
      polygon([[x-87,414],[x-154,357],[x-167,315],[x-147,296],[x-124,292],[x-118,267],[x-94,248],
        [x-60,255],[x-42,234],[x-17,226],[x+17,226],[x+42,234],[x+60,255],[x+94,248],[x+118,267],
        [x+124,292],[x+147,296],[x+167,315],[x+154,357],[x+87,414]],'shell'),
      disc(x,348,62,'pearl',32),
      polygon([[x-165,389],[x-89,395],[x-36,386],[x+36,386],[x+89,395],[x+165,389],[x+140,427],
        [x+72,462],[x,471],[x-72,462],[x-140,427]],'lip'),
    ],
  };
}

function bamboo():DuelMap {
  const width=12*128,x=width/2;
  return {
    id:'13',name:'竹隐灯桥',width,sky:'stage/14-1',material:'grass',
    colors:['#f6fc79','#46964a','#163c44','#ffe15c'],spawns:pair(width,156,415,150),
    solids:[
      ...shores(width,
        island([[0,415],[382,415],[510,369],[563,369]],[[558,407],[467,439],[412,493],[312,510],[164,496],[113,506],[0,490]]),
        block(535,340,32,91,'bamboo'),
        block(x-119,270,29,125,'column'),
        polygon([[x-170,258],[x-157,258],[x-157,276],[x-142,286],[x-142,319],[x-153,330],[x-160,353],
          [x-167,353],[x-173,330],[x-185,319],[x-185,286],[x-170,276]],'lantern'),
      ),
      polygon([[x-230,370],[x-151,361],[x-84,349],[x+84,349],[x+151,361],[x+230,370],
        [x+230,409],[x+82,386],[x-82,386],[x-230,409]],'bridge'),
      block(x-144,278,288,16,'lintel'),
      polygon([[x-212,224],[x-181,236],[x-132,233],[x-54,216],[x-18,200],[x+18,200],[x+54,216],
        [x+132,233],[x+181,236],[x+212,224],[x+197,254],[x+149,271],[x-149,271],[x-197,254]],'roof'),
    ],
  };
}

function palace():DuelMap {
  const width=20*128,x=width/2;
  const solids=shores(width,
    island([[0,383],[450,383],[498,411],[569,411]],
      [[569,437],[485,471],[270,478],[130,469],[0,479]]),
    ledge(640,407,217,69),ledge(928,460,259,50),ledge(806,294,227,42),
    block(736,330,30,89,'pagodaPole'),disc(751,338,26,'pagodaOrb'),
  );
  solids.push(ledge(x-167,435,334,74));
  for(let i=0;i<3;i++) {
    const y=435-73*i,w=123-i*22;
    solids.push(block(x-w+27,y-53,w*2-54,54,'tower'),
      polygon([[x-w-24,y-87],[x-w,y-75],[x-45,y-77],[x-11,y-93],[x+11,y-93],[x+45,y-77],
        [x+w,y-75],[x+w+24,y-87],[x+w+10,y-58],[x+w-9,y-49],[x-w+9,y-49],[x-w-10,y-58]],'eaves'));
  }
  return {id:'14',name:'暮钟云塔',width,sky:'stage/17-1',material:'stone',
    colors:['#fff1a8','#c24c4a','#41184c','#ffbd51'],spawns:pair(width,204,383,144),solids};
}

function frost():DuelMap {
  const width=11*128,x=width/2;
  return {
    id:'15',name:'霜棱裂境',width,sky:'stage/26-1',material:'ice',
    colors:['#e3ffff','#58cbee','#243c9a','#f7baff'],spawns:pair(width,141,409,149),
    solids:[
      ...shores(width,
        island([[0,409],[387,409],[462,386],[504,386]],
          [[496,429],[437,469],[416,449],[346,498],[312,504],[253,469],[214,498],[135,489],[86,503],[0,460]]),
        polygon([[401,434],[421,474],[446,458],[441,495],[415,513]],'iceTip'),
        polygon([[x-17,409],[x-88,399],[x-152,342],[x-170,280],[x-111,296],[x-71,330]],'prismSide'),
      ),
      polygon([[x-58,394],[x-55,282],[x-11,202],[x+18,226],[x+64,287],[x+55,394],[x,442]],'prism'),
      polygon([[x-132,363],[x-72,366],[x-35,352],[x,371],[x+35,352],[x+72,366],[x+132,363],
        [x+105,418],[x+60,447],[x,475],[x-60,447],[x-105,418]],'shards'),
    ],
  };
}

function carnival():DuelMap {
  const width=18*128,x=width/2;
  return {
    id:'16',name:'糖霜花车',width,sky:'stage/25-2',material:'cloud',
    colors:['#fff1be','#fb64ad','#782577','#66ffd6'],spawns:pair(width,215,393,165),
    solids:[
      ...shores(width,
        island([[0,393],[469,393],[541,374],[595,374]],[[598,409],[557,451],[494,445],[438,484],[362,489],[326,468],
          [267,490],[217,484],[179,470],[132,491],[58,481],[0,451]]),
        ledge(606,452,260,58),ledge(822,360,152,41),
        bar(709,319,753,472,14,'candyStick'),disc(709,308,59,'candy'),
        bar(x-74,321,x-52,411,7,'rope'),
      ),
      polygon([[x-63,402],[x+63,402],[x+54,457],[x+43,466],[x-43,466],[x-54,457]],'basket'),
      polygon([[x-41,374],[x-91,337],[x-112,307],[x-118,269],[x-109,229],[x-81,201],[x-43,187],
        [x,181],[x+43,187],[x+81,201],[x+109,229],[x+118,269],[x+112,307],[x+91,337],[x+41,374]],'balloon'),
      block(x-43,362,86,17,'trim'),
    ],
  };
}

function railway():DuelMap {
  const width=15*128,x=width/2;
  return {
    id:'17',name:'落日列车',width,sky:'stage/19-2',material:'brass',
    colors:['#ffd686','#ac5120','#46213b','#46f8e8'],spawns:pair(width,167,392,159),
    solids:[
      ...shores(width,
        island([[0,392],[429,392],[535,425],[649,425]],[[641,452],[554,471],[366,466],[300,494],[155,494],[99,467],[0,471]]),
        bar(554,491,732,437,19,'bracket'),block(545,434,34,78,'pier'),
        block(646,361,153,49,'carriage'),
        disc(679,410,21,'wheel'),disc(766,410,21,'wheel'),
      ),
      block(x-358,429,716,22,'rail'),
      block(x-182,390,362,21,'beam'),
      block(x-89,288,240,102,'boiler'),
      block(x+70,244,49,53,'stack'),
      polygon([[x+77,260],[x+52,224],[x+58,213],[x+133,213],[x+139,224],[x+111,260]],'hood'),
      block(x-160,247,131,145,'cabin'),block(x-174,236,159,29,'cabRoof'),
      disc(x-96,396,40,'wheel'),disc(x-4,396,40,'wheel'),disc(x+88,396,40,'wheel'),
      bar(x-96,401,x+88,401,12,'rod'),
    ],
  };
}

function electric():DuelMap {
  const width=19*128,x=width/2;
  return {
    id:'18',name:'雷鸣引擎',width,sky:'stage/22-1',material:'brass',
    colors:['#85ffff','#4971be','#19153b','#ffd364'],spawns:pair(width,194,399,169),
    solids:[
      ...shores(width,
        island([[0,399],[521,399],[587,365],[664,365]],[[650,432],[540,464],[500,454],[420,477],[224,502],[161,479],[0,487]]),
        block(612,390,47,84,'pier'),ledge(781,426,214,71),ledge(991,341,123,32),
        block(836,270,80,178,'coil'),disc(876,243,46,'charge'),
        ...[287,312,337,362].map(y=>block(810,y,132,16,'coilBand')),
        bar(965,468,x-87,432,19,'bracket'),
      ),
      disc(x,405,91,'turbine',32),
      disc(x,405,40,'charge'),
    ],
  };
}

function library():DuelMap {
  const width=14*128, x=width/2;
  return {
    id:'19',name:'星图藏阁',width,sky:'stage/24-2',material:'crystal',
    colors:['#fdd981','#7046c0','#281352','#77d9ff'],spawns:pair(width,181,416,157,-38),
    solids:[
      ...shores(width,
        island([[0,416],[236,416],[284,378],[498,378],[539,396]],[[510,452],[410,473],[281,481],[196,508],[88,491],[0,498]]),
        block(495,465,192,38,'folio'), block(620,357,136,32,'folio'),
        block(590,243,130,30,'folio'),
      ),
      polygon([[x-161,326],[x-96,316],[x-30,328],[x,346],[x+30,328],[x+96,316],[x+161,326],
        [x+177,399],[x+89,394],[x,427],[x-89,394],[x-177,399]],'openBook'),
      polygon([[x+11,360],[x+35,280],[x+91,221],[x+142,203],[x+130,262],[x+101,297],[x+51,322]],'feather'),
    ],
  };
}

function eclipse():DuelMap {
  const width=17*128,x=width/2,y=348;
  const solids=shores(width,
    island([[0,385],[391,385],[502,429],[616,429]],[[586,473],[479,491],[404,467],[344,472],[326,501],[125,486],[102,471],[0,471]]),
    ledge(673,395,204,68),ledge(764,244,108,37),
    polygon([[x-195,466],[x-205,385],[x-173,308],[x-141,385],[x-151,466]],'obelisk'),
  );
  // The centre is genuinely hollow, including a playable lower sill.
  const point=(i:number,r:number):XY=>[Math.round(x+r*Math.cos(i*Math.PI/8)),Math.round(y+r*Math.sin(i*Math.PI/8))];
  for(let i=0;i<16;i++) solids.push(polygon([point(i,146),point(i+1,146),point(i+1,105),point(i,105)],'ring'));
  solids.push(ledge(x-180,455,360,58));
  return {id:'20',name:'日蚀星轨',width,sky:'stage/27-1',material:'volcanic',
    colors:['#ffdc6c','#d64826','#481333','#f9922b'],spawns:pair(width,145,385,154),solids};
}

function christmas():DuelMap {
  const width=15*128, x=width/2;
  // The star, tiers of branches and gift boxes have independent silhouettes.
  // Gaps between the islands stay open even where the sky shows a village.
  const star=Array.from({length:10},(_,i):XY=>{
    const r=i%2?14:31, angle=i*Math.PI/5;
    return [x+Math.round(r*Math.sin(angle)),176-Math.round(r*Math.cos(angle))];
  });
  return {
    id:'21',name:'星铃圣诞夜',width,sky:'stage/05-2',material:'ice',
    colors:['#ecffff','#86b8fb','#182051','#ffe38d'],spawns:pair(width,166,385,166),
    solids:[
      ...shores(width,
        island([[0,385],[401,385],[492,415],[551,415]],
          [[537,471],[482,494],[397,499],[357,483],[241,482],[218,496],[52,487],[0,461]],'gingerbread'),
        // A crook that bends over a real, open hollow.
        polygon([[463,409],[463,344],[467,331],[478,322],[491,319],[505,323],[514,334],[517,349],
          [501,352],[497,340],[490,337],[484,339],[481,345],[481,411]],'cane'),
        island([[601,369],[712,369]],[[712,447],[706,453],[607,453],[601,447]],'parcel'),
      ),
      island([[x-188,426],[x+188,426]],[[x+170,471],[x+96,502],[x+50,496],[x,512],
        [x-50,496],[x-96,502],[x-170,471]],'sled'),
      block(x-23,342,46,86,'pineTrunk'),
      ...[0,1,2].map(i=>{
        const y=303-57*i, w=128-34*i, h=96-10*i;
        return polygon([[x,y],[x+w*.48,y+h*.47],[x+w,y+h*.88],[x+w*.83,y+h*.94],
          [x+w*.72,y+h*.89],[x+w*.56,y+h],[x+w*.29,y+h*.95],[x,y+h*1.04],
          [x-w*.29,y+h*.95],[x-w*.56,y+h],[x-w*.72,y+h*.89],[x-w*.83,y+h*.94],
          [x-w,y+h*.88],[x-w*.48,y+h*.47]],'evergreen');
      }),
      polygon(star,'treeStar'),
      block(x-163,375,67,52,'berry'),block(x+96,375,67,52,'berry'),
      block(x-111,392,48,35,'mint'),block(x+63,392,48,35,'mint'),
    ],
  };
}

export const lateMaps:DuelMap[]=[
  harbor(),shell(),bamboo(),palace(),frost(),carnival(),railway(),electric(),library(),eclipse(),christmas(),
];
