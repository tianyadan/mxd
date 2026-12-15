// Short one-shots are scheduled on the audio clock. The only sample shared by
// voices is a second of seeded white noise, shaped by the instrument filters.
function whiteNoise(ctx:BaseAudioContext) {
  const buffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
  const data=buffer.getChannelData(0);
  let seed=931;
  for(let i=0;i<data.length;i++) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    data[i]=seed/2147483648-1;
  }
  return buffer;
}

interface Hold {
  sources: AudioScheduledSourceNode[];
  gain: AudioParam;
  pitch: AudioParam[];
  air: AudioParam;
  pulse: AudioParam;
  power: number;
}

export class GameCues {
  private readonly noise:AudioBuffer;
  private hold?:Hold;
  private lastTick=-1;
  private oneshots=new Set<AudioScheduledSourceNode>();
  constructor(private ctx:BaseAudioContext,private fx:AudioNode,private alerts:AudioNode) {
    this.noise=whiteNoise(ctx);
  }

  stop() {
    this.charge(null);
    // Drop delayed bells and taps before suspension so they cannot be heard
    // after a tab switch or when a new room opens.
    for(const source of this.oneshots) source.stop();
    this.oneshots.clear();
  }

  private play(source:AudioScheduledSourceNode,start:number,duration:number,level:number,attack:number,
    output:AudioNode,pan=0,bus=this.fx) {
    const amp=this.ctx.createGain();
    amp.gain.setValueAtTime(0,start);
    amp.gain.linearRampToValueAtTime(level,start+attack);
    amp.gain.exponentialRampToValueAtTime(level*.002,start+duration);
    amp.gain.linearRampToValueAtTime(0,start+duration+.005);
    output.connect(amp);
    if(pan && this.ctx.createStereoPanner) {
      const stereo=this.ctx.createStereoPanner();
      stereo.pan.value=pan;
      amp.connect(stereo).connect(bus);
    } else amp.connect(bus);
    this.oneshots.add(source);
    source.onended=()=>this.oneshots.delete(source);
    source.start(start);
    source.stop(start+duration+.006);
  }

  private note(delay:number,from:number,to:number,duration:number,level:number,attack=.004,
    pan=0,wave:OscillatorType='sine',bus=this.fx) {
    const voice=this.ctx.createOscillator(), t=this.ctx.currentTime+delay;
    voice.type=wave;
    voice.frequency.setValueAtTime(from,t);
    voice.frequency.exponentialRampToValueAtTime(to,t+duration*.8);
    this.play(voice,t,duration,level,attack,voice,pan,bus);
  }

  private wind(delay:number,from:number,to:number,duration:number,level:number,attack=.005,pan=0,q=.8) {
    const air=this.ctx.createBufferSource(), filter=this.ctx.createBiquadFilter();
    const t=this.ctx.currentTime+delay;
    air.buffer=this.noise;
    filter.type='bandpass';
    filter.Q.value=q;
    filter.frequency.setValueAtTime(from,t);
    filter.frequency.exponentialRampToValueAtTime(to,t+duration*.85);
    air.connect(filter);
    this.play(air,t,duration,level,attack,filter,pan);
  }

  private bell(delay:number,pitch:number,level:number,pan=0) {
    this.note(delay,pitch,pitch,.57,level,.006,pan);
    this.note(delay,pitch*2.71,pitch*2.69,.22,level*.29,.002,pan);
  }

  chime(from:number,to:number,duration:number,alert:boolean) {
    this.note(0,from,to,duration,.093,.005,0,'sine',alert?this.alerts:this.fx);
  }

  ui() {
    // A short wood tap with a bright, rounded two-note response.
    this.wind(0,2850,1250,.042,.13,.002);
    this.note(0,465,358,.083,.18);
    this.note(.015,872,944,.115,.107);
  }

  angle(degrees:number) {
    // Dial drags can generate dozens of events per frame.
    if(this.ctx.currentTime-this.lastTick<.042) return;
    this.lastTick=this.ctx.currentTime;
    const f=510*2**(Math.max(0,Math.min(90,degrees))/80);
    this.note(0,1.25*f,f,.059,.12,.002);
    this.wind(0,3200,1900,.03,.13,.002);
  }

  item() {
    this.wind(0,1300,4400,.093,.12,.014);
    this.note(0,523,527,.15,.125);
    this.note(.044,784,790,.185,.105);
    this.bell(.084,1046.5,.087);
  }

  // Keep the same oscillators for both halves of the power sweep. Starting
  // samples on each change in power would click and drift at lower frame rates.
  charge(power:number|null) {
    const t=this.ctx.currentTime;
    if(power===null) {
      if(!this.hold) return;
      this.hold.gain.setTargetAtTime(0,t,.014);
      for(const source of this.hold.sources) source.stop(t+.085);
      this.hold=undefined;
      return;
    }
    if(!this.hold) {
      const ctx=this.ctx, env=ctx.createGain(), tremolo=ctx.createGain(), depth=ctx.createGain();
      const pulse=ctx.createOscillator(), air=ctx.createBufferSource(), filter=ctx.createBiquadFilter();
      env.gain.value=0;
      tremolo.gain.value=.78;
      depth.gain.value=.22;
      pulse.connect(depth).connect(tremolo.gain);
      tremolo.connect(env).connect(this.fx);
      air.buffer=this.noise;
      air.loop=true;
      filter.type='bandpass';
      filter.Q.value=3;
      air.connect(filter).connect(tremolo);
      const tones=[1,.45,.27].map(level=>{
        const oscillator=ctx.createOscillator(), gain=ctx.createGain();
        gain.gain.value=level;
        oscillator.connect(gain).connect(tremolo);
        return oscillator;
      });
      const sources=[...tones,pulse,air];
      for(const source of sources) source.start(t);
      this.hold={sources,gain:env.gain,pitch:tones.map(v=>v.frequency),air:filter.frequency,
        pulse:pulse.frequency,power:-1};
    }
    const h=this.hold;
    if(h.power===power) return;
    h.power=power;
    const k=Math.min(1,Math.max(0,power/100)), f=139*2**(1.76*k);
    h.gain.setTargetAtTime(.051+.046*k,t,.024);
    h.pulse.setTargetAtTime(2+10*k*k,t,.03);
    h.air.setTargetAtTime(540+2450*k,t,.04);
    h.pitch[0]!.setTargetAtTime(f,t,.023);
    h.pitch[1]!.setTargetAtTime(f*1.5,t,.027);
    h.pitch[2]!.setTargetAtTime(f*2+3,t,.032);
  }

  launch(weapon:string,ultimate:boolean) {
    this.note(0,205,54,.21,.21);
    this.wind(0,420,2800,.29,.23,.046);
    switch(weapon) {
      case '07':
        this.wind(.021,3750,1240,.27,.21,.07,-.4);
        this.note(.046,665,1340,.23,.075,.033,.4);
        break;
      case '08': this.note(.017,540,352,.11,.2,.003,0,'triangle'); break;
      case '09':
        this.bell(.013,1109,.083,-.25);
        this.bell(.051,1480,.068,.25);
        break;
      case '10': this.note(.029,590,1350,.23,.097,.054); break;
      case '11': this.wind(0,1600,220,.43,.27,.08); break;
      case '12': this.note(.03,302,1240,.18,.16); break;
      case '17':
        this.wind(.016,2700,5800,.33,.19,.084);
        this.note(.054,1250,2220,.25,.047,.06);
        break;
      default: this.note(.012,430,840,.22,.052,.052);
    }
    if(ultimate) {
      this.note(0,110,44,.44,.24);
      this.wind(.04,720,4900,.46,.24,.11);
      this.bell(.079,932,.07);
    }
  }

  // Use the persistent weapon ID only, never a refinement or cosmetic stage.
  impact(weapon:string,ultimate:boolean) {
    this.note(0,158,49,.28,.32,.003);
    this.wind(0,2800,275,.19,.33,.002);
    switch(weapon) {
      case '07': // 星翎回环 · a pair of wing beats and a returning silver harmonic
        this.wind(0,4300,870,.29,.29,.042,-.56);
        this.wind(.087,1340,5800,.39,.26,.073,.56);
        this.bell(.026,988,.13,-.3);
        this.bell(.153,1480,.095,.3);
        this.bell(.222,1976,.055);
        break;
      case '08': // 竹灵团团 · hollow bamboo, then rustling leaves
        for(const [i,f] of [370,556,278].entries()) {
          const at=i*.075;
          this.note(at,f*1.07,f,.175,.26,.002,(i-1)*.32,'triangle');
          this.note(at,f*2.45,f*2.4,.101,.125,.002);
          this.wind(at,1610,750,.095,.35,.002);
        }
        this.wind(.084,5300,2870,.48,.135,.109,.24);
        break;
      case '09': // 曜晶裂月 · twin resonances beating against glass fragments
        this.note(0,740,740,.9,.115);
        this.note(.002,746,746,.84,.094);
        for(const [i,f] of [1950,2704,1503,3610,2265].entries()) {
          this.note(i*.038,f,f*.98,.36,.074,.002,i%2?.46:-.46);
        }
        this.wind(.008,6700,2650,.25,.23);
        break;
      case '10': // 啾啾飞航 · eggshell snap, double chirp
        this.wind(.033,5430,1800,.07,.31,.002);
        this.note(.025,420,210,.14,.21);
        for(const [i,f] of [1280,1570].entries()) {
          const at=.072+i*.112;
          this.note(at,f*.68,f*1.24,.115,.117,.038,.18);
          this.note(at+.04,f,f*.64,.092,.083,.01,.18);
        }
        break;
      case '11': // 祥云火炬 · deep ignition, billowing flame and stray embers
        this.note(.015,111,37,.68,.245,.018);
        this.wind(.008,965,115,.89,.46,.046,0,.46);
        this.wind(.046,1720,335,.82,.23,.15,.2);
        for(const [i,at] of [.09,.152,.204,.293,.41,.493,.593].entries()) {
          this.wind(at,3700+210*i,640,.048,.25-i*.022,.001,i%2?.5:-.4);
        }
        break;
      case '12': // 虹糖泡泡 · resonant water drops with a fizzy tail
        for(const [i,f] of [370,588,462,740,988].entries()) {
          this.note(.064*i,f,f*2.57,.132,.19-i*.017,.009,i%2?.45:-.32);
          this.wind(.064*i,3200,1810,.045,.103);
        }
        this.wind(.028,6200,2620,.52,.125,.065);
        break;
      case '17': // 星河飞帚 · brush sweep into a falling trail of star dust
        this.wind(0,870,5550,.44,.34,.101,-.33);
        this.wind(.069,3940,410,.56,.26,.109,.33);
        for(const [i,f] of [2093,1661,1397,1047,831].entries()) {
          this.bell(.047+i*.054,f,.071,.52-i*.26);
        }
        break;
      default:
        this.wind(.008,710,113,.41,.46,.023);
        this.note(.012,380,125,.19,.103,.007,0,'triangle');
    }
    if(ultimate) {
      // A delayed second shock, below the identity of the instrument.
      this.note(.089,95,38,.68,.27,.016);
      this.wind(.097,1420,226,.71,.42,.043);
      this.wind(.14,4210,1930,.51,.108,.11);
    }
  }
}
