import { visibleLook } from '../assets/scripts/online/suits';
import type { Profile } from '../assets/scripts/online/progression';
import type { Look } from '../assets/scripts/online/look';
import type { Room } from '../assets/scripts/online/protocol';
import { avatarHtml } from './avatar';
import { gameAudio } from './game-audio';
import { levelBadge } from './level';

interface PlayerState {
  self:string;
  profile:Pick<Profile,'level'|'look'> & Partial<Pick<Profile,'gender'|'suit'>>;
  room:{phase:Room['phase']}|null;
}

// The wings unfold behind the avatar without distorting the lettering.
const ornaments=`<svg class="lv-wings" viewBox="0 0 520 230" stroke-linejoin="round">
  <defs>
    <linearGradient id="lv-plume" x2="0" y2="1">
      <stop stop-color="#fffdea"/><stop offset=".38" stop-color="#fff"/>
      <stop offset=".68" stop-color="#b3f3ff"/><stop offset="1" stop-color="#5187cb"/>
    </linearGradient>
    <linearGradient id="lv-gold" x2="0" y2="1">
      <stop stop-color="#fff99a"/><stop offset=".4" stop-color="#ffb323"/>
      <stop offset=".68" stop-color="#e37213"/><stop offset=".9" stop-color="#fff497"/><stop offset="1" stop-color="#ff9f19"/>
    </linearGradient>
    <linearGradient id="lv-silk" x2="0" y2="1">
      <stop stop-color="#ff9450"/><stop offset=".21" stop-color="#fc512c"/>
      <stop offset=".64" stop-color="#cf233a"/><stop offset="1" stop-color="#7d1236"/>
    </linearGradient>
    <g id="lv-feathers">
      <path fill="url(#lv-plume)" stroke="#87452a" stroke-width="5"
        d="M237 91C169 42 105 75 37 17Q37 54 71 77L49 72Q54 93 98 107L72 108Q101 150 218 143Z"/>
      <path fill="#699ada" d="M71 77Q100 96 168 94Q95 76 50 40Q82 80 130 84Q98 85 71 77M96 108Q142 127 168 115Q146 118 96 108"/>
      <path fill="#fff" d="M45 30Q97 72 181 74Q94 84 45 30M58 78Q86 100 148 104Q97 109 58 78"/>
      <path fill="url(#lv-gold)" stroke="#98421e" stroke-width="3.5"
        d="M231 77C182 50 153 88 97 49Q112 87 155 94L131 93Q163 123 219 119Z"/>
      <path fill="#fff69e" d="M109 61Q132 77 201 72Q145 86 109 61"/>
      <path fill="#9b172a" stroke="#8c331a" stroke-width="4"
        d="M129 132Q76 141 22 114L39 157L15 185Q71 205 132 185Z"/>
      <path fill="url(#lv-silk)" stroke="#ffd967" stroke-width="3"
        d="M117 137Q73 144 27 120L44 157L21 183Q66 198 110 183L85 165Z"/>
    </g>
  </defs>
  <g class="lv-wing"><use href="#lv-feathers"/></g>
  <g transform="translate(520 0) scale(-1 1)"><g class="lv-wing"><use href="#lv-feathers"/></g></g>
</svg>`;

function celebration(from:number,to:number,look:Look) {
  return `<span class="lv-announcement">角色从 ${from} 级升至 ${to} 级</span>
    <div class="lv-crest" aria-hidden="true">
      <i class="lv-rays"></i><i class="lv-flare"></i>${ornaments}
      <div class="lv-stars">${'<i></i>'.repeat(10)}</div>
      <div class="lv-portrait">${avatarHtml(look,'stand','lv-hero','victory')}</div>
      <div class="lv-rank">${levelBadge(to)}</div>
      <div class="lv-ribbon"><b>等级提升</b></div>
      <div class="lv-jump">Lv.${from}<i></i><strong>Lv.${to}</strong></div>
    </div>`;
}

// A single snapshot can render repeatedly. Store the last displayed and
// highest observed levels so a jump from 2 to 5 produces one notification.
export class LevelEffects {
  private self?:string;
  private shown=0;
  private latest=0;
  private cancel?:()=>void;

  constructor(private stage:HTMLElement) {}

  reset() {
    this.stop();
    this.self=undefined;
  }

  update({self,profile,room}:PlayerState,battle:boolean) {
    if(self!==this.self) {
      this.reset();
      this.self=self;
      this.shown=this.latest=profile.level;
      return;
    }
    if(profile.level>this.latest) {
      this.latest=profile.level;
      this.stop();
    }
    // The boss reward arrives before the last shot, victory and card picks.
    // Keep the rise pending until the first safe frame in town or the lobby.
    if(battle || (room && room.phase!=='lobby')) return this.stop();
    if(this.shown<this.latest && !this.cancel) this.showWhenReady(visibleLook(profile));
  }

  private stop() {
    this.cancel?.();
    this.cancel=undefined;
  }

  private showWhenReady(look:Look) {
    const doc=this.stage.ownerDocument;
    if(doc.hidden) {
      const resume=()=>this.showWhenReady(look);
      doc.addEventListener('visibilitychange',resume,{once:true});
      this.cancel=()=>doc.removeEventListener('visibilitychange',resume);
      return;
    }
    if(this.stage.hasAttribute('aria-busy')) {
      const curtain=new MutationObserver(()=>{
        curtain.disconnect();
        this.showWhenReady(look);
      });
      curtain.observe(this.stage,{attributes:true,attributeFilter:['aria-busy']});
      this.cancel=()=>curtain.disconnect();
      return;
    }
    const node=doc.createElement('div');
    node.className='lv-rise';
    node.role='status';
    node.innerHTML=celebration(this.shown,this.latest,look);
    this.shown=this.latest;
    this.stage.append(node);
    const stopSound=gameAudio.levelUp();
    const timer=setTimeout(()=>this.stop(),2400);
    this.cancel=()=>{
      clearTimeout(timer);
      stopSound?.();
      node.remove();
    };
  }
}
