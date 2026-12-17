const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,rnd=randomSeed(87);
const sparks=Array.from({length:69},()=>[rnd(),rnd(),rnd()*9,.45+rnd()*1.05]);
function canvas(id){
 const c=$(id),r=Math.min(window.devicePixelRatio||1,2),w=c.clientWidth,h=c.clientHeight;
 if(c.width!==Math.round(w*r)||c.height!==Math.round(h*r)){c.width=Math.round(w*r);c.height=Math.round(h*r)}
 const g=c.getContext('2d');g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,w,h);return {g,w,h}
}
let starTime=-200,frameAt=0;
function frame(now){
 requestAnimationFrame(frame);
 if(now-frameAt<(playing?16:100))return;frameAt=now;
 const t=at();
 if(!dragging){$('seek').max=seconds||1;range($('seek'),t);$('position').textContent=clock(t/cfg.rate)}
 $('end').textContent=clock(seconds/cfg.rate);
 if(now-starTime>46&&!reduce){
  const {g,w,h}=canvas('stars');starTime=now;g.fillStyle='#f8d878';
  for(const [x,y,a,s] of sparks){
   g.globalAlpha=Math.round(4*(.52+.37*Math.sin(now*.001+a))*(1-y*.5))/4;
   const q=s>1.1?3:2;g.fillRect(Math.round((x*w+Math.cos(now*.00017+a)*11)/q)*q,Math.round((y*h+12*Math.sin(now*.00028+a))/q)*q,q,q)
  }
 }
 if(!document.body.classList.contains('focus'))return;
 const {g,w,h}=canvas('roll'),margin=w*.052,lane=(w-2*margin)/51;
 const baseline=h*.73;
 let on=new Map();
 for(const e of notes){
  if(e.t<t-.82||e.n<47||e.n>97)continue;
  if(e.t>t+5)break;
  const x=margin+lane*(e.n-47+.5),y=baseline-(e.t-t)*baseline/5;
  if(e.t<=t){on.set(e.n,Math.exp(-(t-e.t)*6));continue}
  g.globalAlpha=clamp(y/60,0,1)*e.v;g.fillStyle=e.melody?'#f8b800':'#3cbcfc';
  g.fillRect(Math.round(x-lane*.22),Math.round(y/4)*4-4,Math.max(4,Math.round(lane*.44)),Math.round(clamp(e.d*18,4,16)/4)*4)
 }
 g.globalAlpha=1;g.shadowBlur=0;
 const gold=g.createLinearGradient(0,baseline,0,h);
 for(const [p,c] of [[0,'#fcfcfc'],[.09,'#bcbcbc'],[.5,'#7c7c7c'],[.72,'#bcbcbc'],[1,'#7c7c7c']])gold.addColorStop(p,c);
 for(let i=0;i<51;i++){
  const key=i+47,x=margin+i*lane,v=on.get(key)||0;
  g.fillStyle='#ffffff0b';g.fillRect(Math.round(x),0,2,baseline);
  if(v>.01){g.globalAlpha=v;g.fillStyle='#f8b800';const r=Math.round(4+v*4);g.fillRect(Math.round(x+lane/2-r),baseline-r,r*2,r*2)}
  g.shadowBlur=0;g.fillStyle=gold;g.globalAlpha=.62+.36*v;const y=baseline+v*4;
  g.fillRect(Math.round(x+1),Math.round(y),Math.round(lane-2),Math.round(h*.23));
  g.fillStyle='#a81000';g.fillRect(Math.round(x+lane/2-2),Math.round(y+h*.176),4,4)
 }
 g.globalAlpha=1
}
start();

