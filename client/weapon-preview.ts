import {comboAngles,shotPattern,type Bullet,type ShotSkill} from '../assets/scripts/online/arena';
import {dungeons,weaponTraits} from '../assets/scripts/online/arena-data';
import {qualityColors,rareDenominator,type Weapon} from '../assets/scripts/online/progression-data';
import {weaponStats} from '../assets/scripts/online/progression';
import {BattleArt} from '../web/battle-art';
import {formName,mainArt,steps} from '../web/weapon-forms';
import type {Session} from './session';
import {type Stage,gold,ink,milk} from './ui';

// A display arc in guide coordinates. Use the actual shot pattern and renderer
// without simulating a turn or giving the viewer a copy of the equipment.
function previewArcs(id:string,skill:ShotSkill):Bullet[] {
  const angles=comboAngles(id,45,shotPattern(id,skill));
  return angles.map(angle=>({
    delay:0,damage:0,hit:'',angle,
    path:Array.from({length:81},(_,i)=>{
      const t=i/80;
      // Fan out across the frame so each branch gets its own landing.
      const span=angles.length===1?414:280+(45-angle)*33;
      return {x:545+t*span,y:342+36*(1-t)-(43+(angle-45)*5)*Math.sin(Math.PI*t)};
    }),
  }));
}

export class WeaponPreview {
  private art:BattleArt;
  private skill:ShotSkill='basic';
  private paths:Bullet[];
  private start:number;
  private source:string;
  constructor(u:Stage,private weapon:Weapon,private step:number){
    this.art=new BattleArt(u.c,key=>u.art.image(key));
    this.paths=previewArcs(weapon.id,this.skill);
    this.start=u.now;
    this.source=dungeons.filter(d=>d.rare===weapon.id).map(d=>d.name).join('、');
  }

  draw(u:Stage,g:Session){
    const w=this.weapon,id=w.id,step=this.step;
    const template=g.market?.items.find(item=>item.key==='weapon:'+id);
    const quality=template?.quality??w.quality,tune=template?.weapon;
    const level=[0,5,9][step]??12;
    const stats=weaponStats(id,level,Math.max(0,step-3),tune);
    const traits=weaponTraits(id);
    const t=(u.now-this.start)%2000;
    const play=(skill:ShotSkill)=>{
      this.skill=skill;
      this.paths=previewArcs(id,skill);
      this.start=u.now;
    };

    u.rect(113,165,353,380,u.gradient(165,380,'#21224b','#493667'),22,qualityColors[quality],4);
    u.text(template?.name??w.name,289,202,30,milk,300,'#361b49');
    u.text(quality+'  ·  '+w.style+'型',289,237,20,qualityColors[quality]);
    const bob=g.effects?Math.sin(t*Math.PI/1000)*4:0;
    const halo=u.c.createRadialGradient(289,367,0,289,367,144);
    halo.addColorStop(0,qualityColors[quality]+'78');halo.addColorStop(1,qualityColors[quality]+'00');
    u.rect(140,222,298,290,halo,0);
    u.image(mainArt(id,step),149,260+bob,280,221);
    u.text(formName(id,step)+'  ·  '+steps[step],289,513,24,gold,310);
    u.button('普攻',489,163,140,56,()=>play('basic'),this.skill==='basic'?'orange':'cream',23);
    u.button('必杀 · '+w.ultimate,641,163,269,56,()=>play('ultimate'),this.skill==='ultimate'?'orange':'cream',23);
    u.text((this.skill==='ultimate'&&w.fork?'三叉':'单发')+'   '+traits.angles.join('°～')+'°',1035,191,22,ink,224);

    const c=u.c;
    u.rect(489,231,670,222,u.gradient(231,222,'#1a2446','#393052'),18,'#dc9a4e',3);
    c.save();u.rounded(489,231,670,222,18);c.clip();
    for(let i=0;i<36;i++) u.circle(505+i*211%637,241+i*i*61%203,i%3?1:1.6,'#ffe7b974');
    // Fit the outer glow and late echo of fully upgraded shots.
    const scale=1-.045*step;
    c.translate(824*(1-scale),342*(1-scale));c.scale(scale,scale);
    this.art.trails=g.settings.trails;
    this.art.volley({weapon:id,form:step,weaponLevel:level,effect:tune?.effect},this.paths,t,1230,!g.effects,this.skill);
    c.restore();

    ['伤害','攻击','防御','敏捷','幸运'].forEach((label,i)=>{
      const value=[stats.damage,stats.attack,stats.defense,stats.agility,stats.luck][i]!;
      u.text(label+' '+value,553+135*i,483,22,i?'#704327':'#be4123',125);
    });
    const source=this.source?this.source+' · 首领翻卡 '+(100/rareDenominator)+'%':'';
    u.text([source,'图鉴加成 '+w.bonus].filter(Boolean).join('     '),822,524,21,'#117765',660);
    steps.forEach((label,i)=>{
      const x=113+i*151,chosen=i===step;
      u.rect(x,565,141,83,chosen?'#ffe48e':'#fff8e3',13,chosen?'#ee7429':'#dcac6e',chosen?4:2);
      u.text(label,x+70,589,21,chosen?'#bc3823':ink);
      u.text(formName(id,i)??label,x+70,623,19,'#9a5a2b');
      u.hit(x,565,141,83,()=>{this.step=i;this.start=u.now;},label);
    });
  }
}
