import type { HornNotice } from '../assets/scripts/online/protocol';
import { vipNameStyle } from './vip-effects';
import { vipCrest } from './vip-crest';

const trumpet = `<svg class="horn-icon" aria-hidden="true" viewBox="0 0 88 80" stroke="#6b2819" stroke-linejoin="round" stroke-width="3">
  <defs>
    <linearGradient id="brass" x2="0" y2="1">
      <stop stop-color="#fffbc2"/><stop offset=".2" stop-color="#ffc230"/>
      <stop offset=".38" stop-color="#fffed4"/><stop offset=".56" stop-color="#ffbe12"/>
      <stop offset=".86" stop-color="#da4c09"/><stop offset="1" stop-color="#ffdb56"/>
    </linearGradient>
  </defs>
  <g transform="rotate(-24 42 40)">
    <path fill="#d7203d" d="M20 42V69L33 61L46 69V41Z"/>
    <path fill="#ffe253" stroke="none" d="M33 45L36 50L41 51L37 54L38 59L33 56L28 59L29 54L25 51L30 50Z"/>
    <path fill="url(#brass)" d="M9 32H31Q48 31 63 15V61Q48 45 31 44H9Z"/>
    <rect x="6" y="29" width="8" height="18" rx="3" fill="url(#brass)"/>
    <rect x="28" y="28" width="9" height="20" rx="3" fill="url(#brass)"/>
    <ellipse cx="63" cy="38" rx="11" ry="25" fill="url(#brass)"/>
    <ellipse cx="65" cy="38" rx="5" ry="18" fill="#953014" stroke="#ffd250" stroke-width="2"/>
    <path d="M76 38H86M75 29L82 25M75 47L82 51" stroke="#ffff97" stroke-width="4" stroke-linecap="round"/>
  </g>
  <path fill="#fffcd0" stroke="#ffa62a" stroke-width="1.5" d="M26 7L29 17L39 20L29 23L26 33L23 23L13 20L23 17Z"/>
</svg>`;

// One noninteractive surface for timed announcements, independent of the current scene.
export class HornChannel {
  private queue:HornNotice[]=[];
  private seen=new Map<string,number>();
  private timer?:number;
  private joined?:number;

  constructor(private host:HTMLElement, private busy:()=>boolean, private now:()=>number) {}

  receive(notices:HornNotice[]|undefined,now:number) {
    this.joined??=now;
    for(const [id,until] of this.seen) if(until<=now) this.seen.delete(id);
    for(const item of notices??[]) {
      if(item.at<this.joined || item.at+30_000<=now || this.seen.has(item.id)) continue;
      this.seen.set(item.id,item.at+30_000);
      this.queue.push(item);
      if(this.queue.length>6) this.queue.shift();
    }
    if(this.timer===undefined && this.queue.length) this.next();
  }

  private next() {
    this.timer=undefined;
    this.host.replaceChildren();
    const now=this.now();
    this.queue=this.queue.filter(n=>n.at+30_000>now);
    if(!this.queue.length) return;
    if(this.busy() || document.hidden) {
      this.timer=window.setTimeout(()=>this.next(),200);
      return;
    }
    const item=this.queue.shift()!;
    const strip=document.createElement('div');
    strip.className='horn-strip horn-'+item.kind;
    strip.innerHTML=trumpet+vipCrest(item.level);
    const line=document.createElement('span'), name=document.createElement('strong');
    name.className='vip-name';
    name.style.cssText=vipNameStyle(item.level);
    name.textContent='「'+item.name+'」';
    line.append(item.lead,name,item.tail);
    strip.append(line);
    this.host.append(strip);
    if(line.scrollWidth>line.clientWidth) {
      const font=parseFloat(getComputedStyle(line).fontSize);
      line.style.fontSize=Math.max(14,Math.floor(font*line.clientWidth/line.scrollWidth))+'px';
    }
    this.timer=window.setTimeout(()=>this.next(),5000);
  }

  clear() {
    window.clearTimeout(this.timer);
    this.timer=this.joined=undefined;
    this.queue=[];
    this.seen.clear();
    this.host.replaceChildren();
  }
}
