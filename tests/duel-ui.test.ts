import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { createArena } from '../assets/scripts/online/arena';
import { distanceUnit, screenWidth } from '../assets/scripts/online/arena-aim';
import { duelMap } from '../assets/scripts/online/duel';
import { newProfile, fighter } from '../assets/scripts/online/progression';
import type { Snapshot } from '../assets/scripts/online/protocol';
import type { ChatMessage } from '../assets/scripts/online/social';
import { invitationCode, invitationText } from '../web/duel-invite';
import { versus } from '../web/star';
import { drawDuelMini } from '../web/battle-map';
import { BattleView } from '../web/battle';

const party=['北风','松子','铃铛','红豆'].map(name=>fighter(newProfile(name),name));
function match() { return createArena(duelMap,1,party,4,'easy',true,13); }

test('竞技邀请只在收件人的对应私聊中转为一键入队，房间号保留前导零',()=>{
  const m:ChatMessage={id:1,from:'A',name:'北风',to:'B',channel:'private',created:1,text:invitationText('00432')};
  assert.equal(invitationCode(m,'B'),'00432');
  assert.equal(invitationCode(m,'A'),'');
  assert.equal(invitationCode(m,'C'),'');
  assert.equal(invitationCode({...m,channel:'world'},'B'),'');
  assert.equal(invitationCode({...m,text:m.text+'1'},'B'),'');
  assert.equal(invitationCode({...m,text:invitationText('abcde')},'B'),'');
});

test('四席竞技预览支持直接匹配和邀请，结算时两名队员看到同一结果',()=>{
  const profile=newProfile('北风');
  const lobby=versus({self:profile.name,profile} as Snapshot);
  assert.equal(lobby.match(/class="vs-seat\b/g)?.length,4);
  for(const action of ['duel-create','match','duel-invite','duel-bot:on']) assert.ok(lobby.includes('data-go="'+action+'"'));
  const arena=match();
  arena.duel!.winner='北风';
  const room={phase:'result',arena,seats:[]} as const;
  for(const [i,p] of party.entries()){
    const html=versus({self:p.id,profile,room} as unknown as Snapshot);
    assert.ok(html.includes(i%2===0?'<h1>胜利</h1>':'<h1>惜败</h1>'));
    assert.doesNotMatch(html,/duel-invite|duel-bot|duel-kick/);
  }
});

test('竞技小地图只报告最近可见对手，队友或已出局角色不占测距位置',()=>{
  const a=match(),c=createCanvas(220,65).getContext('2d') as unknown as CanvasRenderingContext2D;
  const read=()=>drawDuelMini(c,a,a.terrain!,a.players[0]!.id);
  a.players.forEach((p,i)=>p.x=[2,11,3,9][i]!*distanceUnit);
  assert.equal(read(),'右 7.0 距');
  a.players[3]!.hidden=true;
  assert.equal(read(),'右 9.0 距');
  a.players[1]!.hp=0;
  assert.equal(read(),'已隐身');
  a.players[3]!.hp=0;
  assert.equal(read(),'—');
});

test('竞技场滑动即使先偏纵向也能平移到两端，旁观回合松手不吸回，归位恢复跟随',()=>{
  const arena=match();
  const width=640;
  const view=Object.assign(Object.create(BattleView.prototype),{arena,self:arena.players[1],active:arena.players[0],
    board:{getBoundingClientRect:()=>({width})}});
  const edge=arena.width-screenWidth;
  assert.ok(edge>0);
  for(const pointerType of ['mouse','touch']){
    const gesture={role:'field',x:width-10,y:160,camera:0,canAim:false};
    const drag=(clientX:number,clientY:number,release=false)=>view.field(gesture,{clientX,clientY,pointerType},release);
    drag(width-11,184);
    drag(10,188);
    assert.equal(view.manual,edge);
    drag(width-10,190,true);
    assert.equal(view.manual,0);
    view.pan(null);
    assert.equal(view.manual,undefined);
    assert.equal(view.watch,view.self.id);
  }
});
