import { bar, disc, island, polygon, type DuelMap, type Solid, type XY } from './duel-shapes';

// Keep the entire bank inside the playable window. A deep pit still needs
// to show the player's body above the control strip. Players who fall past
// the bottom edge have no support, so normal elimination rules apply.
const bankBottom=552;
const rise=24;
function field(id:string,name:string,distances:number,sky:string,material:DuelMap['material'],
  colors:DuelMap['colors'], bank:XY[], seats:[number,number], landmarks:(center:number)=>Solid[]):DuelMap {
  const width=distances*128;
  const left=bank.map(([x,y]):XY=>[x,y-rise]);
  const rim=[...left,...left.map(([x,y]):XY=>[width-x,y]).reverse()];
  const floor=island(rim,[[width,bankBottom],[0,bankBottom]],'mainland');
  const cover=landmarks(width/2);
  for(const solid of cover) for(const p of solid.points)p[1]-=rise;
  const spawn=(x:number)=>({x,y:rim.find(([end])=>end>=x)![1]});
  const [a,b]=seats;
  return {id,name,width,fourOnly:true,sky:'stage/'+sky,material,colors,
    spawns:[spawn(a),spawn(b),spawn(width-b),spawn(width-a)],
    solids:[floor,...cover]};
}

// Local drawings are also the projectile silhouettes. Reflect the finished
// geometry (including every spoke and curved branch) about the arena centre.
function twins(center:number,...parts:Solid[]) {
  return [...parts,...parts.map(({points,part})=>polygon(points.map(([x,y]):XY=>[2*center-x,y]),part))];
}
function outline(x:number,y:number,part:string,points:XY[]) {
  return polygon(points.map(([u,v])=>[x+u,y+v]),part);
}
function symmetric(x:number,y:number,part:string,left:XY[]) {
  return outline(x,y,part,[...left,...left.slice().reverse().map(([dx,dy]):XY=>[-dx,dy])]);
}

function apiary(x:number) {
  return [
    ...twins(x,
      symmetric(765,426,'honeyPot',[[-28,0],[-39,-12],[-45,-37],[-43,-55],[-31,-69],[-33,-80],[-35,-84],[-34,-93],[-25,-97]])),
    symmetric(x,374,'wicker',[[-74,0],[-98,-14],[-108,-36],[-106,-53],[-97,-60],[-101,-80],[-97,-98],
      [-87,-103],[-87,-123],[-79,-135],[-67,-139],[-65,-153],[-55,-166],[-41,-168],[-35,-181],[-23,-188],[-9,-191]]),
    ...twins(x,...[0,1,2].map(i=>disc(x-75-i*39,350+Math.abs(i-1)*3,25,'daisy',16))),
  ];
}

function cape(x:number) {
  return [
    ...twins(x,
      symmetric(860,352,'lighthouse',[[-68,0],[-68,-19],[-55,-28],[-37,-148],[-56,-151],[-58,-165],[-38,-172],
        [-36,-214],[-48,-218],[-48,-226],[-27,-236],[-9,-245],[-4,-257]])),
    symmetric(x,448,'flukes',[[-40,0],[-45,-40],[-64,-71],[-110,-79],[-147,-99],[-167,-131],[-174,-156],
      [-149,-144],[-113,-137],[-68,-134],[-37,-121],[-9,-97]]),
  ];
}

function harvest(x:number) {
  return [
    ...twins(x,
      symmetric(764,374,'sheaf',[[-42,0],[-57,-11],[-54,-37],[-24,-69],[-28,-80],[-63,-111],[-54,-134],
        [-34,-129],[-25,-146],[-11,-139],[-6,-156]]),
      bar(x-34,345,x-166,450,32,'millBeam')),
    disc(x,318,139,'waterwheel',40),
    disc(x,318,32,'axle',24),
  ];
}

function festival(x:number) {
  return [
    ...twins(x,
      bar(766,442,900,364,21,'rack'),bar(900,442,766,364,21,'rack'),
      disc(833,313,91,'taiko',40),
      bar(x-27,359,x-114,217,15,'stick'),disc(x-116,213,19,'mallet')),
    disc(x,288,104,'taiko',40),
  ];
}

function jade(x:number) {
  return [
    ...twins(x,
      symmetric(808,391,'jadePost',[[-53,0],[-50,-19],[-36,-25],[-30,-99],[-48,-110],[-42,-123],[-21,-128],[-13,-148]]),
      outline(x,379,'dragon',[
        [-15,0],[-158,0],[-176,-24],[-171,-55],[-138,-95],[-135,-114],[-178,-110],[-201,-123],
        [-174,-133],[-205,-156],[-172,-157],[-215,-202],[-174,-192],[-198,-247],[-172,-239],
        [-139,-210],[-133,-228],[-114,-191],[-88,-188],[-91,-173],[-45,-153],[-45,-132],
        [-60,-121],[-104,-125],[-89,-115],[-58,-111],[-67,-99],[-97,-95],[-92,-77],[-109,-52],[-94,-32],[-30,-30]])),
    disc(x,300,49,'dragonPearl',32),
    symmetric(x,377,'jadePost',[[-64,0],[-50,-21],[-29,-36],[-18,-49]]),
  ];
}

function port(x:number) {
  return [
    ...twins(x,symmetric(738,419,'mooring',[[-35,0],[-42,-14],[-23,-37],[-24,-77],[-40,-87],[-39,-103],[-24,-107]]),
      bar(x-75,429,x-115,349,23,'gangway'),
      outline(x,353,'wing',[[-72,-8],[-90,-75],[-190,-122],[-242,-172],[-232,-119],[-216,-101],
        [-232,-104],[-215,-65],[-195,-59],[-206,-56],[-174,-26],[-180,-18],[-134,-4]])),
    symmetric(x,386,'airship',[[-82,0],[-116,-17],[-144,-44],[-165,-86],[-120,-103],[-110,-147],
      [-79,-184],[-42,-201],[-10,-207]]),
    disc(x,316,51,'propeller',32),
  ];
}

function foundry(x:number) {
  return [
    ...twins(x,
      symmetric(780,406,'crucible',[[-54,0],[-72,-22],[-84,-90],[-95,-98],[-90,-116],[-69,-120]]),
      bar(x-152,349,x-29,200,21,'handle'),bar(x-83,153,x+23,240,62,'hammer')),
    symmetric(x,368,'anvil',[[-125,0],[-123,-20],[-95,-32],[-68,-49],[-67,-64],[-81,-78],[-152,-89],
      [-184,-99],[-211,-123],[-209,-131],[-124,-131],[-114,-145]]),
  ];
}

function lyre(x:number) {
  const strings=Array.from({length:9},(_,i)=>bar(x+(i-4)*21,236,x+(i-4)*11,397,5,'string'));
  return [
    ...twins(x,symmetric(841,407,'marble',[[-54,0],[-50,-17],[-36,-24],[-31,-157],[-53,-167],
      [-56,-183],[-34,-188],[-13,-213]]),
      outline(x,423,'harp',[[-2,0],[-52,-8],[-105,-43],[-128,-80],[-141,-132],[-141,-188],
        [-161,-217],[-178,-250],[-138,-240],[-121,-233],[-103,-204],[-99,-163],[-102,-137],
        [-86,-105],[-62,-89],[-16,-81]])),
    bar(x-118,231,x+118,231,21,'lyreBeam'),...strings,
    symmetric(x,428,'resonator',[[-76,0],[-77,-21],[-60,-35],[-59,-76],[-37,-93],[-22,-97],[-14,-115]]),
  ];
}

function garden(x:number) {
  return [
    ...twins(x,
      ...([[-238,152],[-148,209],[-62,171]] as XY[]).map(([offset,h])=>{
        const u=x+offset, v=444-h;
        return outline(u,v,'anemone',[[-17,h],[-10,109],[-37,64],[-45,23],[-39,1],[-23,-9],[-6,-6],[2,10],
          [2,32],[16,60],[40,92],[47,130],[43,h]]);
      }),
      symmetric(772,378,'sponge',[[-54,0],[-73,-44],[-69,-78],[-46,-89],[-35,-86],[-24,-124],[-8,-133]])),
    symmetric(x,448,'jelly',[[-19,0],[-38,-27],[-54,-35],[-83,-32],[-115,-41],[-131,-68],
      [-128,-103],[-105,-123],[-76,-127],[-57,-121],[-28,-146],[-18,-182],[-25,-211],[-15,-225]]),
  ];
}

function sakura(x:number) {
  return [
    ...twins(x,
      symmetric(796,424,'shrineLamp',[[-46,0],[-40,-17],[-21,-30],[-17,-63],[-41,-78],[-37,-131],
        [-64,-139],[-71,-148],[-37,-157],[-14,-179],[-8,-195]])),
    symmetric(x,361,'trunk',[[-149,0],[-137,-16],[-75,-31],[-55,-65],[-54,-95],[-101,-123],
      [-154,-127],[-167,-164],[-109,-157],[-60,-139],[-22,-178]]),
    ...twins(x,disc(x-175,218,59,'blossom'),disc(x-99,191,81,'blossom'),disc(x-68,211,62,'blossom')),
    disc(x,160,84,'blossom',28),
  ];
}

export const frontierMaps:DuelMap[]=[
  field('22','流蜜花房',18,'01-2','grass',['#fff69f','#b75e22','#502440','#ffb022'],
    [[0,365],[295,365],[365,402],[558,402],[630,426],[866,426],[962,374],[1094,374]],[181,448],apiary),
  field('23','鲸歌灯岬',20,'12-1','stone',['#cbf7ff','#3481ac','#202455','#ffb153'],
    [[0,412],[554,412],[705,352],[986,352],[1114,448],[1200,448]],[215,458],cape),
  field('24','金穗水车',19,'15-2','grass',['#fff179','#b75426','#4b2231','#eb9f45'],
    [[0,411],[280,411],[382,365],[520,365],[634,374],[863,374],[990,450],[1160,450]],[188,443],harvest),
  field('25','枫火鼓台',18,'16-1','timber',['#ffe085','#af372d','#421435','#ffd443'],
    [[0,368],[584,368],[674,442],[951,442],[1021,386],[1100,386]],[203,503],festival),
  field('26','苍龙玉阙',20,'14-2','crystal',['#e1fff4','#3abfa7','#17355a','#b5ff82'],
    [[0,422],[301,422],[392,388],[523,388],[608,416],[699,416],[755,391],[869,391],[963,379]],[213,455],jade),
  field('27','飞羽空港',19,'06-1','brass',['#ffe692','#b5673b','#452138','#61f8ff'],
    [[0,356],[295,356],[391,392],[539,392],[642,419],[833,419],[922,370],[1008,370],[1091,429]],[172,471],port),
  field('28','烈焰熔炉',18,'20-1','volcanic',['#ffe679','#b03929','#361330','#ff6d23'],
    [[0,416],[543,416],[606,382],[659,382],[705,406],[890,406],[979,368]],[221,438],foundry),
  field('29','月桂天琴',20,'07-2','stone',['#ffecbc','#a596e6','#331d70','#81edff'],
    [[0,371],[289,371],[378,409],[558,409],[668,364],[731,364],[790,407],[932,407],[1050,425]],[194,455],lyre),
  field('30','琉璃海葵',19,'10-2','coral',['#ffe8fd','#cb5299','#461668','#52faf3'],
    [[0,415],[299,415],[375,383],[508,383],[608,425],[689,378],[855,378],[968,444]],[174,441],garden),
  field('31','绯樱神木',20,'03-1','timber',['#ffdf9d','#b64365','#451739','#ff9e9f'],
    [[0,398],[571,398],[674,424],[885,424],[968,393],[1060,393],[1122,361]],[186,492],sakura),
];
