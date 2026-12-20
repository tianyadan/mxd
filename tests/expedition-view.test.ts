import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dungeonFor, dungeons, stageOrder } from '../assets/scripts/online/arena-data';
import { newProfile } from '../assets/scripts/online/progression';
import type { Room, Seat, Snapshot } from '../assets/scripts/online/protocol';
import type { ChatMessage } from '../assets/scripts/online/social';
import { arrival, atlas, goal, team, prizeDetails, prizeList } from '../web/views';
import { roomSpeech } from '../web/social';

function lobby(): Snapshot {
  const p=newProfile('云朵','female');
  const seat:Seat={
    id:'a', name:'云朵', gender:'female', outfit:'', look:p.look, pet:'', weapon:p.weapon, level:30,
    form:1, weaponLevel:7, skills:['fly','hide',''], ready:true, eligible:true, online:true, loaded:false,
  };
  const room:Room={
    dungeon:'first-seed', practice:false, stage:1, code:'12345', solo:false, locked:false, owner:'a',
    seats:[seat,{...seat,id:'b',name:'月<光>',weaponLevel:8}], revision:1, phase:'lobby', match:'',
    token:'', chargingId:'', remainingMs:0, partySize:2, paused:false, playbackMs:0, notice:'旧公告',
  };
  return {version:'',self:'a',profile:p,profileKey:'',room,rooms:[]};
}

test('远征大厅座位显示徽章、房主标志、各自强化光环和房间聊天入口',()=>{
  const state=lobby();
  const html=team(state);
  assert.match(html,/aria-label="等级 30"[^]*?<\/svg>\s*<strong[^>]*>云朵<\/strong>/);
  assert.equal(html.match(/class="room-crown"/g)?.length,1);
  assert.match(html,/月&lt;光&gt;/);
  assert.match(html,/halo-sun\.webp[^]*?class="member seat-0"/);
  assert.match(html,/halo-purple\.webp[^]*?class="member seat-1"/);
  assert.match(html,/第一关 · 晨露苗圃/);
  assert.doesNotMatch(html,/避开芽灵/);
  assert.doesNotMatch(arrival(state.room!),/weapon-halo|room-crown|data-room-speaker|避开芽灵/);
  assert.match(html,/data-go="chat"/);
  assert.match(html,/data-room-speaker="a"/);
  assert.match(html,/data-room-speaker="b"/);
  assert.doesNotMatch(html,/旧公告|每次行动|全程 200 回合|room-news/);
});

test('全部难度、关卡仅列出序号和关卡名，保留难度与首领入口',()=>{
  const state=lobby();
  for(const difficulty of ['easy','normal','hard'] as const) {
    for(const {id} of dungeons) {
      const d=dungeonFor(id,difficulty);
      const order=stageOrder(d);
      const html=atlas(state,{dungeon:id,practice:false,stage:order.at(-1)!,difficulty});
      assert.doesNotMatch(html,/单人生命|普攻均伤|翻卡|依次挑战|经验 \+|金币 \+|最佳 |每关结算/);
      assert.ok(html.includes('data-go="difficulty:'+difficulty+'" aria-pressed="true"'));
      assert.match(html,/data-go="boss"/);
      for(const n of order) {
        assert.ok(html.includes('第'+'一二三四'[n-1]+'关 · '+d.stages[n-1]));
        assert.ok(!html.includes(goal(d,n)!));
      }
    }
  }
});

test('同一队员仅显示最新房间发言，五秒消失，其他频道及玩家互不影响',()=>{
  const line:ChatMessage={from:'a',id:1,channel:'room',text:'第一条',name:'云朵',created:1000};
  const messages:ChatMessage[]=[line,{...line,id:2,from:'b',created:1500},{...line,id:3,created:2000,text:'新消息'},
    {...line,id:4,channel:'private',created:3000}, {...line,id:5,channel:'world',created:4000}];
  assert.equal(roomSpeech(messages,6000).get('a')?.text,'新消息');
  assert.ok(roomSpeech(messages,6499).has('b'));
  assert.ok(!roomSpeech(messages,6500).has('b'));
  assert.equal(roomSpeech(messages,7000).size,0);
});

test('首领掉落用道具标识查询，宝珠和戒指即使同图也能打开不同详情',()=>{
  const ring={key:'accessory:ruby',name:'绯红戒指',art:'pack/ruby',count:1,chance:.016};
  const gem={...ring,key:'orb',name:'<赤焰>',count:3};
  assert.match(prizeList([[],[ring,gem]]),/button[^>]+data-prize="1"/);
  assert.match(prizeDetails(ring),/攻击 <b>\+2/);
  assert.match(prizeDetails(gem),/&lt;赤焰&gt; ×3/);
  assert.doesNotMatch(prizeDetails(gem),/0\.016|1\.6%|攻击 <b>\+2/);
});
