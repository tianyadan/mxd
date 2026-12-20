import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCanvas } from '@napi-rs/canvas';
import { editProfile, fighter, newProfile, stats, upgradeProfile, type ProfileAction } from '../assets/scripts/online/progression';
import { defaultLook, starterLook, unequipStyle } from '../assets/scripts/online/look';
import { armorGear, editSmith, fashionGlow, fashionStats, smithPlan } from '../assets/scripts/online/smith';
import { multiplier } from '../assets/scripts/online/combat';
import { Store } from '../server/store';
import { tradeAction } from '../server/trade';
import { avatarHtml } from '../web/avatar';
import { footLight, glowKey } from '../web/gild';

const body={type:'enhance',kind:'body',id:'01'} as const;
const hat={...body,kind:'hat'} as const;
const advance={...body,type:'advance'} as const;
const gold={type:'smith',op:'gild',target:'body'} as const;
const miss=(n:number)=>n-1;
function wearer() {
  const p=newProfile('小铸','male');
  p.level=30;
  p.sand=7072;
  p.gold=15600;
  p.stones=1800;
  p.trade.supplies={'smith:blessing':5};
  editProfile(p,{type:'wearLook',look:{...starterLook('male'),hat:'01'}});
  return upgradeProfile(p);
}

test('衣橱八个部位分别加五点面板属性，发片和衣服图层合并，隐藏、换色和覆盖不会重复计算',()=>{
  const p=newProfile('小铸','male'),plain=stats(p);
  const look={...starterLook('male'),hat:'01',face:'01',back:'01',glasses:'01',coat:'01'};
  editProfile(p,{type:'saveLook',slot:1,look});
  assert.deepEqual(fashionStats(p),{attack:35,defense:35,agility:35,luck:35,armor:100});
  editProfile(p,{type:'suit',id:'pilot',hidden:false});
  const dressed=stats(p);
  for(const stat of ['attack','defense','agility','luck'] as const) assert.equal(dressed[stat]-plain[stat],40);
  assert.equal(dressed.armor,100);
  assert.ok(dressed.power>plain.power);
  editProfile(p,{type:'suit',id:'pilot',hidden:true});
  editProfile(p,{type:'wearLook',look:{...look,hideHat:true,hideGlasses:true,hideBack:true,hairColor:'04',skin:'03'}});
  assert.deepEqual(stats(p),dressed);
  const player=fighter(p,'me');
  assert.equal(player.armor,dressed.armor);
  assert.ok(multiplier({},player)<multiplier({},{...player,armor:0}));
  editProfile(p,{type:'switchLook',slot:0});
  assert.deepEqual(stats(p),plain);
  assert.equal(player.armor,100);
});

test('衣帽独立到 +12，强化经验按批次记账，进阶幸运值、镀金和脚底光效跟随部位',t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const p=wearer();
  p.trade.bound['material:sand']=2;
  p.trade.bound['material:stones']=1;
  tradeAction(store,p,body);
  tradeAction(store,p,{...body,count:2});
  assert.deepEqual(armorGear(p,'body'),{level:1,tier:0,invested:2});
  assert.equal(p.trade.bound['material:sand']??0,0);
  assert.equal(p.gold,15420);
  for(let i=1;i<11;i++) tradeAction(store,p,body);
  assert.equal(fashionGlow(p),undefined);
  assert.match(smithPlan(p,gold).blocked,/12/);
  tradeAction(store,p,body);
  assert.equal(stats(p).armor,157+50);
  assert.deepEqual(fashionGlow(p),{body:{tier:0,gilded:false}});
  assert.throws(()=>tradeAction(store,p,body),/满级/);
  for(let i=0;i<12;i++) tradeAction(store,p,hat);
  assert.deepEqual([p.sand,p.gold,stats(p).armor],[0,0,314]);
  const original=fighter(p,'me');
  editProfile(p,{...advance,count:299},miss);
  assert.equal(armorGear(p,'body').invested,299);
  assert.deepEqual(fighter(p,'me'),original);
  tradeAction(store,p,advance);
  assert.equal(p.trade.bound['material:stones']??0,0);
  assert.equal(stats(p).armor,173+157);
  editProfile(p,{...advance,count:500},miss);
  editProfile(p,{...advance,count:1000},miss);
  assert.equal(p.stones,0);
  assert.throws(()=>editProfile(p,advance,miss),/满阶/);
  assert.equal(stats(p).armor,209+157);
  for(let i=0;i<4;i++) editSmith(p,gold,miss);
  tradeAction(store,p,gold);
  assert.equal(stats(p).armor,230+157);
  assert.equal(stats(p).hp,original.hp+60);
  assert.deepEqual(fashionGlow(p),{body:{tier:3,gilded:true},hat:{tier:0,gilded:false}});
  assert.deepEqual(original.fashionGlow,{body:{tier:0,gilded:false},hat:{tier:0,gilded:false}});
  const saved=upgradeProfile(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(saved,p);
  const look=saved.look;
  editProfile(saved,{type:'wearLook',look:unequipStyle(look,'male','hat')});
  assert.equal(stats(saved).armor,230);
  assert.deepEqual(fashionGlow(saved),{body:{tier:3,gilded:true}});
  editProfile(saved,{type:'wearLook',look:defaultLook('male')});
  assert.equal(fashionGlow(saved),undefined);
  assert.equal(stats(saved).hp,original.hp);
  assert.equal(stats(saved).armor,undefined);
  saved.pollen=200;
  editProfile(saved,{type:'buy',kind:'outfit',id:'07'});
  editProfile(saved,{type:'equip',kind:'outfit',id:'07'});
  assert.deepEqual(stats(saved),stats(p));
  assert.deepEqual(saved.armorGear,p.armorGear);
  assert.deepEqual(fashionGlow(saved),fashionGlow(p));
});

test('拒绝空位、伪造部位、未穿戴或未持有、越级、越界、坏存档与随机数，不扣资源',()=>{
  const p=wearer();
  const reject=(a:unknown)=>{
    const before=structuredClone(p);
    assert.throws(()=>editProfile(p,a as ProfileAction,()=>100000));
    assert.deepEqual(p,before);
  };
  for(const bad of [{...body,kind:'face'},{...body,kind:'__proto__'},{...body,count:2},
    {...body,id:'02'},{...body,price:0},{...body,tier:3},advance,{...advance,kind:'face'}]) reject(bad);
  p.look.hat='07';
  reject({...hat,id:'07'});
  assert.throws(()=>editSmith(p,{...gold,target:'hat'},miss),/穿戴/);
  p.look=defaultLook('male');
  reject({...body,id:p.look.top});
  reject({...hat,id:''});
  p.look=starterLook('male');
  p.armorGear={body:{level:12,tier:0}};
  reject(advance);
  reject({...advance,count:301});
  for(const bad of [{body:{level:11,tier:1}},{body:{level:13,tier:0}},
    {hat:{level:12,tier:0,invested:300}},{hat:{level:12,tier:4}},
    {body:{level:12,tier:0,gilded:true}},{face:{level:3,tier:0}},[],null])
    assert.throws(()=>upgradeProfile({...p,armorGear:bad}));
});

test('八种颜色区分进阶和镀金，双部位共用一圈，静止时仍可见且不遮脸',()=>{
  const p=wearer(),seen=new Set<string>();
  const ctx=createCanvas(160,160).getContext('2d') as unknown as CanvasRenderingContext2D;
  footLight(ctx,'',80,130,100,0);
  assert.ok(!ctx.getImageData(0,0,160,160).data.some(Boolean));
  for(const gilded of [false,true]) for(let tier=0;tier<=3;tier++) {
    const glow={body:{tier,gilded}},key=glowKey(glow);
    assert.equal(glowKey({...glow,hat:glow.body}),key);
    assert.match(avatarHtml(p.look,'stand','','idle',undefined,glow),/data-glow=/);
    assert.doesNotMatch(avatarHtml(p.look,'face','','idle',undefined,glow),/data-glow=/);
    ctx.clearRect(0,0,160,160);
    footLight(ctx,key,80,130,100,0);
    assert.ok(!ctx.getImageData(0,0,160,90).data.some(Boolean));
    const ring=ctx.getImageData(0,100,160,60).data;
    assert.ok(ring.some(Boolean));
    seen.add(Buffer.from(ring).toString('base64'));
  }
  assert.equal(seen.size,8);
});
