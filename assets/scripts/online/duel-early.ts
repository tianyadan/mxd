import { bar, disc, island, polygon, type DuelMap, type Solid, type XY } from './duel-shapes';

function seats(width:number, left:number, right=left, inset=164):DuelMap['spawns'] {
  return [
    {x:inset,y:left}, {x:inset+154,y:left},
    {x:width-inset-154,y:right}, {x:width-inset,y:right},
  ];
}

// All scenery that can block a shot is built out of the same polygons that
// are painted. Even individual vanes, axles and spokes can be drilled through.
function anchorDrive():Solid[] {
  const parts:Solid[]=[];
  for(const dir of [-1,1]) {
    const x=832+dir*360, join=832+dir*88;
    parts.push(bar(x,413,join,302,36,'chain'));
    const ledge:XY[]=[[0,392],[90,400],[374,400],[492,392],[519,412]];
    const base:XY[]=[[500,466],[470,485],[422,485],[405,499],[95,499],[73,489],[0,489]];
    const side=([px,py]:XY):XY=>[dir===-1?px:1664-px,py];
    const rev=(p:XY[])=>dir===-1?p.map(side):p.map(side).reverse();
    parts.push(island(rev(ledge),rev(base),'fort'),disc(x,414,49,'bronzeGear'));
  }
  parts.push(
    bar(734,307,930,307,30,'shaft'),
    island([[780,312],[884,312]],[[909,355],[879,369],[864,410],[800,410],[785,369],[755,355]],'fort'),
    disc(832,303,72,'blueGear'),
    disc(746,308,27,'bronzeGear'),disc(918,308,27,'bronzeGear'),
  );
  return parts;
}

function mill(x:number,y:number):Solid[] {
  const parts=[
    polygon([[x-57,y-29],[x+57,y-29],[x+83,y+177],[x+66,y+193],[x-66,y+193],[x-83,y+177]],'millTower'),
    polygon([[x-88,y+1],[x-61,y-56],[x-16,y-94],[x,y-103],[x+16,y-94],[x+61,y-56],[x+88,y+1]],'millCap'),
  ];
  for(let i=0;i<4;i++){
    const a=(i*.5-.19)*Math.PI, c=Math.cos(a), s=Math.sin(a);
    const p=(dx:number,dy:number):XY=>[x+dx*c-dy*s,y+dx*s+dy*c];
    // First two vertices give the painted sail its exact local axis.
    parts.push(polygon([p(0,-6),p(154,-6),p(154,33),p(143,32),p(50,19),p(50,6),p(0,6)],'sail'));
  }
  parts.push(disc(x,y,30,'bronzeGear'));
  return parts;
}

function house(x:number,w:number,y:number) {
  return island([[x,y+18],[x+52,y],[x+w-49,y],[x+w,y+18]],[[x+w-12,y+43],[x+w-39,y+43],[x+w-39,y+94],
    [x+39,y+94],[x+39,y+43],[x+12,y+43]],'tileRoof');
}

function cap(x:number,y:number,w:number,h:number,part:string) {
  return island([[x-w,y+h],[x-w*.8,y+h*.38],[x-w*.35,y],[x+w*.35,y],[x+w*.8,y+h*.38],[x+w,y+h]],
    [[x+w*.84,y+h+17],[x+w*.5,y+h+25],[x-w*.5,y+h+25],[x-w*.84,y+h+17]],part);
}

function prism(x:number,y:number,w:number,h:number,lean=0) {
  return polygon([[x+lean,y-h],[x+w*.73+lean,y-h*.69],[x+w,y-16],[x+w*.54,y],[x-w*.64,y],[x-w,y-15],[x-w*.69+lean,y-h*.7]],'prism');
}

function beacon(x:number,y:number) {
  return [
    polygon([[x-31,y],[x+31,y],[x+48,y+156],[x-48,y+156]],'column'),
    bar(x-51,y+5,x+51,y+5,20,'lintel'),bar(x-51,y+149,x+51,y+149,20,'lintel'),
    disc(x,y-33,30,'mirror'),
  ];
}

function planet(x:number,y:number,r:number) {
  return [
    bar(x-r*1.55,y+25,x+r*1.55,y-25,17,'orbit'),
    disc(x,y,r,'planet',32),
  ];
}

function stalk(x:number,top:number,bottom:number,w:number) {
  return polygon([[x-w,top],[x+w,top],[x+.48*w,top+37],[x+.58*w,bottom-33],[x+w,bottom-21],[x+w*.53,bottom],
    [x-w*.65,bottom],[x-w,bottom-18],[x-w*.48,bottom-37],[x-w*.61,top+47]],'stalk');
}

function reef(x:number,y:number,w:number) {
  return island([[x-w,y+16],[x-w*.58,y],[x+w*.58,y],[x+w,y+16]],
    [[x+w*.76,y+46],[x+w*.42,y+38],[x+w*.13,y+77],[x-w*.27,y+68],[x-w*.33,y+50],[x-w*.77,y+52]]);
}

export const earlyMaps:DuelMap[]=[
  {
    id:'01',name:'云锚锁城',width:1664,sky:'stage/06-1',material:'brass',
    colors:['#ffe791','#cc7934','#39223b','#64f5ff'],spawns:seats(1664,400),
    solids:anchorDrive(),
  },
  {
    id:'02',name:'麦浪风车村',width:1536,sky:'stage/04-1',material:'timber',
    colors:['#ffdd70','#c6602b','#502037','#3dc4cd'],spawns:seats(1536,408,390),
    solids:[house(0,492,408),house(1040,496,390),...mill(768,315)],
  },
  {
    id:'03',name:'菌伞末班车',width:1280,sky:'stage/02-1',material:'timber',
    colors:['#ffe4a2','#cf723b','#552036','#f8ac30'],spawns:seats(1280,385,385,146),
    solids:[
      island([[0,382],[60,385],[365,385],[438,402]],[[402,452],[355,476],[62,476],[18,464]],'carriage'),
      island([[839,402],[915,385],[1222,385],[1280,382]],[[1260,464],[1218,476],[924,476],[873,452]],'carriage'),
      stalk(640,359,491,74),cap(640,299,143,58,'dotCap'),
      cap(465,449,72,28,'dotCap'),cap(815,449,72,28,'dotCap'),
    ],
  },
  {
    id:'04',name:'极光断冰峡',width:1792,sky:'stage/05-1',material:'ice',
    colors:['#dcffff','#309bdd','#142478','#83f8ff'],spawns:seats(1792,384,402),
    solids:[
      island([[0,359],[73,384],[387,384],[542,353],[652,351]],
        [[636,412],[559,403],[517,489],[454,461],[413,491],[295,476],[201,490],[74,472],[0,485]]),
      island([[1167,437],[1283,437],[1381,402],[1742,402],[1792,390]],
        [[1792,493],[1708,505],[1626,483],[1551,506],[1452,494],[1383,511],[1303,487],[1236,495]]),
      island([[703,430],[854,392],[1005,412],[1087,398]],[[1056,462],[997,451],[946,501],[842,478],[806,509],[729,487]]),
      prism(796,444,49,111,-47),prism(940,438,65,142,46),prism(861,455,58,225,19),
      prism(1051,445,34,97,20),prism(602,379,35,89,-24),
      polygon([[776,464],[783,411],[803,388],[842,364],[898,364],[929,383],[954,414],[965,464]],'igloo'),
    ],
  },
  {
    id:'05',name:'双镜遗桥',width:2048,sky:'stage/07-1',material:'stone',
    colors:['#e9f59e','#86ae76','#345760','#52fbd1'],spawns:seats(2048,373,373),
    solids:[
      island([[0,373],[394,373],[521,391],[643,391]],[[636,453],[557,435],[530,465],[464,445],[379,481],[66,472],[0,496]]),
      island([[1405,391],[1535,391],[1654,373],[2048,373]],[[2048,496],[1982,472],[1669,481],[1584,445],[1518,465],[1491,435],[1412,453]]),
      island([[652,428],[789,394],[898,394],[1024,417],[1150,394],[1259,394],[1396,428]],
        [[1368,479],[1287,461],[1185,505],[1107,477],[1024,454],[941,477],[863,505],[769,466],[694,475]]),
      ...beacon(826,280),...beacon(1222,280),
      bar(794,276,957,276,23,'lintel'),bar(1091,276,1254,276,23,'lintel'),
    ],
  },
  {
    id:'06',name:'行星仪回廊',width:2176,sky:'stage/08-1',material:'cloud',
    colors:['#fff3c7','#7594ed','#252365','#ffc84c'],spawns:seats(2176,418,399),
    solids:[
      island([[0,418],[411,418],[552,451]],[[509,481],[398,491],[317,513],[236,503],[169,511],[46,492],[0,500]]),
      island([[1624,365],[1740,399],[2176,399]],[[2176,489],[1942,503],[1776,495],[1664,434]]),
      ...planet(704,352,76),...planet(1472,413,64),
      disc(1088,302,106,'sun',44),bar(948,325,1228,279,15,'orbit'),
      disc(898,295,23,'moon'),disc(1278,338,23,'moon'),
      island([[899,459],[1277,459]],[[1237,487],[1088,514],[938,486]]),
    ],
  },
  {
    id:'07',name:'夜光菌海',width:1920,sky:'stage/09-1',material:'crystal',
    colors:['#9efffb','#236b96','#311856','#8debdb'],spawns:seats(1920,394,394),
    solids:[
      island([[0,411],[91,394],[396,394],[478,365]],[[453,440],[381,478],[323,503],[221,488],[84,498],[0,467]]),
      island([[1442,365],[1524,394],[1829,394],[1920,411]],[[1920,467],[1836,498],[1699,488],[1597,503],[1539,478],[1467,440]]),
      stalk(623,400,506,67),cap(623,343,132,55,'jadeCap'),
      stalk(1297,400,506,67),cap(1297,343,132,55,'jadeCap'),
      cap(960,233,155,80,'violetCap'),cap(960,428,102,42,'violetCap'),
    ],
  },
  {
    id:'08',name:'心叶树屋',width:1408,sky:'stage/03-2',material:'grass',
    colors:['#dbff62','#8c5b24','#382340','#ffcc3e'],spawns:seats(1408,409,401,148),
    solids:[
      island([[0,382],[75,409],[358,409],[438,431],[531,427]],[[494,495],[371,465],[254,503],[157,487],[50,493],[0,465]]),
      island([[877,419],[962,428],[1050,401],[1333,401],[1408,376]],[[1408,465],[1358,488],[1251,471],[1154,504],[1037,465],[914,495]]),
      bar(498,427,698,377,30,'walkway'),bar(710,377,910,418,30,'walkway'),
      polygon([[616,302],[792,302],[781,404],[838,492],[765,467],[704,511],[643,467],[570,492],[627,404]],'treehouse'),
      cap(704,228,142,73,'leaves'),disc(704,299,38,'heart'),
    ],
  },
  {
    id:'09',name:'珊瑚珠湾',width:2432,sky:'stage/10-1',material:'coral',
    colors:['#ffe59b','#e97f62','#752151','#ffdb97'],spawns:seats(2432,408,408),
    solids:[
      island([[0,409],[68,408],[435,408],[563,434]],[[504,490],[372,501],[218,480],[146,506],[0,486]]),
      island([[1869,434],[1997,408],[2364,408],[2432,409]],[[2432,486],[2286,506],[2214,480],[2060,501],[1928,490]]),
      reef(672,337,142),reef(1760,337,142),reef(887,424,110),reef(1545,424,110),
      reef(1216,404,211),
      ...[-2,-1,0,1,2].flatMap(j=>{
        const x=1216+j*52, lean=22*j;
        return [bar(x,306,x+lean,396,18,'tendril'),disc(x+lean,396,18,'pearl')];
      }),
      polygon([[1026,321],[1043,267],[1084,230],[1166,200],[1266,200],[1348,230],[1389,267],[1406,321],
        [1372,338],[1320,324],[1274,338],[1216,325],[1158,338],[1112,324],[1060,338]],'jelly'),
    ],
  },
  {
    id:'10',name:'逆流沙钟塔',width:2304,sky:'stage/04-2',material:'sand',
    colors:['#ffec96','#e8953a','#803138','#35eef5'],spawns:seats(2304,395,411),
    solids:[
      island([[0,395],[421,395],[529,410],[671,378]],[[627,470],[507,460],[407,489],[308,481],[169,498],[0,479]]),
      island([[1633,378],[1754,425],[1883,411],[2304,411]],[[2304,496],[2121,509],[2010,498],[1889,507],[1818,483],[1714,468],[1650,447]]),
      disc(696,361,75,'bronzeGear'),disc(889,422,52,'blueGear'),
      disc(1608,361,75,'blueGear'),disc(1415,422,52,'bronzeGear'),
      bar(1036,244,1036,459,26,'column'),bar(1268,244,1268,459,26,'column'),
      polygon([[1057,236],[1247,236],[1239,282],[1170,347],[1239,405],[1247,464],[1057,464],[1065,405],[1134,347],[1065,282]],'hourglass'),
      bar(1001,239,1303,239,38,'lintel'),bar(1001,464,1303,464,38,'lintel'),
      disc(1152,235,30,'mirror'),disc(1152,470,30,'mirror'),
    ],
  },
];
