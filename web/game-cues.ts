// Milliseconds from the start of the farm animation. The canvas and audio
// clock share these beats even when a frame is missed.
export const gachaTiming={eject:725,step:44,open:1620,end:2160};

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
  private lastBlast=-1;
  private lastRumble=-1;
  private oneshots=new Set<AudioScheduledSourceNode>();
  constructor(private ctx:BaseAudioContext,private fx:AudioNode,private alerts:AudioNode) {
    this.noise=whiteNoise(ctx);
  }

  stop() {
    this.charge(null);
    this.lastBlast=this.lastRumble=-1;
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

  // Only cancel notes scheduled by this animation. A skip can coincide with
  // a button tap or a notification that should still be heard.
  private sequence(schedule:()=>void) {
    const existing=new Set(this.oneshots);
    schedule();
    const sounds=Array.from(this.oneshots).filter(s=>!existing.has(s));
    return ()=>{
      for(const sound of sounds) if(this.oneshots.delete(sound)) sound.stop();
    };
  }

  gacha(count:number,short=false) {
    return this.sequence(()=>{
      // An accelerating ratchet with hollow plastic knocks inside the dome.
      const ticks=short ? [0,.056] : [0,.127,.235,.327,.409,.481,.547,.606,.661];
      for(const [i,t] of ticks.entries()) {
        const p=i%2?-.19:-.42, f=410+(i*137)%243;
        this.wind(t,3550,830,.054,.22,.002,p);
        this.note(t,f*1.25,f,.087,.137,.002,p,'triangle');
        this.note(t+.017,243+i*7,164,.076,.097,.002,p+.13);
      }
      if(!short) {
        // One spring release. Ten capsules follow it in a single run.
        this.note(.69,248,73,.29,.24,.006,-.3);
        this.wind(.7,490,3400,.54,.19,.14,-.2);
        for(let i=0;i<count;i++) {
          const t=(gachaTiming.eject+i*gachaTiming.step)/1000;
          const f=310+(i%5)*41+Math.floor(i/5)*121, pan=-.25+i*.065;
          this.note(t,f,f*2.6,.192,count===1?.19:.105,.01,pan);
          this.wind(t,1520,520,.093,.19,.002,pan,2);
        }
        this.note(1.4,477,188,.134,.17,.003,.3,'triangle');
        this.note(1.465,651,306,.109,.11,.002,.3);
      }
      // The short cue goes straight from turning the knob to the shell pop.
      const pop=short?.13:gachaTiming.open/1000;
      this.wind(pop,5170,1610,.14,.27,.003,.2);
      this.note(pop,680,153,.163,.185,.002,.2);
      for(const [i,f] of [783.99,1174.66,1567.98].entries()) {
        const t=pop+.028+i*.065;
        this.note(t,f,f,.364,.122,.004,.28-i*.23);
        this.note(t,f*2.65,f*2.62,.132,.03,.002,.28-i*.23);
      }
    });
  }

  levelUp() {
    return this.sequence(()=>{
      // Pick up the crest on a rising run, then open out into D6/9. The
      // upper chimes answer left and right as the stars leave the wings.
      this.wind(0,450,5250,.57,.21,.28,0,1.3);
      for(const [i,f] of [440,587.33,739.99,880,1174.66].entries()) {
        const t=i*.078, p=i*.14-.28;
        this.note(t,f,f,.31,.128,.009,p,'triangle');
        this.note(t,f*2,f*2,.19,.042,.005,-p);
      }
      this.wind(.395,6150,1770,.74,.17,.014);
      this.note(.395,176,77,.64,.228);
      for(const [i,f] of [293.66,440,587.33,739.99,987.77,1318.51].entries()) {
        this.note(.4+i*.011,f*.998,f,1.62,.106,.047,(i-2.5)*.14,'triangle');
      }
      this.bell(.41,1174.66,.13);
      for(const [i,f] of [1479.98,1760,2349.32,1975.53,2349.32].entries()) {
        this.bell(.58+i*.123,f,.073-i*.006,i%2?.46:-.46);
      }
    });
  }

  // One activation sting per 1.55 s finisher intro, before any weapon wave.
  ultimate() {
    this.note(0,152,48,.37,.31);
    this.wind(0,3300,150,.35,.32);
    this.wind(.05,320,5500,.77,.38,.28,-.18,1.6);
    this.note(.065,105,840,.76,.15,.33,.16,'triangle');
    for(const [i,hz] of [220,330,440,659,880].entries()) {
      this.note(.16+i*.089,hz*.87,hz,.34,.093,.042,i%2?.29:-.29,'triangle');
    }
    this.note(.62,186,51,.72,.29);
    this.wind(.62,5900,340,.64,.25);
    this.bell(.63,1320,.1,.18);
    this.bell(.69,1760,.08,-.18);
  }

  // A short brass-like pickup into a sustained major chord. Let the sparkles
  // decay before the victory screen gives way to the cards.
  victory() {
    this.wind(0,1100,7000,.25,.18,.1);
    for(const [i,f] of [392,523.25,659.26,784].entries()) {
      const t=.045+i*.116;
      this.note(t,f,f,.26,.17,.018,.14,'triangle');
      this.note(t,.5*f,.5*f,.276,.112,.01,-.2);
    }
    this.wind(.52,6600,3200,.87,.23);
    this.note(.52,147,65,.8,.32);
    for(const [i,f] of [261.63,392,523.25,659.26,1046.5].entries()) {
      this.note(.52,f*.996,f,1.53,.135,.08,(i-2)*.17,'triangle');
    }
    for(const [i,f] of [1046.5,1318.5,1568,2093,2637,2093].entries()) {
      this.bell(.6+i*.122,f,.078,i%2?.43:-.43);
    }
  }

  // Location cues run on the effects bus, independent of music volume.
  // They leave pauses for footsteps, shots and the turn clock.
  field(mapId:string) {
    const chimes=(tones:number[],step:number,amp=.053)=>{
      tones.forEach((f,i)=>this.bell(i*step,f,amp,i%2?.44:-.44));
    };
    const air=(low:number,high:number,gain=.072)=>{
      this.wind(0,low,high,.98,gain,.38,-.39);
      this.wind(.66,high,low,.96,gain*.85,.29,.39);
    };
    switch (mapId) {
      case '01': // suspended chains
        air(245,1230);
        for(const i of [0,.077,.184,.297]) {
          this.wind(.2+i,3600,1290,.089,.13,.003);
          this.note(.205+i,940+i*800,940+i*800,.15,.039);
        }
        break;
      case '02': // sails sweeping the wheat
        for(const t of [0,.5,1]) this.wind(t,340,1640,.53,.096,.19,(t-.5)*.86);
        this.note(.71,1450,2390,.156,.036,.016,.4);
        this.note(.922,2010,1470,.18,.03,.021,.46);
        break;
      case '03': // departing tram
        this.wind(.12,4150,1330,.94,.088,.13);
        this.note(0,450,460,.8,.053,.093,-.42,'triangle');
        this.note(.061,559,574,.68,.042,.084,-.36);
        break;
      case '04': air(2280,540,.142); chimes([1568,1976],.531,.026); break;
      case '05': chimes([523,1046,1046,523],.184,.048); break;
      case '06':
        for(let i=0;i<5;i++) this.note(i*.23,i%2?911:664,440,.073,.094,.003,i%2?.32:-.32,'triangle');
        break;
      case '07':
        for(const [i,hz] of [260,390,521].entries()) this.note(i*.21,hz,hz*2,.49,.038,.117,(i-1)*.5);
        break;
      case '08':
        air(1350,2920,.048);
        for(const t of [0,.13,.6,.72]) this.note(t,2340,1420,.11,.033,.025,t-.37);
        break;
      case '09':
        for(const [i,hz] of [411,633,527,708,633].entries()) this.note(i*.106,hz,hz*2.3,.135,.049,.023,i%2?-.43:.36);
        break;
      case '10':
        air(5440,2140,.074);
        this.wind(.2,330,970,.79,.116,.31,.2,2.2);
        break;
      case '11':
        air(390,1875,.111);
        this.note(.18,644,1210,.28,.054,.111,-.2);
        this.note(.42,1210,551,.46,.048,.08,-.31);
        break;
      case '12':
        air(509,169,.097);
        this.note(0,776,793,.86,.043,.061,-.38);
        this.note(.54,769,794,.93,.024,.107,.39);
        break;
      case '13':
        for(const [i,hz] of [588,882,588].entries()) {
          this.note(i*.241,hz,hz*.92,.139,.076,.005,(i-1)*.45,'triangle');
          this.wind(i*.241,1950,1370,.084,.094,.004);
        }
        break;
      case '14':
        for(const hz of [293.66,294.7,440,738]) this.note(0,hz,hz,1.93,.048,.025,.12);
        this.bell(0,587,.043);
        break;
      case '15': chimes([1976,1568,1175,1479],.122,.041); this.wind(0,4300,1440,.346,.097); break;
      case '16': chimes([587,880,988,1175,880],.092); break;
      case '17':
        for(const t of [0,.127,.4,.527,.8,.927]) {
          this.wind(t,2050,360,.122,.125);
          this.note(t,202,159,.095,.092,.004,t-.47);
        }
        this.wind(.6,1910,670,.734,.112,.15);
        break;
      case '18':
        this.wind(0,7190,240,.16,.137);
        this.wind(.142,630,96,.971,.27,.016);
        this.note(.169,113,39,.822,.139);
        break;
      case '19':
        for(const t of [0,.182,.333]) this.wind(t,2190,7310,.231,.088,.065,.3-t);
        chimes([659,987,1319],.23,.034);
        break;
      case '20':
        for(const t of [0,.092,.184]) this.note(t,318,52,.91,.063,.18,-.41+t*5,'triangle');
        air(1340,247);
        break;
      case '22': // bees among the flowers
        this.note(.1,225,318,.49,.033,.12,-.35,'triangle');
        this.note(.51,318,214,.71,.032,.11,.27,'triangle');
        chimes([1760,2217],.36,.022);
        break;
      case '23': // distant whale call
        air(192,501,.054);
        this.note(.13,182,335,.86,.06,.32,-.44);
        this.note(.87,335,143,1.18,.044,.09,.16);
        break;
      case '24': // buckets tipping into the stream
        for(const t of [0,.38,.76,1.14]) {
          this.wind(t,4700,790,.29,.085,.073,.28-t*.39);
          this.note(t,138,92,.122,.057,.014,.22,'triangle');
        }
        break;
      case '25':
        for(const t of [0,.29,.45,.79]) {
          this.note(t,214,67,.42,.12,.005,.14-t*.43);
          this.wind(t,1830,361,.084,.103,.005);
        }
        break;
      case '26': air(553,1280,.061); chimes([880,1175,1319,1760],.186,.032); break;
      case '27':
        air(582,2120,.095);
        for(let i=0;i<7;i++) this.wind(.14*i,126,485,.156,.109,.052,i*.1-.3);
        break;
      case '28':
        this.wind(0,119,377,1.76,.13,.19);
        for(const t of [.1,.22,.75,1.27]) this.wind(t,7231,1790,.09,.079,.009,t*.44-.25);
        break;
      case '29': chimes([440,659,880,1109,1319,1760],.112,.036); break;
      case '30':
        for(const [i,hz] of [328,619,452,1086,925].entries())
          this.note(i*.15,hz,hz*1.83,.114,.062,.028,i*.18-.4);
        break;
      case '31':
        air(1620,6170,.043);
        this.note(.35,1740,2349,.18,.037,.025,-.36);
        this.note(.56,2349,1810,.272,.031,.02,-.22);
        chimes([740,988],.74,.023);
        break;
      case '32': // Tuscan campanile
        for(const t of [0,.68]) for(const hz of [330,664,983]) this.note(t,hz,hz*.998,1.28,.043,.009,.3-t);
        break;
      case '33': // canyon echo
        air(163,630,.098);
        for(const t of [0,.39,.78]) this.note(t,376,286,.32,.07/(1+t*5),.046,t-.45,'triangle');
        break;
      case '34': air(1851,4510,.05); chimes([1480,2217,2794,1865],.153,.027); break;
      case '35':
        air(640,1430,.058);
        for(const t of [.06,.16,.74]) this.note(t,1800,2640,.076,.025,.02,-.35+t);
        chimes([587,880],.46,.027);
        break;
      case '36':
        for(const t of [0,.22,.55,.77]) {
          this.wind(t,3720,1150,.082,.067,.005,t-.47);
          this.note(t,682,340,.12,.035,.015,t-.47);
        }
        break;
      case '21': // sleigh bells over the snow
        for(const t of [0,.227,.34,.45,.68,.91,1.02]) {
          for(const hz of [2286,2921,3664,4119,5019]) {
            this.note(t,hz,hz*.999,.228,.019,.005,t-.53);
          }
          this.wind(t,6600,3600,.064,.071,.006,t-.53);
        }
        break;
    }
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
      case '19':
        this.wind(.012,950,3850,.27,.11,.037);
        this.note(.018,735,1470,.24,.095,.024);
        break;
      case '18':
        this.note(.008,468,321,.14,.12,.003,0,'triangle');
        this.wind(.028,690,1730,.37,.18,.063);
        this.note(.078,963,1190,.15,.045,.013);
        break;
      default: this.note(.012,430,840,.22,.052,.052);
    }
    if(ultimate) {
      this.note(0,110,44,.44,.24);
      this.wind(.04,720,4900,.46,.24,.11);
      this.bell(.079,932,.07);
    }
  }

  // A sharp crack and midrange punch carry on phone speakers. Nearby fork
  // hits share the much longer bass drop and stereo roll of debris.
  private nuclearBlast() {
    const now=this.ctx.currentTime;
    if(now-this.lastBlast<.045) return;
    this.lastBlast=now;
    const overlap=now-this.lastRumble<.37;
    this.wind(0,4200,270,.23,overlap?.23:.38,.002,0,.55);
    this.note(0,212,49,.165,overlap?.16:.26,.002,0,'triangle');
    if(overlap) return;
    this.lastRumble=now;
    this.note(.012,92,32,.88,.31,.022);
    this.wind(.015,830,84,.94,.54,.046,-.18,.41);
    this.wind(.085,1650,127,.88,.34,.087,.36,.55);
    this.note(.14,68,29,1.08,.18,.036);
    this.wind(.16,462,69,.97,.41,.075,.13,.42);
    for(const [i,delay] of [.107,.172,.29,.44,.61].entries()) {
      this.wind(delay,3900-i*320,480,.085,.16-i*.019,.003,i%2?.55:-.5);
    }
  }

  // Use the persistent weapon ID only, never a refinement or cosmetic stage.
  impact(weapon:string,ultimate:boolean,nuke=false) {
    if(nuke) return this.nuclearBlast();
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
      case '19':
        this.wind(.01,2100,132,.39,.26,.006);
        this.note(.012,165,73,.37,.14,.008,0,'triangle');
        for(const side of [-1,1]) this.note(.083,1160+side*19,1110,.56,.063,.014,side*.49);
        break;
      case '18': // 窑火金砖 · clay striking stone, followed by scattering chips
        this.note(0,187,68,.39,.22,.003,0,'triangle');
        this.wind(.009,1280,157,.28,.32,.002);
        for(const [i,hz] of [1190,889,1642,736].entries()) {
          const t=.038+i*i*.026;
          this.note(t,hz,hz*.96,.124,.078-i*.011,.002,i%2?.41:-.45);
          this.wind(t,4190,1230,.052,.106,.002);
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
