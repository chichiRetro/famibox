// Inspect the APU after each video frame. Hardware envelopes, gates and length
// counters matter even when there is no register write on a given frame.
function scan(bytes,track,sec,probe=false){
 const hz=6000, cpu=(bytes[122]&3)===1?1662607:1789773;
 const m=new NSF(bytes,{sampleRate:hz,oversample:1,maxCallCycles:130000});
 if(!(m.info.playHz>=15&&m.info.playHz<=400))throw Error('NSF の再生周期が範囲外です');
 const add=bytes[123],regs=new Uint8Array(65536),write=m.machine.write.bind(m.machine);
 const on=new Array(8).fill(0),changes=[0,0,0];
 m.machine.write=(a,v)=>{
   if((a===0x4003||a===0x4007||a===0x400b))changes[(a-0x4003)>>2]++;
   if(a>=0x5000&&a<0xb003)regs[a]=v;
   write(a,v)
 };
 m.start(track);
 const out=[],tick=1/m.info.playHz, frame=new Float32Array(Math.ceil(hz*tick)+2);
 let quiet=0;
 function release(c,t){
   const a=on[c]; if(!a)return;
   // Notes shorter than two frames are kept but tagged: only the chord option reads them.
   a.d=t-a.t;if(a.d>=.014&&a.n>=28&&a.n<=107){if(a.d<.032)a.s=1;out.push(a)}
   on[c]=null
 }
 function collect(c,t,f,v){
   let p=f?69+12*Math.log2(f/440):0,a=on[c];
   if(!v||p<27||p>108)return release(c,t);
   let n=Math.round(p);
   // Hysteresis holds the centre pitch of a vibrato.
   if(a&&Math.abs(p-a.n)<.72)n=a.n;
   const accent=a&&t-a.t>.098&&v>=a.prev+4;
   const retrig=a&&changes[c]&&t-a.hit>.085&&t-a.t>.12&&v>=a.prev;
   if(a&&a.n===n&&!accent&&!retrig){
     if(changes[c])a.hit=t;
     a.prev=v;a.v=Math.max(a.v,v);return
   }
   release(c,t);on[c]={t,n,v,prev:v,c,hit:t}
 }
 let t=0;
 for(let i=0;i<Math.ceil(sec/tick);i++){
   changes.fill(0);
   m.render(frame.subarray(0,Math.round((i+1)*hz*tick)-m.now));
   if(m.cpu.jammed)throw Error('この NSF の命令は解析できません');
   const s=m.apu.snapshot();t=i*tick;
   for(let c=0;c<3;c++){
    const a=c<2?s.pulse[c]:s.triangle;
    const ok=a.enabled&&a.length&&(c===2?a.linear&&a.period>=2:!a.muted&&a.period>=8);
    collect(c,t,cpu/(c===2?32:16)/(1+a.period),ok?(c===2?11:a.level):0)
   }
   if(add&1)for(let j=0;j<3;j++){
    const a=0x9000+4096*j,p=(regs[a+2]&15)*256+regs[a+1],amp=j===2?(regs[a]&63)/4:regs[a]&15;
    collect(3+j,t,cpu/(j===2?14:16)/(p+1),regs[a+2]&128?amp:0)
   }
   if(add&8)for(let j=0;j<2;j++){
    const a=0x5000+4*j,p=(regs[a+3]&7)*256+regs[a+2];
    collect(6+j,t,cpu/16/(p+1),regs[0x5015]&(1<<j)?regs[a]&15:0)
   }
   if(on.some(Boolean))quiet=0;else quiet+=tick;
   if(!probe&&quiet>(out.length?5:12))break
 }
 for(let c=0;c<8;c++)release(c,Math.min(t+tick,sec));
 out.sort((a,b)=>a.t-b.t||a.c-b.c);
 // Remove frame-length pitch bends and rapid two-note vibrato, voice by voice.
 const cleaned=[];
 for(let c=0;c<8;c++){
   const a=out.filter(n=>n.c===c&&!n.s),u=[];
   for(let i=0;i<a.length;i++){
    let n=a[i],p=u.at(-1),q=a[i+1];
    if(p&&q&&n.d<.088&&Math.abs(p.n-n.n)<=1&&p.n===q.n&&q.t-p.t-p.d<.11){
      p.d=q.t+q.d-p.t;i++;continue
    }
    if(n.d<.047&&p&&q&&Math.abs(q.n-n.n)<=2)continue;
    u.push(n)
   }
   cleaned.push(...u,...out.filter(n=>n.c===c&&n.s))
 }
 return cleaned.sort((a,b)=>a.t-b.t||a.c-b.c)
}
function score(a){
 const notes=a.filter(x=>x.d>.055&&x.n>=42&&x.n<100);
 const variety=new Set(notes.map(x=>x.n)).size;
 const voices=new Set(notes.map(x=>x.c)).size;
 const sound=notes.reduce((n,x)=>n+Math.min(.5,x.d),0);
 return variety<3?variety*.3:Math.min(12,variety)+Math.min(16,sound)*1.25+voices*1.5+Math.min(notes.length,32)*.16
}
self.onmessage=({data:{bytes,track,limit}})=>{
 try{
   let choice=track, ranked=[];
   if(!track){
     const first=bytes[7]||1,count=bytes[6],order=[first,...Array.from({length:Math.min(count,20)},(_,i)=>i+1).filter(i=>i!==first)];
     let best=-1;
     for(const j of order){
       let a=[];try{a=scan(bytes,j,9,true)}catch{}
       const v=score(a);ranked.push([j,Math.round(v)]);
       if(v>best){choice=j;best=v}
       if((j===first&&v>=15)||v>=42||(ranked.length>=6&&best>=27))break
     }
   }
   const raw=scan(bytes,choice,limit);
   if(!raw.some(n=>!n.s))throw Error('音程を読み取れないトラックです。別の曲を選んでください。');
   const end=raw.reduce((t,n)=>Math.max(t,n.t+Math.min(n.d,3)),0);
   self.postMessage({raw,choice,ranked,seconds:Math.min(limit,end+1.8)})
 }catch(e){self.postMessage({error:e.message})}
};

