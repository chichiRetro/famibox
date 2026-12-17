const clamp=(v,l,h)=>Math.min(h,Math.max(l,v)), noteHz=n=>440*2**((n-69)/12);
function randomSeed(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
// Fast arpeggios (one chord spelled out note by note every frame or two) become
// rolled chords, re-struck every window. Anything that does not repeat a small
// pitch set is left as it was, so scales and melodies are untouched.
function collapse(raw,limit,lead){
 const out=[];let spots=0;
 for(let c=0;c<8;c++){
  const a=raw.filter(n=>n.c===c);
  // The melody voice and the bass (triangle / saw) are never touched: their fast
  // alternations are echoes, trills or octave bass, not spelled-out chords.
  if(c===lead||c===2||c===5){out.push(...a.filter(n=>!n.s));continue}
  for(let i=0;i<a.length;){
   let j=i;
   while(j+1<a.length&&a[j].d<.13&&a[j+1].d<.13&&a[j+1].t-(a[j].t+a[j].d)<.035)j++;
   const run=a.slice(i,j+1),end=run.at(-1).t+run.at(-1).d;let hit=false;
   // Judge each window on its own: harmony moves during a long arpeggio passage.
   for(let w=run[0].t;w<end-.005;w+=.42){
    const part=run.filter(n=>n.t>=w&&n.t<w+.42);if(!part.length)continue;
    const set=[...new Set(part.map(n=>n.n))].sort((x,y)=>x-y),span=set.at(-1)-set[0];
    if(part.length>=6&&set.length>=3&&set.length<=5&&span<=19&&part.length>=set.length*1.5){
     hit=true;const ps=set.slice();
     while(ps.length>limit)ps.splice(ps.length>limit+1?0:1,1);
     const v=Math.max(...part.map(n=>n.v)),d=Math.min(.42,end-w);
     ps.forEach((n,k)=>out.push({c,n,t:part[0].t+k*.017,d,v:v*(k?.86:1),chord:1}))
    }else out.push(...part.filter(n=>!n.s))
   }
   if(hit)spots++;
   i=j+1
  }
 }
 const res=out.sort((x,y)=>x.t-y.t||x.c-y.c);res.spots=spots;return res
}
// Echo: one pulse repeats the other a few frames later, quieter, at the same pitch
// (or an octave). Judged note by note: a note is an echo when the other pulse played
// it 4-24 frames earlier, louder, and that same delay (±1 frame) recurs at least
// 4 times within ±3 s. Songs can change the delay mid-way, so no single delay is assumed.
function echoes(raw){
 const F=1/60,found=new Map();
 for(const [a,b] of [[0,1],[1,0]]){
  const A=raw.filter(n=>n.c===a),B=raw.filter(n=>n.c===b);if(A.length<4||B.length<4)continue;
  const cand=B.map(n=>{const ds=[];for(const x of A){const d=(n.t-x.t)/F;if(d<3.5)break;if(d<=24.5&&(x.n===n.n||Math.abs(x.n-n.n)===12)&&n.v<=x.v*.85)ds.push(Math.round(d))}return ds});
  for(let k=0;k<B.length;k++){
   if(found.has(B[k]))continue;
   for(const d of cand[k]){
    // an echo copies a phrase: the neighbouring note must follow at the same delay too
    const near=m=>m>=0&&m<B.length&&cand[m].some(e=>Math.abs(e-d)<=1);
    if(!near(k-1)&&!near(k+1))continue;
    let c=0;for(let m=0;m<B.length;m++)if(Math.abs(B[m].t-B[k].t)<=3&&cand[m].some(e=>Math.abs(e-d)<=1))c++;
    if(c>=4){found.set(B[k],d);break}
   }
  }
 }
 return found
}
function arrange(raw0,cfg){
 const plain=raw0.filter(n=>!n.s);
 const raw=cfg.arp?collapse(raw0,cfg.style==='sparse'?2:3,cfg.lead!==-1?cfg.lead:arrange(plain,{...cfg,arp:false}).lead):plain;
 // Standard: every Pulse 1 / Pulse 2 / Triangle onset is kept at its original time and voice.
 // The music-box character comes from timbre, register (octave per voice) and per-voice volume.
 // Only "simple" removes notes (echoes, too-close repeats, quiet filler, rubbing neighbours).
 const simple=cfg.style==='sparse';
 const echo=echoes(raw);let echoKept=0,echoCut=0;
 const out=[], rnd=randomSeed(8522), last=new Map();
 const groups=Array.from({length:8},(_,i)=>raw.filter(n=>n.c===i));
 const score=g=>g.reduce((s,n)=>s+(n.chord?.25:1)*(n.c===2||n.c===5?.36:1)*(.38+n.v/22)*Math.min(.4,n.d)*clamp((n.n-30)/39,.13,1.15),0);
 const best=groups.map(score),lead=cfg.lead!==-1&&groups[cfg.lead].length?cfg.lead:best.indexOf(Math.max(...best));
 const shift=groups.map((g,i)=>{
  const mid=g.map(n=>n.n).sort((a,b)=>a-b)[Math.floor(g.length*.5)]||72;
  const target=i===lead?77:i===2||i===5?52:69;
  return Math.abs(target-mid)<=8?0:12*Math.round((target-mid)/12)
 });
 let prev=-5;
 const start=Math.max(0,raw[0].t-.13);
 for(let i=0;i<raw.length;i++){
   const e=raw[i],c=e.c,low=c===2||c===5,isEcho=echo.has(e);
   if(isEcho&&simple){echoCut++;continue}
   const melody=!isEcho&&!e.chord&&c===lead;
   if(simple){
    const gap=e.t-(last.get(c)??-5);
    if(!e.chord&&gap<(melody?.065:low?.2:.25)||(!melody&&e.d<(low?.033:.125)))continue;
    if(!melody&&!low&&e.v<9)continue;
   }
   // an echo copies the other pulse, so it takes that voice's octave and range
   const sc=isEcho&&c<2?1-c:c,asLead=melody||(isEcho&&sc===lead);
   let n=e.n+shift[sc],lo=asLead?59:low?48:54,hi=asLead?95:low?74:87;
   while(n<lo)n+=12;while(n>hi)n-=12;
   n+=cfg.key;
   if(simple){
    let same=null;
    for(let z=out.length-1;z>=0;z--){const q=out[z];if(q.t<e.t-start-.13)break;if(q.n===n&&Math.abs(q.t-e.t+start)<.096){same=q;break}}
    if(same){if(melody&&!same.melody)out.splice(out.indexOf(same),1);else continue}
   }
   // Exact original timing: one constant offset for every voice, no jitter.
   const t=Math.max(.008,e.t-start+.012);
   const base=isEcho?.26:melody?.84:low?.48:.40;if(isEcho)echoKept++;
   const accent=melody&&(e.t-prev>.43)?1.065:1;
   const v=clamp(base*(.7+.3*Math.sqrt(e.v/15))*(.97+rnd()*.05)*accent,.09,.99);
   out.push({n,t,v,d:Math.max(.03,e.d),melody,low,c,echo:isEcho,chord:!!e.chord,src:e.t});
   last.set(c,e.t);if(melody)prev=e.t;
 }
 out.sort((a,b)=>a.t-b.t);
 let clean=0;
 if(simple)for(let i=0;i<out.length;i++){
  const e=out[i];if(e.melody||e.drop)continue;
  for(let j=i-1;j>=0&&out[j].t>e.t-.12;j--){
   const q=out[j];if(q.drop)continue;const dt=e.t-q.t,iv=Math.abs(e.n-q.n);
   if(iv===0&&dt<.10){e.drop=1;break}
   if(q.melody&&dt<.03&&(iv===1||iv===2)){if(e.n-12>=48)e.n-=12;else{e.drop=1;break}}
   if(dt<.03&&e.n<67&&q.n<67&&iv>0&&iv<5){e.drop=1;break}
  }
  if(!e.drop)for(let j=i+1;j<out.length&&out[j].t<e.t+.03;j++){
   const q=out[j];if(q.melody&&(Math.abs(e.n-q.n)===1||Math.abs(e.n-q.n)===2)){if(e.n-12>=48)e.n-=12;else e.drop=1;break}
  }
  if(e.drop)clean++
 }
 const res=out.filter(e=>!e.drop);res.lead=lead;res.clean=clean;res.spots=raw.spots||0;res.echo=[echoKept,echoCut];return res
}
const roots=Object.keys(BANK).map(Number), closest=(k,arr)=>arr.reduce((a,b)=>Math.abs(b-k)<Math.abs(a-k)?b:a);
const unpack=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
let buffers,ctx,live;
function arm(){
 if(!ctx){
  ctx=new AudioContext({sampleRate:48000,latencyHint:'playback'});
  buffers=Promise.all(roots.map(async k=>[k,await ctx.decodeAudioData(unpack(BANK[k]).buffer)])).then(x=>Object.fromEntries(x));
 }
 if(ctx.state!=='running')ctx.resume().catch(()=>{});
 return buffers
}
function room(c){
 let rnd=randomSeed(1277), b=c.createBuffer(2,c.sampleRate*2.65,c.sampleRate);
 for(let i=0;i<2;i++){
  let a=b.getChannelData(i), lp=0,slow=0;
  for(let j=0;j<a.length;j++){
    let t=j/c.sampleRate-.017-i*.001;
    if(t<=0)continue;
    lp+=.49*((rnd()*2-1)-lp);slow+=.026*(lp-slow);
    a[j]=(lp-slow)*Math.min(t*30,1)*Math.exp(-t*2.7)
  }
  // Early reflections are smeared over ~6 ms of soft noise instead of single-sample taps,
  // and nothing after 30 ms: discrete late taps (58 / 87 ms) were heard as a second strike.
  for(const [j,v] of [[.011,.020],[.017,.016],[.024,.012]]){
   const at=Math.round(j*c.sampleRate),n=Math.round(.006*c.sampleRate);
   for(let q=0;q<n;q++)a[at+q]+=v*(rnd()*2-1)*Math.exp(-q/(n/3))
  }
 }
 return b
}
class Stage{
 constructor(c,bank,config){
   this.c=c;this.bank=bank;this.nodes=new Set();this.held=new Map();
   const gain=()=>c.createGain();
   this.dry=gain();this.tone=c.createBiquadFilter();this.tone.type='lowpass';this.tone.Q.value=-.9;
   const reverb=c.createConvolver();reverb.buffer=room(c);
   this.wet=gain();this.master=gain();this.bus=gain();
   const cut=c.createBiquadFilter();cut.type='highpass';cut.frequency.value=95;cut.Q.value=.25;
   const limit=c.createDynamicsCompressor();Object.assign(this,{limit});
   limit.threshold.value=-11;limit.knee.value=8;limit.ratio.value=6;limit.attack.value=.002;limit.release.value=.19;
   this.dry.connect(cut).connect(this.tone).connect(this.bus);
   this.tone.connect(reverb).connect(this.wet).connect(this.bus);
   this.bus.connect(limit).connect(this.master).connect(c.destination);this.update(config,true)
 }
 update(o,init=false){
   this.o={...o};const t=this.c.currentTime;
   const param=(p,v)=>init?p.value=v:p.setTargetAtTime(v,t,.025);
   param(this.master.gain,o.volume*1.04);param(this.wet.gain,o.room*1.45);
   param(this.tone.frequency,[5500,10200,15800][o.timbre]);
   param(this.dry.gain,[1.02,1,.96][o.timbre])
 }
 strike(e,t){
   const c=this.c,o=this.o,k=closest(e.n,roots),s=c.createBufferSource(),a=c.createGain(),p=c.createStereoPanner();
   const v=e.v*(e.melody?1:o.back),r=Math.sin(e.n*191+e.t*412);
   const detune=.85*r+Math.sin(e.n*19)*1.1;
   s.buffer=this.bank[k];s.playbackRate.value=2**((e.n-k+detune/100)/12);
   p.pan.value=clamp((e.n-72)*.014+r*.028,-.4,.4);
   let prev=this.held.get(e.n);
   if(prev&&prev.t<t){prev.g.gain.setTargetAtTime(.0001,t,.029)}
   a.gain.setValueAtTime(.001,t);a.gain.linearRampToValueAtTime(v,t+[.0036,.0013,.00048][o.timbre]);
   if(o.timbre===2)a.gain.setTargetAtTime(v*.80,t+.04,.13);
   const node={s,g:a,t};this.held.set(e.n,node);this.nodes.add(node);
   s.onended=()=>{this.nodes.delete(node);if(this.held.get(e.n)===node)this.held.delete(e.n);s.disconnect();p.disconnect();a.disconnect()};
   s.connect(a).connect(p).connect(this.dry);s.start(t)
 }
 clear(futureOnly=false){
  const t=this.c.currentTime;
  for(const n of this.nodes){
    if(n.t>t){n.s.stop(t);this.nodes.delete(n)}
    else if(!futureOnly){n.g.gain.cancelScheduledValues(t);n.g.gain.setTargetAtTime(.00001,t,.014);n.s.stop(t+.09)}
  }
  if(!futureOnly)this.held.clear()
 }
}
let cursor=0,offset=0,anchor=0,playing=false,notes=[],seconds=0,raw=[],timer,pace=1;
const at=()=>clamp(offset+(playing?(ctx.currentTime-anchor)*pace:0),0,seconds);
function restart(t){
 offset=clamp(t,0,seconds);anchor=ctx.currentTime;
 cursor=notes.findIndex(x=>x.t>=offset-.001);if(cursor<0)cursor=notes.length;
 if(playing)pump()
}
function pump(){
 const head=at(),time=ctx.currentTime;
 if(head>=seconds){pause();offset=seconds;ended();return}
 while(cursor<notes.length&&notes[cursor].t<=head+.33*pace){
  const e=notes[cursor++];
  if(e.t>=head-.085)live.strike(e,Math.max(time+.002,anchor+(e.t-offset)/pace))
 }
}
async function sound(){
 const bank=await arm();
 if(!live)live=new Stage(ctx,bank,cfg);
 live.update(cfg)
}
function run(){
 if(!notes.length||playing)return;
 playing=true;pace=cfg.rate;
 restart(offset>=seconds-.015?0:offset);timer=setInterval(pump,33);sync()
}
function pause(){
 offset=at();playing=false;clearInterval(timer);live?.clear();sync()
}
function seek(t){if(!ctx)return;live?.clear();restart(t)}
function setRate(n){
 const pos=at();cfg.rate=pace=n;saveSettings();
 if(playing){live.clear(true);restart(pos)}
}
async function bounce(seq,secs,opt){
 const bank=await arm(),sr=48000,len=Math.ceil((secs/opt.rate+2)*sr);
 const c=new OfflineAudioContext(2,len,sr),stage=new Stage(c,bank,{...opt,volume:.85});
 for(const e of seq)stage.strike(e,.04+e.t/opt.rate);
 const result=await c.startRendering(), a=result.getChannelData(0), b=result.getChannelData(1);
 const ab=new ArrayBuffer(44+len*4),v=new DataView(ab);
 const ascii=(i,s)=>[...s].forEach((x,j)=>v.setUint8(i+j,x.charCodeAt(0)));
 const num=(i,n)=>v.setUint32(i,n,true);
 ascii(0,'RIFF');num(4,ab.byteLength-8);ascii(8,'WAVEfmt ');num(16,16);num(20,131073);num(24,sr);num(28,4*sr);num(32,1048580);ascii(36,'data');num(40,len*4);
 let peak=.0001;
 for(let j=0;j<len;j++)peak=Math.max(peak,Math.abs(a[j]),Math.abs(b[j]));
 const mult=Math.min(2.6,.88/peak)*32767;
 for(let j=0;j<len;j++){
   const f=mult*Math.min(1,(len-j)/12000);
   v.setInt16(44+4*j,a[j]*f,true);v.setInt16(46+4*j,b[j]*f,true)
 }
 return new Blob([ab],{type:'audio/wav'})
}
function midi(seq,opt){
 const bytes=[],vlq=n=>{let a=[n&127];while((n>>=7))a.unshift((n&127)|128);return a};
 const es=[],ends=new Map();
 for(const e of seq){
  const t=Math.round(e.t*960/opt.rate),d=Math.max(1,Math.round(e.d*960/opt.rate)),last=ends.get(e.n);
  if(last&&last[0]>t)last[0]=t;
  const end=[t+d,128,e.n,0];
  es.push([t,144,e.n,clamp(Math.round(e.v*(e.melody?1:opt.back)*127),1,127)],end);ends.set(e.n,end)
 }
 es.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);bytes.push(0,255,81,3,7,161,32,0,192,10);
 let prev=0;for(const [t,...m] of es){bytes.push(...vlq(t-prev),...m);prev=t}bytes.push(0,255,47,0);
 return new Blob([Uint8Array.from([77,84,104,100,0,0,0,6,0,0,0,1,1,224,77,84,114,107,bytes.length>>>24,(bytes.length>>>16)&255,(bytes.length>>>8)&255,bytes.length&255,...bytes])],{type:'audio/midi'})
}
