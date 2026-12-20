import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newProfile, type ProfileAction } from '../assets/scripts/online/progression';
import { petGearNames, petXpNeeded, rollPetBase } from '../assets/scripts/online/pet-growth';
import { PetView } from '../web/pet-view';

function panel() {
  const profile=newProfile('小屋');
  const view=new PetView();
  const buttons=new Map<string,()=>void>();
  const actions:ProfileAction[]=[];
  const ui:Parameters<PetView['page']>[1]={
    button(content,onClick,css,label,disabled,_selected,grade) {
      if(!disabled) buttons.set(label||content,onClick);
      return `<button class="${css}" data-quality="${grade?.quality??''}">${content}</button>`;
    },
    perform(action){actions.push(action)},
    order(_title,_message,action){actions.push(action)},
    refresh(){},
  };
  const render=()=>{
    buttons.clear();
    return view.page(profile,ui);
  };
  const click=(name:string)=>{
    const handler=buttons.get(name);
    assert.ok(handler,'未找到可用按钮 '+name);
    handler();
    return render();
  };
  return {profile,view,ui,actions,render,click};
}

test('持有宠物蛋不会显示未获得的宠物，孵化后只显示拥有的伙伴',()=>{
  const {profile,view,ui,render,click,actions}=panel();
  profile.pack.eggs={'03-4':1};
  assert.doesNotMatch(render(),/pn-buddy|moss-pet|齐天大圣/);
  view.hatch(profile,{key:'egg:03-4',count:1,bound:true},ui.order);
  assert.deepEqual(actions.pop(),{type:'petCare',op:'hatch',id:'03-4',bound:true});
  profile.pets['03']={level:20,xp:15,stars:4,active:0};
  const html=render();
  assert.equal(html.match(/pn-buddy/g)?.length,1);
  assert.match(html,/齐天大圣/);
  assert.ok(html.includes('经验 15 / '+petXpNeeded(20)));
  assert.doesNotMatch(html,/形态预览|星级预览|试穿|孵化|宠物农场/);
  click('出战');
  assert.deepEqual(actions.pop(),{type:'equip',kind:'pet',id:'03'});
  assert.match(click('升星'),/星级预览/);
  assert.match(click('技能'),/冲撞追击[\s\S]+宠物炮弹[\s\S]+Lv.40 解锁/);
});

test('洗髓结果在确认前不改变宠物品质，保留和替换分别交给服务器结算',()=>{
  const {profile,render,click,actions}=panel();
  const base=rollPetBase('01',()=>0), pendingBase=rollPetBase('01',size=>size-1);
  profile.pets['01']={level:60,xp:0,stars:1,active:0,base};
  profile.trade.supplies={petPill:1};
  assert.match(render(),/已满级/);
  click('洗髓');
  assert.deepEqual(actions.pop(),{type:'petCare',op:'wash',id:'01'});
  profile.pets['01'].pendingBase=pendingBase;
  assert.match(render(),/data-quality="普通"[\s\S]*洗髓预览[\s\S]*传说/);
  click('保留原属性');
  click('替换为新属性');
  assert.deepEqual(actions,[{type:'petCare',op:'keep',id:'01'},{type:'petCare',op:'accept',id:'01'}]);
  assert.equal(profile.pets['01'].base,base);
});

test('四个装备槽位独立处理，嵌入和取下不切换宠物形象',()=>{
  const {profile,render,click,actions}=panel();
  profile.petClothes=['staff','scarf'];
  profile.pets['01']={level:1,xp:0,stars:1,active:0,gear:{weapon:'staff'}};
  render();
  const html=click('装备');
  for(const name of Object.values(petGearNames)) assert.ok(html.includes(name));
  click('武器');
  click('取下如意棒');
  click('项链');
  const next=click('嵌入绒雪围巾');
  assert.deepEqual(actions,[{type:'petCare',op:'remove',id:'01',slot:'weapon'},
    {type:'petCare',op:'wear',id:'01',clothes:'scarf'}]);
  assert.doesNotMatch(next,/pet\/01-(staff|scarf)|data-clothes="(staff|scarf)"/);
});
