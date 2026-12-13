const $ = selector => document.querySelector(selector);
let data, stage=1, dungeon, key, dirty=false, timer;
const pool=()=>data.pools.find(p=>p.stage===stage && p.dungeon===dungeon);
const item=code=>data.items.find(i=>i.key===code);
function message(text) {
  $('output').textContent=text;
  clearTimeout(timer);
  timer=setTimeout(()=>{ $('output').textContent=''; },4200);
}
async function request(update) {
  const response=await fetch('/api/admin/pools',{
    method:update?'POST':'GET',credentials:'omit',
    headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:update?JSON.stringify(update):undefined,
  });
  const result=await response.json();
  if(!response.ok) throw Error(result.error || result.message || '访问失败');
  return result;
}
function recalc() {
  const entries=pool().entries;
  const rare=stage===2 && data.maps.find(d=>d.id===dungeon)?.special;
  $('#special').hidden=!rare;
  $('#special').textContent=rare?'限定卡　'+rare.name+'　·　每张 '+(100*rare.chance)+'%　·　固定概率，不参与权重分配':'';
  const weight=entries.reduce((s,e)=>s+e.weight,0);
  const valid=entries.length && !$('#editor :invalid');
  $('#summary').textContent=entries.length+' 项奖励　·　总权重 '+weight+'　·　每人翻 '+stage+' 张';
  $('#save').disabled=!dirty || !valid;
  $('#add').disabled=entries.length>=80;
  $('#version').textContent='版本 '+pool().revision+(dirty?'　未保存':'　已生效');
  document.querySelectorAll('tbody tr').forEach((row,i)=>{
    const percent=valid?entries[i].weight*100*(rare?1-rare.chance:1)/weight:0;
    row.querySelector('meter').value=percent;
    row.querySelector('span').textContent=valid?Number(percent.toPrecision(5))+'%':'—';
  });
}
function render() {
  const entries=pool().entries;
  if(!dirty) original=JSON.parse(JSON.stringify(pool()));
  for(const field of ['seconds','duplicate']) {
    const input=$('#'+field);
    input.value=pool()[field];
    input.oninput=()=>{pool()[field]=+input.value;dirty=true;recalc();};
  }
  $('#map').value=dungeon;
  $('#title').textContent=$('#map').selectedOptions[0].textContent+' · '+(stage===1?'小关':'首领')+'奖励';
  for(const b of document.querySelectorAll('[data-stage]')) b.classList.toggle('active',+b.dataset.stage===stage);
  const target=$('tbody');
  target.replaceChildren();
  entries.forEach((entry,i)=>{
    const tr=target.insertRow();
    tr.innerHTML='<td><img alt=""><select aria-label="奖励物品"></select></td><td><input type="number" required min="1" aria-label="数量"></td><td><input type="number" required min="1" max="1000000" aria-label="权重"></td><td><span></span><meter max="100"></meter></td><td><button>移除</button></td>';
    const pick=tr.querySelector('select'), [count,weight]=tr.querySelectorAll('input');
    data.items.forEach(x=>pick.add(new Option(x.group+' · '+x.name,x.key)));
    pick.value=entry.key;
    tr.querySelector('img').src='/game-art/'+item(entry.key).art+'.webp';
    count.max=item(entry.key).stack?9999:1;
    count.value=entry.count;
    weight.value=entry.weight;
    pick.onchange=()=>{
      entry.key=pick.value;
      if(!item(entry.key).stack) entry.count=1;
      dirty=true;
      render();
    };
    count.oninput=weight.oninput=()=>{
      entry.count=+count.value;
      entry.weight=+weight.value;
      dirty=true;
      recalc();
    };
    tr.querySelector('button').onclick=()=>{entries.splice(i,1);dirty=true;render();};
  });
  recalc();
}
$('#login').onsubmit=async e=>{
  e.preventDefault();
  key=e.target.elements.secret.value;
  try {
    data=await request();
    e.target.reset();
    e.target.hidden=true;
    $('#editor').hidden=$('#exit').hidden=false;
    for(const m of data.maps) $('#map').add(new Option(m.name,m.id));
    dungeon=data.maps[0].id;
    render();
  } catch(err) {key='';message(err.message);}
};
function change(next,level) {
  if(dirty && !confirm('切换将放弃未保存的改动，继续吗？')) {$('#map').value=dungeon; return;}
  if(dirty) Object.assign(pool(),original);
  dirty=false;
  dungeon=next;
  stage=level;
  render();
}
let original;
$('#map').onchange=e=>change(e.target.value,stage);
document.querySelectorAll('[data-stage]').forEach(b=>b.onclick=()=>change(dungeon,+b.dataset.stage));
$('#add').onclick=()=>{
  pool().entries.push({key:'gold',count:1,weight:1});
  dirty=true;render();
  $('tbody tr:last-child select').focus();
};
$('#save').onclick=async()=>{
  $('#editor').inert=true;
  try {
    data=await request(pool());
    dirty=false;
    render();
    message('已保存，新牌局将使用此版本');
  } catch(err) {message(err.message);}
  finally {$('#editor').inert=false;}
};
$('#exit').onclick=()=>{key='';location.reload();};
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=true;}};
