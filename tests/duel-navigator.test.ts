import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { act, createArena, type Arena, type Fighter } from '../assets/scripts/online/arena';
import { distanceUnit } from '../assets/scripts/online/arena-aim';
import { duelMap, duelAim } from '../assets/scripts/online/duel';
import { duelMaps } from '../assets/scripts/online/duel-maps';
import { BattleView } from '../web/battle';
import { drawDuelMini, miniX } from '../web/battle-map';

function duel(index:number) {
  const a:Fighter={id:'a',name:'甲',hp:150,damage:120,form:0,weapon:'16',outfit:'01',pet:''};
  const count=duelMaps[index]?.eightOnly ? 8 : 2;
  return createArena(duelMap,1,Array.from({length:count},(_,i)=>({...a,id:String.fromCharCode(97+i)})),count,'easy',true,index);
}

function navigator(a:Arena,self='a') {
  const canvas=createCanvas(412,120);
  const c=canvas.getContext('2d');
  c.scale(2,2);
  drawDuelMini(c as unknown as CanvasRenderingContext2D,a,a.terrain!,self);
  return c.getImageData(0,0,412,120).data;
}

test('竞技小地图按视角更新双方标记颜色，并同步脚下的弹坑',()=>{
  for(const [index,map] of duelMaps.entries()) {
    const a=duel(index), [me]=a.players;
    const before=navigator(a);
    const x=me!.x,y=me!.y!+23;
    const marker=4*(Math.round(me!.y!*110/540-12)*412+Math.round(miniX(map.width,x)*2));
    assert.deepEqual(Array.from(before.slice(marker,marker+3)),[14,214,255],map.name);
    assert.deepEqual(Array.from(navigator(a,'b').slice(marker,marker+3)),[255,68,73],map.name);
    const i=4*(Math.round(y*110/540)*412+Math.round(miniX(map.width,x)*2));
    a.terrain!.holes.push({x,y,r:43});
    assert.notDeepEqual(navigator(a).slice(i,i+3),before.slice(i,i+3),map.name);
  }
});

test('隐身期间小地图不泄露对方位置，重新现身后恢复高度变化',()=>{
  const a=duel(0),enemy=a.players[1]!;
  enemy.hidden=true;
  const hidden=navigator(a);
  enemy.x-=distanceUnit;
  enemy.y=317;
  assert.deepEqual(navigator(a),hidden);
  enemy.hidden=false;
  const visible=navigator(a);
  assert.notDeepEqual(visible,hidden);
  enemy.y+=50;
  const fallen=navigator(a);
  assert.notDeepEqual(fallen,visible);
});

test('跨屏连击按每波命中更新地面与角色，后两次落点留在镜头内，坠落时不提前切回',()=>{
  const a=duel(13); // 暮钟云塔，20 距
  const opponent=a.players[1]!;
  let fatal=false;
  for(let n=0;n<4 && a.status==='playing';n++) {
    while(a.active===opponent.id) act(a,opponent.id,{type:'skip'});
    a.wind=0;
    const previous=structuredClone(a);
    act(a,a.active,{type:'shoot',...duelAim(a)!,combo:{extra:2,boost:0,fork:false}});
    const events=a.events.filter(e=>e.seq>previous.seq);
    const start=1000,end=start+events.reduce((ms,e)=>ms+e.duration,0);
    const view=Object.assign(Object.create(BattleView.prototype),{
      latest:a, selfId:previous.active, camera:0, cameraAt:0, refresh(){}, effect(){},
      map:{flights(){},paint(){},invalidateMarkers(){}}, root:{classList:{toggle(){}}}, image(){}, el:()=>({}),
    });
    view.startPlayback(previous,events,start,end);
    const initial=previous.terrain!.holes.length;
    const cuts:number[]=view.playback.cuts.slice();
    assert.equal(cuts.length,a.lastShot!.bullets.length);
    for(let t=start;t<end;t+=16) {
      view.tickPlayback(t);
      view.updateCamera(view.arena,t);
      const hits=cuts.filter(ms=>t>=ms).length;
      assert.equal(view.arena.terrain.holes.length,initial+hits);
      if(hits) {
        const x=opponent.x-view.camera;
        assert.ok(x>=80 && x<1200);
      }
    }
    const current=view.arena.players[1];
    assert.equal(current.y,opponent.y);
    assert.equal(previous.terrain!.holes.length,initial);
    if(!opponent.hp) fatal=current.y>540;
  }
  assert.ok(fatal);
});
