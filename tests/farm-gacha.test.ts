import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { FarmBoard, GachaDraw } from '../assets/scripts/online/farm';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { animateDraw, gachaPrice, gachaView } from '../web/farm-gacha';

function home(vipDraws:number,diamonds:number):NonNullable<FarmBoard['home']> {
  return {
    active:'',pets:{},friends:[],gold:0,coins:5,diamonds,vipDraws,eggDraws:9,seeds:[],stock:[],fertilizer:0,log:[],
    gacha:{version:1,
      coins:{price:8,rewards:[{key:'material:sand',count:1,weight:1}]},
      diamonds:{price:7,rewards:[{key:'material:stones',count:2,weight:1}]},
    },
  };
}

test('VIP 免费次数只抵扣钻石池，单抽和十连都可在零钻石下确认',()=>{
  const h=home(11,0);
  const coins=gachaView(h,{currency:'coins'});
  assert.equal(gachaPrice(h,'coins',1),8);
  assert.match(coins,/data-farm="draw:1"[^>]*8 农场币" disabled/);
  assert.match(coins,/VIP 免费 11 次/);
  const diamonds=gachaView(h,{currency:'diamonds'});
  assert.doesNotMatch(diamonds,/钻石不足|data-farm="draw:\d+"[^>]*disabled/);
  for(const confirm of [1,10] as const) {
    assert.equal(gachaPrice(h,'diamonds',confirm),0);
    const html=gachaView(h,{currency:'diamonds',confirm});
    assert.match(html,/确认免费扭蛋/);
    assert.ok(html.includes('剩余 '+(11-confirm)+' 次'));
    assert.match(html,/本次必得一枚随机四星宠物蛋/);
    assert.doesNotMatch(html,/钻石不足|扣款|disabled/);
  }
});

test('VIP 部分抵扣后按配置单价计算差额，确认页与入口检查相同余额',()=>{
  for(const balance of [48,49]) {
    const h=home(3,balance);
    const page=gachaView(h,{currency:'diamonds'});
    const confirm=gachaView(h,{currency:'diamonds',confirm:10});
    assert.equal(gachaPrice(h,'diamonds',10),49);
    assert.match(page,/data-farm="draw:10"[^>]*VIP 免费 3 次，花费 49 钻石/);
    assert.match(confirm,/VIP 免费 3 次/);
    assert.match(confirm,/花费 <strong>49<\/strong> 钻石/);
    assert.equal(/data-farm="draw:10"[^>]*disabled/.test(page),balance<49);
    assert.equal(/data-farm="confirm"[^>]*disabled/.test(confirm),balance<49);
    assert.match(confirm,balance<49?/钻石不足/:/扣款后剩余 0 钻石/);
  }
});

test('开奖按服务端顺序预载真实道具，跳过或低动态结算不再播放出蛋动画',()=>{
  const result:GachaDraw={currency:'diamonds',mailed:false,cost:0,
    rewards:[{key:'material:stones',count:2},{key:'egg:03-4',count:1}]};
  const h=home(0,0);
  const spin=gachaView(h,{currency:'diamonds',result,spinning:true});
  assert.match(spin,/data-farm="skip"/);
  assert.match(spin,/stones\.webp.*egg03-4\.webp/s);
  assert.match(spin,/aria-hidden="true" inert/);
  const done=gachaView(h,{currency:'diamonds',result});
  assert.doesNotMatch(done,/<canvas|data-farm="skip"|inert/);
  assert.match(done,/data-farm="collect"/);
  assert.match(done,/获得四星宠物蛋/);
});

test('不同屏幕缩放下，机内扭蛋转动、出蛋、按原位开出奖励，完成或跳过后停帧',async()=>{
  const machine=await loadImage('art-source/farm/machine.webp');
  for(const count of [1,10]) {
    const scale=count===1?.625:1;
    const rect=(x:number,y:number,width:number,height:number)=>()=>({
      x:30+x*scale,y:20+y*scale,width:width*scale,height:height*scale,
    });
    let next:FrameRequestCallback|undefined,finished=0;
    const ownerDocument={
      defaultView:{
        performance:{now:()=>0},
        requestAnimationFrame(fn:FrameRequestCallback) {next=fn;return 1},
        cancelAnimationFrame() {next=undefined},
      },
      createElement:()=>createCanvas(1,1),
    };
    const canvas=Object.assign(createCanvas(1,1),{
      clientWidth:998,clientHeight:526,getBoundingClientRect:rect(0,0,998,526),
    });
    const device=Object.assign(machine,{ownerDocument,getBoundingClientRect:rect(64,32,285,452)});
    const backdrop={style:{},querySelector:()=>({naturalWidth:0})};
    const prizes=Array.from({length:count},(_,i)=>{
      // Give each reward a distinct red channel so the test can detect reordered icons.
      const item=createCanvas(32,32),ctx=item.getContext('2d');
      ctx.fillStyle='rgb('+i*20+',5,250)';ctx.fillRect(0,0,32,32);
      return Object.assign(item,{naturalWidth:32,parentElement:{hasAttribute:()=>false},
        getBoundingClientRect:rect(462+i%5*108,136+Math.floor(i/5)*130,66,66)});
    });
    const root={ownerDocument,querySelector:(s:string)=>s.includes('canvas')?canvas:s.includes('device')?device:backdrop,
      querySelectorAll:()=>prizes} as unknown as HTMLElement;
    const draw:GachaDraw={currency:'coins',mailed:false,cost:10*count,rewards:Array(count).fill({key:'material:sand',count:1})};
    const stop=animateDraw(root,draw,()=>finished++);
    function frame(ms:number) {
      const callback=next!;
      next=undefined;callback(ms);
    }
    function pixel(x:number,y:number) {
      const ratio=canvas.width/canvas.clientWidth;
      return Array.from(canvas.getContext('2d').getImageData(x*ratio,y*ratio,1,1).data);
    }
    frame(375);
    assert.ok(pixel(206,222)[3]);
    frame(795);
    assert.ok(pixel(206,411)[3]);
    frame(1545);
    assert.notDeepEqual(pixel(495,169),[0,5,250,255]);
    frame(2440);
    prizes.forEach((_,i)=>assert.deepEqual(pixel(495+i%5*108,169+Math.floor(i/5)*130),[i*20,5,250,255]));
    if(count===1) frame(2700);
    else stop();
    assert.equal(finished,count===1?1:0);
    assert.equal(next,undefined);
  }
});
