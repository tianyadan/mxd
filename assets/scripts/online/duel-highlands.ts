import { bar, disc, island, polygon, type DuelMap, type Solid, type XY } from './duel-shapes';

function reflect(path:XY[],center:number) {
  return path.map(([x,y]):XY=>[2*center-x,y]).reverse();
}

// Each walkable profile ends on a central plateau. Seats sit on horizontal
// runs, with room on either side to reposition before the first shot.
function highland(id:string,name:string,distances:number,sky:string,material:DuelMap['material'],
  colors:DuelMap['colors'],bank:XY[],seats:[number,number,number,number],landmarks:(center:number)=>Solid[]):DuelMap {
  const width=128*distances,center=width/2;
  const mainland=island([...bank,...reflect(bank,center)],[[width,552],[0,552]],'mainland');
  const spawn=(x:number)=>({x,y:bank.find(([end])=>end>=Math.min(x,width-x))![1]});
  const [a,b,c,d]=seats;
  return {id,name,width,eightOnly:true,sky:'stage/'+sky,material,colors,
    spawns:[spawn(a),spawn(b),spawn(c),spawn(d),spawn(width-d),spawn(width-c),spawn(width-b),spawn(width-a)],
    solids:[mainland,...landmarks(center)]};
}

function twins(center:number,...left:Solid[]) {
  return [...left,...left.map(s=>polygon(reflect(s.points,center),s.part))];
}

function local(x:number,y:number,part:string,outline:XY[]) {
  return polygon(outline.map(([u,v]):XY=>[x+u,y+v]),part);
}

function symmetric(x:number,y:number,part:string,half:XY[]) {
  return local(x,y,part,[...half,...reflect(half,0)]);
}

function pisa(x:number) {
  // The entire belfry leans, including the ledge at each gallery.
  const tower:XY[]=[[-49,0],[-49,9],[-43,10],[-43,44]];
  for(let i=0;i<7;i++) {
    const y=44+38*i;
    tower.push([-76,y],[-76,y+8],[-70,y+10],[-70,y+(i===6?59:38)]);
  }
  tower.push([-82,331],[-82,348]);
  const silhouette=[...tower,...reflect(tower,0)].map(([u,v]):XY=>[u+(v-348)*.2,v]);
  return [
    ...twins(x,local(x-374,64,'campanile',silhouette)),
    symmetric(x,390,'bell',[[-17,0],[-22,-16],[-95,-20],[-94,-36],[-68,-58],[-56,-119],
      [-45,-142],[-21,-158],[-15,-176],[-10,-181]]),
  ];
}

function canyon(x:number) {
  return [
    ...twins(x,local(x-558,348,'saguaro',[
      [-21,0],[-21,-42],[-56,-46],[-73,-66],[-73,-139],[-66,-148],[-49,-148],[-42,-139],
      [-42,-87],[-36,-80],[-22,-80],[-22,-183],[-12,-195],[11,-195],[22,-183],[22,-107],
      [39,-107],[44,-117],[44,-158],[52,-166],[65,-166],[74,-158],[74,-96],[63,-74],
      [24,-69],[23,0]])),
    // Both abutments and the lintel form one continuous rock arch. The
    // gap below it is open to flight all the way down to the valley floor.
    symmetric(x,438,'sandstone',[[-46,-176],[-106,-139],[-140,-77],[-153,0],[-357,0],[-345,-44],[-327,-64],[-309,-96],[-296,-171],[-264,-188],
      [-253,-251],[-233,-257],[-222,-310],[-186,-318],[-166,-307],[-144,-271],[-94,-279],[-54,-297]]),
  ];
}

function glacier(x:number) {
  return [
    ...twins(x,local(x-495,406,'serac',[[-104,0],[-67,-52],[-42,-130],[1,-193],[28,-132],
      [38,-91],[63,-109],[93,-47],[122,0]])),
    symmetric(x,374,'icePeak',[[-305,0],[-270,-87],[-222,-126],[-210,-157],[-191,-148],[-143,-225],
      [-114,-160],[-83,-188],[-69,-231],[-16,-317]]),
  ];
}

function temple(x:number) {
  const eaves:XY[]=[[-12,0],[-16,31],[-28,52]];
  for(let i=0;i<3;i++) {
    const y=i*87,r=126+i*27;
    eaves.push([-r*.65,y+74],[-r,y+63],[-r+11,y+85],[-r*.63,y+99],[-r*.52,y+99],[-r*.52,y+(i===2?151:139)]);
  }
  eaves.push([-130,325],[-148,341],[-148,357]);
  return [
    ...twins(x,symmetric(x-407,404,'lantern',[[-46,0],[-48,-16],[-24,-32],[-24,-60],
      [-44,-77],[-46,-139],[-57,-149],[-55,-164],[-23,-178],[-8,-198]])),
    symmetric(x,58,'pagoda',eaves),
  ];
}

function observatory(x:number) {
  return [
    ...twins(x,
      symmetric(x-394,413,'tripod',[[-60,0],[-57,-15],[-29,-32],[-12,-113]]),
      bar(x-476,332,x-327,231,56,'scope'),disc(x-394,302,24,'hinge')),
    symmetric(x,385,'plinth',[[-154,0],[-153,-19],[-100,-36],[-87,-64],[-116,-111],[-106,-121]]),
    disc(x,205,153,'orrery',64),
  ];
}

export const highlandMaps:DuelMap[]=[
  highland('32','比萨斜塔',26,'01-meadow','stone',['#fffad5','#c79273','#482956','#70efde'],
    [[0,312],[269,312],[342,364],[679,364],[773,297],[928,297],[1068,412],[1413,412],[1487,390]],
    [178,412,613,843],pisa),
  highland('33','赤岩大峡谷',28,'19-1','sand',['#ffe49a','#d46233','#532040','#62efc7'],
    [[0,256],[248,256],[348,319],[472,319],[558,381],[923,381],[1041,348],[1332,348],[1435,438]],
    [174,409,626,838],canyon),
  highland('34','极光冰峰',27,'05-1','ice',['#dafffc','#3fa8d9','#272b80','#a3fff1'],
    [[0,378],[275,378],[364,321],[506,321],[587,274],[718,274],[798,334],[966,334],[1080,406],[1368,406],[1416,374]],
    [186,433,647,874],glacier),
  highland('35','云海悬寺',25,'14-1','grass',['#eaff86','#338f7c','#1a3054','#ffd768'],
    [[0,327],[484,327],[571,390],[692,390],[783,316],[943,316],[1052,404],[1324,404],[1392,415]],
    [164,405,627,853],temple),
  highland('36','星陨天文台',24,'08-1','brass',['#ffe799','#6450b5','#22113e','#61ffff'],
    [[0,295],[241,295],[323,354],[456,354],[537,308],[675,308],[760,368],[924,368],[1010,413],[1280,413],[1355,385]],
    [168,388,601,821],observatory),
];
