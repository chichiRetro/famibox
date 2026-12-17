const defaults={rate:.82,volume:.70,room:.36,back:.78,key:0,timbre:1,lead:-1,style:'balanced',arp:false,echo:true,limit:90,online:true,autoplay:true,repeat:false,shuffle:false,sort:'new',side:'track',fmt:'wav'};
const cfg={...defaults};
try{Object.assign(cfg,JSON.parse(localStorage.getItem('lunelle3')||'{}'))}catch{}
// 2.0 kept demo switches and demo favourites here; user albums, covers and hearts live in IndexedDB and stay.
for(const k of ['demo','stars','view'])delete cfg[k];
if(cfg.style!=='sparse')cfg.style='balanced';
if(/^studio\d/.test(cfg.current||''))delete cfg.current;
function saveSettings(){try{localStorage.setItem('lunelle3',JSON.stringify(cfg))}catch{}}
let rows=[],current=null,favOnly=false,visible=[],pageSize=80,track=1,busy=false,working=false,err='',job=0,worker,timeout,dragging=false,reported=[],lastVolume=.7;
let messageTimer;
const byId=id=>rows.find(o=>o.id===id);
const num=n=>(''+n).padStart(2,'0'),clock=t=>Math.floor(t/60)+':'+num(Math.floor(t%60));
const timeText=o=>[o.author||o.year,o.count+' 曲'].filter(Boolean).join('　·　');
const tname=(o,i)=>o?.names?.[i]||'';
const trackName=()=>current?num(track)+'　'+(tname(current,track)||'/ '+num(current.count)):'';
const localAlbums=()=>rows;
const CHANNELS=['矩形波 1','矩形波 2','三角波','VRC6 矩形 1','VRC6 矩形 2','VRC6 ノコギリ','MMC5 矩形 1','MMC5 矩形 2'];
const VOICES=['木の響き','クラシック','クリスタル'];
function toast(str,ms=3700){clearTimeout(messageTimer);$('toast').textContent=str;$('toast').hidden=!str;if(str&&ms)messageTimer=setTimeout(()=>$('toast').hidden=true,ms)}
function range(el,val){el.value=val;el.style.setProperty('--v',100*(el.value-el.min)/(el.max-el.min)+'%')}
function panel(id,title){
 $('dialogTitle').textContent=title;
 for(const p of $('panels').children)p.classList.toggle('open',p.id===id+'Panel');
 if(!$('dialog').open)$('dialog').showModal();
 $('dialog').scrollTop=0
}
function closePanel(){$('dialog').close()}
$('close').onclick=closePanel;
$('dialog').onclick=e=>{if(e.target===$('dialog')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closePanel()}};
// A cover keeps its own proportions; without one, a small pixel folio is drawn and scaled up.
function paint(el,o,hero=false){
 if(!o)return;el.replaceChildren();
 if(covers.has(o.id)){
  const pic=new Image();pic.referrerPolicy='no-referrer';pic.src=covers.get(o.id);pic.alt=o.title;el.append(pic);return
 }
 const w=hero?60:24,h=hero?72:24,c=document.createElement('canvas');c.width=w;c.height=h;c.className='folio';
 const g=c.getContext('2d'),rnd=randomSeed(parseInt(o.id.slice(0,7),16)),hue=Math.floor(rnd()*300)+98;
 const pal=[['#000','#24188c','#0058f8'],['#000','#940084','#d800cc'],['#000','#005800','#00a800'],['#000','#881400','#d82800'],['#000','#004058','#008888']][hue%5];for(let y=0;y<h;y+=2){g.fillStyle=pal[Math.min(2,Math.floor(y/h*3))];g.fillRect(0,y,w,2)}
 g.fillStyle='#f8d878';
 for(let i=0;i<(hero?40:8);i++){g.globalAlpha=.3+rnd()*.7;g.fillRect(Math.floor(rnd()*w),Math.floor(rnd()*h*.7),1,1)}
 g.globalAlpha=1;
 if(hero){
  g.fillStyle='#fcfcfc';g.fillRect(3,3,w-6,1);g.fillRect(3,h-4,w-6,1);g.fillRect(3,3,1,h-6);g.fillRect(w-4,3,1,h-6);
  g.font='28px DotGothic16';g.textAlign='center';g.textBaseline='middle';g.fillText((o.title.at(0)||'♪').toUpperCase(),w/2,h*.48)
 }else{g.font='16px DotGothic16';g.textAlign='center';g.textBaseline='middle';g.fillText((o.title.at(0)||'♪').toUpperCase(),w/2,h/2+1)}
 el.append(c)
}
function showHero(){
 const o=current;
 document.body.classList.toggle('empty',!rows.length);
 if(!o){$('jacket').replaceChildren();$('thumb').replaceChildren();$('title').textContent='';$('artist').textContent='';$('minTitle').textContent='';renderTracks();sync();return}
 $('title').textContent=o.title;$('title').className=o.title.length>18?'long':'';$('title').title=o.title;
 $('artist').textContent=[o.author,o.year].filter(Boolean).join('　·　')||'Famicom　·　NSF';
 $('minTitle').textContent=o.title;
 paint($('jacket'),o,true);paint($('thumb'),o);renderTracks();sync()
}
function sync(){
 document.body.classList.toggle('isPlaying',playing);
 $('status').textContent=busy?'ARRANGING':playing?'NOW PLAYING':err?'TRACK INFO':offset>0?'PAUSED':'MUSIC BOX';
 const word=busy?'解析中':playing?'一時停止':'再生';
 setIcon($('heroPlay'),playing?'pause':'play',word);setIcon($('play'),playing?'pause':'play',word);
 $('heroPlay').disabled=$('play').disabled=busy||!current;
 const fav=!!current?.favorite;
 $('heart').classList.toggle('selected',fav);setIcon($('heart'),'heart',fav?'お気に入りを解除':'お気に入りに追加',fav);
 $('minArtist').textContent=err?'別の曲をお選びください':trackName();
 $('nowTrack').textContent=current?num(track)+'　'+(tname(current,track)||'/ '+num(current.count))+(busy?' …':''):'';
 $('shuffle').classList.toggle('selected',cfg.shuffle);$('repeat').classList.toggle('selected',cfg.repeat);
 $('shuffle').setAttribute('aria-pressed',cfg.shuffle);$('repeat').setAttribute('aria-pressed',cfg.repeat);
 $('speed').textContent=cfg.rate.toFixed(2)+'×';range($('volume'),cfg.volume);setIcon($('mute'),cfg.volume?'volume':'muted',cfg.volume?'消音':'消音を解除');
 markTracks();exportInfo();arrInfo()
}
function drawAlbums(reset=false){
 if(reset)pageSize=80;
 $('all').classList.toggle('active',!favOnly);$('favs').classList.toggle('active',favOnly);
 const q=$('query').value.trim().normalize('NFKC').toLowerCase();
 visible=rows.filter(o=>(!favOnly||o.favorite)&&[o.title,o.author,o.name,o.alias,o.year].join(' ').normalize('NFKC').toLowerCase().includes(q));
 visible.sort((a,b)=>cfg.sort==='az'?a.title.localeCompare(b.title,'ja',{numeric:true}):cfg.sort==='count'?b.count-a.count:b.added-a.added);
 $('count').textContent=visible.length;
 $('albums').replaceChildren();$('empty').hidden=!!visible.length;$('nextPage').hidden=visible.length<=pageSize;
 $('empty').textContent=q?'なし':favOnly?'♡ なし':'';
 for(const o of visible.slice(0,pageSize)){
  const a=document.createElement('article');a.className='row'+(o===current?' current':'');a.tabIndex=0;a.setAttribute('role','button');a.setAttribute('aria-label',o.title+'を選択');
  a.innerHTML='<div class="art"></div><div class="txt"><strong></strong><small></small></div><button class="icon star"></button>';
  a.querySelector('strong').textContent=o.title;a.querySelector('small').textContent=timeText(o);
  const ar=a.querySelector('.art');ar.dataset.art=o.id;paint(ar,o);
  const h=a.querySelector('button');h.classList.toggle('selected',!!o.favorite);setIcon(h,'heart',o.favorite?'お気に入りを解除':'お気に入りに追加',o.favorite);
  h.onclick=e=>{e.stopPropagation();star(o)};a.onclick=()=>{if(o===current&&!err)toggle();else choose(o,o.last||0,true)};
  a.onkeydown=e=>{if(e.key==='Enter'&&e.target===a)a.click()};$('albums').append(a)
 }
}
function star(o){
 if(!o)return;o.favorite=!o.favorite;
 persist(o).catch(()=>toast('お気に入りを保存できませんでした'));
 drawAlbums();sync()
}
function showCollection(){document.body.classList.remove('focus');setIcon($('expand'),'expand','演奏画面')}
function focusView(){
 if(!current)return;const flag=document.body.classList.toggle('focus');setIcon($('expand'),flag?'collapse':'expand',flag?'戻る':'演奏画面')
}
$('expand').onclick=$('mini').onclick=focusView;
$('brand').onclick=$('all').onclick=()=>{showCollection();$('query').value='';favOnly=false;drawAlbums(true)};
$('favs').onclick=()=>{showCollection();$('query').value='';favOnly=true;drawAlbums(true)};
$('heart').onclick=()=>star(current);
$('query').oninput=()=>drawAlbums(true);
$('sort').value=cfg.sort;$('sort').onchange=e=>{cfg.sort=e.target.value;saveSettings();drawAlbums(true)};
$('nextPage').onclick=()=>{pageSize+=80;drawAlbums()};
const WURL=URL.createObjectURL(new Blob([SOURCE],{type:'text/javascript'}));
function cancelJob(){job++;clearTimeout(timeout);worker?.terminate();worker=null;busy=false}
function choose(o,tr=0,go=false,skip=0){
 cancelJob();pause();
 if(!o)return;
 const id=job;
 current=o;track=tr||o.first;offset=0;raw=[];notes=[];seconds=0;err='';reported=o.ranked||[];
 busy=true;if(go)arm();showHero();drawAlbums();cfg.current=o.id;saveSettings();
 function finish(data){
   if(id!==job)return;clearTimeout(timeout);worker?.terminate();worker=null;busy=false;
   if(data.error){
    err=data.error;if(tr){o.bad=[...new Set([...(o.bad||[]),tr])];persist(o).catch(()=>{})}sync();
    if(skip>0&&skip<Math.min(o.count,25)){advance(1,skip+1);return}
    toast(err,5700);return
   }
   raw=data.raw;track=data.choice||1;seconds=data.seconds;notes=arrange(raw,cfg);
   o.last=track;if(o.bad)o.bad=o.bad.filter(x=>x!==track);
   {const src=raw.filter(n=>!n.s),perc=src.every(n=>n.c===2)&&new Set(src.map(n=>n.n)).size<=5;o.perc=(o.perc||[]).filter(x=>x!==track);if(perc)o.perc.push(track)}if(data.ranked.length){reported=data.ranked;o.ranked=reported;o.pick=track}persist(o).catch(()=>{});
   renderTracks();sync();
   if(go)sound().then(()=>{if(id===job)run()}).catch(()=>toast('オーディオを初期化できませんでした'))
 }
 getArt(o);
 worker=new Worker(WURL);
 worker.onmessage=e=>finish(e.data);worker.onerror=()=>finish({error:'このファイルは解析できませんでした'});
 timeout=setTimeout(()=>finish({error:'解析時間の上限に達しました。演奏上限を短くしてください。'}),23000);
 worker.postMessage({bytes:o.bytes,track:tr,limit:cfg.limit})
}
async function toggle(){
 if(busy||!current)return;if(playing){pause();return}
 if(err){showSide('track');return}
 if(!notes.length){choose(current,track,true);return}
 const id=job;try{await sound();if(id===job)run()}catch(e){toast('再生できませんでした。'+e.message)}
}
$('play').onclick=$('heroPlay').onclick=toggle;
function advance(dir,skip=0){
 if(!current)return;
 let list=visible.includes(current)&&visible.length?visible:rows,a=list.indexOf(current);
 if(cfg.shuffle&&list.length>1){a=(a+1+Math.floor(Math.random()*(list.length-1)))%list.length}
 else if(track+dir>=1&&track+dir<=current.count){
   let tr=track+dir;if(skip)while(tr<=current.count&&reported.some(x=>x[0]===tr&&x[1]<5))tr++;
   if(tr<=current.count){choose(current,tr,true,skip);return}
   a=(a+dir+list.length)%list.length
 }else a=(a+dir+list.length)%list.length;
 const o=list[a]||current;choose(o,o.pick||0,true,skip)
}
function ended(){
 if(cfg.repeat){offset=0;run()}else if(cfg.autoplay)advance(1,1);else sync()
}
$('prev').onclick=()=>advance(-1);$('next').onclick=()=>advance(1);
for(let k of ['repeat','shuffle'])$(k).onclick=()=>{cfg[k]=!cfg[k];saveSettings();sync();toast((k==='shuffle'?'シャッフル':'1曲リピート')+(cfg[k]?'　オン':'　オフ'),1400)};
$('seek').oninput=e=>{dragging=true;range(e.target,e.target.value);$('position').textContent=clock(+e.target.value/cfg.rate)};
$('seek').onchange=e=>{dragging=false;seek(+e.target.value)};$('seek').onblur=()=>dragging=false;
$('volume').oninput=e=>{cfg.volume=+e.target.value;live?.update(cfg);sync();saveSettings()};
$('mute').onclick=()=>{if(cfg.volume){lastVolume=cfg.volume;cfg.volume=0}else cfg.volume=lastVolume;live?.update(cfg);sync();saveSettings()};
// Track list: always visible. NSF has no per-track names, so numbers are shown as they are.
function renderTracks(){
 const o=current;$('tracks').replaceChildren();
 if(!o){$('trackMeta').textContent='';return}
 $('trackMeta').textContent=o.count+' TRACKS';
 for(let i=1;i<=o.count;i++){
  const b=document.createElement('button');b.className='trk';b.dataset.i=i;
  b.innerHTML='<span class="no">'+num(i)+'</span><span class="lab"></span><span class="tags"></span>';b.children[1].textContent=tname(o,i);
  b.onclick=()=>{if(i===track&&notes.length&&!err&&!busy)toggle();else choose(o,i,true)};
  $('tracks').append(b)
 }
 markTracks()
}
function markTracks(){
 if(!current)return;
 for(const b of $('tracks').children){
  const i=+b.dataset.i,a=reported.find(x=>x[0]===i),bad=!!current.bad?.includes(i)||!!current.perc?.includes(i),sfx=bad||!!a&&a[1]<5,pick=i===current.pick,sel=i===track;
  b.classList.toggle('selected',sel);b.classList.toggle('sfx',sfx&&!sel);
  const tags=[];
  if(sel&&playing)tags.push(bars);else if(sel&&busy)tags.push('<b class="tag">…</b>');
  if(pick)tags.push('<i class="mk pick">'+icon('star')+'</i>');
  const html=tags.join('');if(b.lastChild.innerHTML!==html)b.lastChild.innerHTML=html;
  const note=current.perc?.includes(i)?'打楽器のみ':bad?'音程なし':sfx?'効果音かも':pick?'おすすめ':'';b.title=note;
  b.setAttribute('aria-label','Track '+num(i)+(note?' '+note:'')+(sel?' 選択中':''))
 }
}
$('autoPick').onclick=()=>current&&choose(current,0,true);
function showSide(k){
 cfg.side=k;saveSettings();
 $('tabTrack').classList.toggle('active',k==='track');$('tabEdit').classList.toggle('active',k==='edit');
 $('trackPanel').hidden=k!=='track';$('editPanel').hidden=k!=='edit';
 if(k==='edit')fillEdit();
 else $('tracks').querySelector('.selected')?.scrollIntoView({block:'nearest'})
}
$('tabTrack').onclick=()=>showSide('track');$('tabEdit').onclick=()=>showSide('edit');
function showTempo(){
 range($('rate'),cfg.rate);$('rateVal').textContent=cfg.rate.toFixed(2)+'×';
 for(const el of $('rates').children)el.classList.toggle('selected',parseFloat(el.textContent)===cfg.rate)
}
$('speed').onclick=()=>{showTempo();panel('tempo','再生速度')};
$('rate').oninput=e=>{setRate(+e.target.value);showTempo();sync()};
for(const el of $('rates').children)el.onclick=()=>{setRate(parseFloat(el.textContent));showTempo();sync()};
for(let i=-12;i<=12;i++)$('key').add(new Option((i>0?'+':'')+i+' 半音',i));
function fillEdit(){
 for(const k of ['style','key','lead'])$(k).value=cfg[k];$('arp').checked=cfg.arp;
 for(const k of ['room','back']){range($(k),cfg[k]);$(k+'Val').textContent=Math.round(cfg[k]*100)+'%'}
 Array.from($('voices').children).forEach((b,i)=>b.classList.toggle('selected',cfg.timbre===i))
}
// What the arranger did with this track, so changes can be judged by ear and by count.
function arrInfo(){
 if($('editPanel').hidden)return;
 if(!raw.length||!notes.length){$('arrInfo').textContent=busy?'解析中…':'曲を選ぶと、編曲の内訳がここに出ます。';return}
 const src=raw.filter(n=>!n.s),used=new Set(src.map(n=>n.c)),lines=[];
 for(const c of [...used].sort()){
  const a=src.filter(n=>n.c===c).length,b=notes.filter(n=>n.c===c).length;
  lines.push('<div>'+CHANNELS[c]+(c===notes.lead?'　<b>主旋律</b>':'')+'　'+b+' / '+a+' 音</div>')
 }
 $('arrInfo').innerHTML='<div><b>原曲 '+src.length+' 音 → オルゴール '+notes.length+' 音</b></div>'+lines.join('')+(cfg.arp?'<div>和音化　<b>'+notes.spots+'</b></div>':'')+(cfg.style==='sparse'?'<div>エコー除去 <b>'+notes.echo[1]+'</b>　濁り除去 <b>'+notes.clean+'</b></div>':'<div>エコー（小さく） <b>'+notes.echo[0]+'</b></div>')
}
function adjust(rebuild){
 live?.update(cfg);
 if(rebuild&&raw.length){
  const t=at();notes=arrange(raw,cfg);
  if(playing){live.clear(true);restart(t)}
 }
 saveSettings();fillEdit();sync()
}
for(const k of ['style','key','lead','room','back'])$(k).oninput=e=>{cfg[k]=k==='style'?e.target.value:+e.target.value;adjust(!['room','back'].includes(k))};
Array.from($('voices').children).forEach((b,i)=>b.onclick=()=>{cfg.timbre=i;adjust(false)});
$('arp').onchange=e=>{cfg.arp=e.target.checked;adjust(true)};
$('defaultMusic').onclick=()=>{for(let k of ['room','back','key','timbre','lead','style','arp','echo'])cfg[k]=defaults[k];adjust(true)};
let exporting=false;
function exportInfo(){
 for(const b of $('fmt').children)b.classList.toggle('selected',b.dataset.fmt===cfg.fmt);
 $('exportTarget').textContent=cfg.fmt==='wav'?'48kHz 16bit':'NOTES';
 $('export').disabled=busy||!notes.length||exporting;
 const mod='速度 '+cfg.rate.toFixed(2)+'×　·　移調 '+(cfg.key>0?'+':'')+cfg.key+'　·　'+$('style').selectedOptions[0].text+(cfg.arp?'＋和音化':'');
 $('exportNote').textContent=cfg.fmt==='wav'
  ?'WAV　48 kHz　·　ステレオ　·　16 bit　/　'+mod+'　·　音色 '+VOICES[cfg.timbre]+'・余韻を含む'
  :'MIDI　音符のみ　/　'+mod+'　·　音色と余韻は含みません（必要なら WAV で）';
 $('export').title='書き出し　'+$('exportNote').textContent;
}
for(const b of $('fmt').children)b.onclick=()=>{cfg.fmt=b.dataset.fmt;saveSettings();exportInfo()};

// Borderless Windows shell (Famibox.exe, WebView2): the page draws its own title bar.
const host=window.chrome?.webview;
if(host){
 document.body.classList.add('shell');$('winCtl').hidden=false;
 const send=m=>host.postMessage(m);
 $('wMin').onclick=()=>send('min');$('wMax').onclick=()=>send('max');$('wClose').onclick=()=>send('close');
 $('bar').addEventListener('mousedown',e=>{if(e.button===0&&!e.target.closest('button,input,label,select'))send(e.detail>1?'max':'drag')});
 const EDGE=6,zone=e=>{const w=innerWidth,h=innerHeight,x=e.clientX,y=e.clientY,l=x<EDGE,r=x>w-EDGE,t=y<EDGE,b=y>h-EDGE;
  return t&&l?'13':t&&r?'14':b&&l?'16':b&&r?'17':l?'10':r?'11':t?'12':b?'15':''};
 const cur={'10':'ew-resize','11':'ew-resize','12':'ns-resize','15':'ns-resize','13':'nwse-resize','17':'nwse-resize','14':'nesw-resize','16':'nesw-resize'};
 addEventListener('mousemove',e=>{const z=zone(e);document.documentElement.style.cursor=z?cur[z]:''},{passive:true});
 addEventListener('mousedown',e=>{const z=zone(e);if(z&&e.button===0){e.preventDefault();e.stopPropagation();send('size:'+z)}},true);
 host.addEventListener('message',e=>{if(e.data==='maximized'||e.data==='normal')$('wMax').textContent=e.data==='maximized'?'❐':'□'})
}
