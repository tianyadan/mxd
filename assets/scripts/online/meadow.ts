import type { Difficulty } from './arena';

// Numbers on the map are world coordinates within each 10-distance clearing.
export const guards = {
  acorn: { name:'橡盔卫', kit:'橡壳盾', skill:'盾叶冲撞', hp:196, armor:105, damage:6, color:'#b7ed58',
    tip:'举盾逼近，近身后冲撞' },
  berry: { name:'莓果哨', kit:'红莓摇棒', skill:'酸莓飞星', hp:102, armor:0, damage:3, color:'#ff4864',
    tip:'红莓追踪被点名的队员' },
  dew: { name:'铃兰使', kit:'晨露杖', skill:'落露', hp:116, armor:12, damage:5, color:'#5adfff',
    tip:'走出蓝圈可躲避落露' },
  sun: { name:'葵冠长', kit:'日轮铃', skill:'金铃回响', hp:120, armor:28, damage:2, color:'#ffc437',
    tip:'铃声波及全队，优先击退' },
};
export type Guard=keyof typeof guards;
export const formations: readonly (readonly Guard[])[] = [
  ['acorn','berry','dew','sun'],
  ['acorn','dew','berry','berry'],
  ['acorn','sun','berry','dew'],
];
export const waveSize=formations[0]!.length;
export const guardCount=formations.length*waveSize;
export const guardWave=(kills:number)=>Math.min(formations.length-1,Math.floor(kills/waveSize));
export const earlyMobHealth=(base:number,party:number,difficulty:Difficulty)=>
  Math.round(base*(1+.40*(party-1))*({easy:1,normal:1.16,hard:1.32}[difficulty]));
export const guardHealth=(guard:Guard, party:number, difficulty:Difficulty)=>
  earlyMobHealth(guards[guard].hp,party,difficulty);
export const guardArt=(guard:Guard,attacking=false)=>'mob/meadow-'+guard+(attacking?'-act':'');
export const guardSprites=(Object.keys(guards) as Guard[]).flatMap(g=>[guardArt(g),guardArt(g,true)]);
