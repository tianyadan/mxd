import { randomUUID } from 'node:crypto';
import type { Profile } from '../assets/scripts/online/progression';
import type { HornNotice } from '../assets/scripts/online/protocol';
import { vipInfo } from '../assets/scripts/online/vip';

const welcome:Record<number,[string,string]> = {
  10:['礼炮齐鸣，尊贵的星耀贵宾','上线了，浮岛因您闪耀！'],
  11:['云端铺开金毯，荣耀领主','上线了，恭迎您凯旋！'],
  12:['万千星辰列队相迎，传奇王者','上线了！'],
  13:['群星俯首，威震九霄的星河帝君','上线了！'],
  14:['全服起立！至高无上的星轨至尊','上线了，万界为您加冕！'],
};

// Public notices only. No account IDs, inventory or session data in the feed.
export class HornFeed {
  private recent:HornNotice[]=[];
  private announced=new Map<string,number>();

  login(id:string,p:Profile,now:number) {
    const level=vipInfo(p,now).level;
    const words=welcome[level];
    if(!words) return;
    for(const [key,until] of this.announced) if(until<=now) this.announced.delete(key);
    if(this.announced.has(id)) return;
    this.announced.set(id,now+60_000);
    const [lead,tail]=words;
    const notice:HornNotice={id:randomUUID(),at:now,kind:'vip',level,lead,name:p.name,tail};
    this.recent.push(notice);
    if(this.recent.length>6) this.recent.shift();
    return notice;
  }

  read(now:number) {
    this.recent=this.recent.filter(n=>n.at+30_000>now);
    return this.recent.length ? this.recent : undefined;
  }
}
