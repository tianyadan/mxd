import { test } from 'node:test';
import assert from 'node:assert/strict';
import { starterLook } from '../assets/scripts/online/look';
import { LevelEffects } from '../web/level-effects';
import type { Room } from '../assets/scripts/online/protocol';

const state=(level:number,phase?:Room['phase'],self='a')=>({
  self,profile:{level,look:starterLook('female')},room:phase?{phase}:null,
});

// A server-side document can record the visible notifications without a real
// animation clock. The production class still handles pausing and cleanup.
function stage() {
  const history:string[]=[];
  let visible=0;
  const ownerDocument=Object.assign(new EventTarget(),{
    hidden:false,createElement:()=>({remove(){visible--}}),
  });
  const host={ownerDocument,hasAttribute:()=>false,append(node:HTMLElement){visible++;history.push(node.innerHTML)}};
  return {history,ownerDocument,get visible(){return visible},effects:new LevelEffects(host as unknown as HTMLElement)};
}

test('首帧定基线，一次奖励从 2 级升到 5 级只显示一次，后续升级独立',t=>{
  const view=stage(),fx=view.effects;
  t.after(()=>fx.reset());
  fx.update(state(2),false);
  assert.equal(view.visible,0);
  fx.update(state(5),false);
  fx.update(state(5),false);
  assert.equal(view.history.length,1);
  assert.match(view.history[0]!,/2 级.*5 级/);
  assert.match(view.history[0]!,/aria-label="等级 5"/);
  fx.update(state(6),false);
  assert.equal(view.visible,1);
  assert.equal(view.history.length,2);
  assert.match(view.history[1]!,/5 级.*6 级/);
});

test('战斗、回放和翻牌期间不播放，回到房间合并通知，不因刷新重复',t=>{
  const view=stage(),fx=view.effects;
  t.after(()=>fx.reset());
  fx.update(state(1,'loading'),false);
  fx.update(state(1,'battle'),true);
  fx.update(state(2,'result'),true);
  fx.update(state(4,'result'),false);
  fx.update(state(4,'lobby'),true);
  assert.equal(view.history.length,0);
  fx.update(state(4,'lobby'),false);
  fx.update(state(4),false);
  assert.equal(view.history.length,1);
  assert.match(view.history[0]!,/1 级.*4 级/);
  fx.update(state(4,'loading'),false);
  assert.equal(view.visible,0);
});

test('登录、切号、重复或滞后状态都不补播，注销丢弃暂存的升级',t=>{
  const view=stage(),fx=view.effects;
  t.after(()=>fx.reset());
  fx.update(state(1),false);
  fx.update(state(37,undefined,'b'),false);
  fx.update(state(36,undefined,'b'),false);
  fx.update(state(37,undefined,'b'),false);
  fx.update(state(38,'result','b'),false);
  fx.reset();
  fx.update(state(39,undefined,'b'),false);
  assert.equal(view.history.length,0);
});

test('页面隐藏时不消耗升级提示，回来展示最后等级，重置移除等待中的回调',t=>{
  const view=stage(),fx=view.effects;
  t.after(()=>fx.reset());
  fx.update(state(65),false);
  view.ownerDocument.hidden=true;
  fx.update(state(68),false);
  fx.update(state(70),false);
  assert.equal(view.history.length,0);
  view.ownerDocument.hidden=false;
  view.ownerDocument.dispatchEvent(new Event('visibilitychange'));
  assert.equal(view.history.length,1);
  assert.match(view.history[0]!,/65 级.*70 级/);
  view.ownerDocument.hidden=true;
  fx.update(state(1,undefined,'c'),false);
  fx.update(state(2,undefined,'c'),false);
  fx.reset();
  view.ownerDocument.hidden=false;
  view.ownerDocument.dispatchEvent(new Event('visibilitychange'));
  assert.equal(view.visible,0);
  assert.equal(view.history.length,1);
});

test('升级展示角色当前造型，战斗结束更换的装扮随最终快照生效',t=>{
  const view=stage(),fx=view.effects;
  t.after(()=>fx.reset());
  fx.update(state(9),false);
  fx.update(state(10,'result'),true);
  const ready=state(11,'lobby');
  ready.profile.look=starterLook('male');
  fx.update(ready,false);
  assert.match(view.history[0]!,/<moss-avatar [^>]*data-look="01\.01\.[^"]+"[^>]*data-action="victory"/);
  assert.match(view.history[0]!,/aria-label="等级 11"/);
});
