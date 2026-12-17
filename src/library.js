const utf=new TextDecoder(),sjis=new TextDecoder('shift_jis'),safeText=b=>{
 try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}catch{return sjis.decode(b)}
};
const shortName=s=>s.split(/[\\/]/).at(-1).replace(/\.(nsf|zip)$/i,'').replace(/\s*\(EMU\)\.zophar$/i,'').replace(/\s*\(\d{4}[^)]*\).*$/,'').trim();
function header(b){
 if(b.length<129||b.length>2097152||b[0]!==78||b[1]!==69||b[2]!==83||b[3]!==77||b[4]!==26||!b[6])throw Error('NSF 形式を確認してください');
 const get=i=>safeText(b.slice(i,i+32)).split('\0')[0].replace(/[\u0000-\u001f]/g,'').trim().replace(/^(<\?>|unknown|n\/a|\?+)$/i,'');
 return {title:get(14),author:get(46),year:get(78),count:b[6],first:clamp(b[7],1,b[6]),exp:b[123]}
}
const crcTable=Uint32Array.from({length:256},(_,x)=>{for(let i=0;i<8;i++)x=(x>>>1)^((x&1)?0xedb88320:0);return x});
function checksum(b){let s=-1;for(let x of b)s=crcTable[(s^x)&255]^(s>>>8);return(s^-1)>>>0}
async function inflate(data,len){
 const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
 const a=new Uint8Array(len);let off=0;
 for(;;){
  const {done,value}=await reader.read();if(done)break;
  if(off+value.length>len){await reader.cancel();throw Error('ZIP の展開サイズが不正です')}
  a.set(value,off);off+=value.length
 }
 if(off!==len)throw Error('ZIP が途中で切れています');
 return a
}
async function readArchive(f){
 if(f.size>256*1024*1024)throw Error('ZIP は 256 MB までです');
 const ab=await f.arrayBuffer(),v=new DataView(ab),u=i=>v.getUint16(i,true),d=i=>v.getUint32(i,true);
 let end=ab.byteLength-22;
 while(end>=0&&end>ab.byteLength-65558&&d(end)!==0x06054b50)end--;
 if(end<0||d(end)!==0x06054b50)throw Error('ZIP の形式が不正です');
 const files=[],pics=[],lists=[],num=u(end+10);let sum=0;
 for(let i=0,p=d(end+16);i<num;i++){
   if(d(p)!==0x02014b50)throw Error('ZIP の目次を読めません');
   const flags=u(p+8),m=u(p+10),crc=d(p+16),sz=d(p+20),len=d(p+24),n=u(p+28),base=d(p+42);
   const name=safeText(new Uint8Array(ab,p+46,n)).replace(/\\/g,'/');
   p+=46+n+u(p+30)+u(p+32);
   if(/^(\/|[A-Za-z]:)|(^|\/)(\.|__MACOSX)/.test(name)||flags&1||m!==8&&m!==0)continue;
   const music=/\.nsf$/i.test(name),list=/\.m3u$/i.test(name);
   if(!music&&!list&&!/\.(png|jpe?g|webp)$/i.test(name))continue;
   if(!len||len>(music?2097152:5242880)||d(base)!==0x04034b50)continue;
   sum+=len;
   if(files.length+pics.length>=6000||sum>192*1024*1024)throw Error('ZIP の収録数または展開サイズが上限を超えました');
   const data=new Uint8Array(ab,base+30+u(base+26)+u(base+28),sz);
   const bytes=m===8?await inflate(data,len):data.slice();
   if(bytes.length!==len||checksum(bytes)!==crc)throw Error('ZIP の破損を検出しました');
   if(music){try{header(bytes);files.push({name,bytes})}catch{}}
   else if(list)lists.push(safeText(bytes));
   else pics.push({name,bytes})
 }
 if(!files.length)throw Error('ZIP に読み取れる NSF がありません');
 for(let r of files){
   const pic=pics.find(p=>p.name.replace(/\.[^.]+$/,'')===r.name.slice(0,-4))||pics.find(p=>/^(cover|front|folder)\./i.test(p.name.split('/').at(-1))&&p.name.substring(0,p.name.lastIndexOf('/'))===r.name.substring(0,r.name.lastIndexOf('/')))||(files.length===1&&pics.length===1?pics[0]:null);
   if(pic)r.pic=new Blob([pic.bytes],{type:'image/'+pic.name.split('.').at(-1).toLowerCase().replace('jpg','jpeg')});
   if(files.length===1)r.alias=shortName(f.name);
   const names=playlist(lists,r.name);if(names)r.names=names
 }
 return files
}
// Zophar-style .m3u: "file.nsf::NSF,<track>,<Game - Composer - Title>,<length>,..." with "\," escapes.
function playlist(texts,nsf){
 const out={},base=nsf.split('/').at(-1).toLowerCase();let n=0;
 for(const t of texts)for(const line of t.split(/\r?\n/)){
  const m=line.match(/^(.*?)::NSF,(.*)$/i);if(!m)continue;
  const file=m[1].split(/[\\/]/).at(-1).toLowerCase();if(file!==base&&texts.length>1)continue;
  const f=m[2].split(/(?<!\\),/).map(x=>x.replace(/\\,/g,',').trim()),tr=parseInt(f[0]);
  if(!(tr>=0)||!f[1])continue;
  const title=f[1].split(' - ').at(-1).trim();if(title){out[tr]=title;n++}
 }
 return n?out:null
}
async function readOne(f){
 if(/\.zip$/i.test(f.name))return readArchive(f);
 if(f.size>2097152||!f.name.toLowerCase().endsWith('.nsf'))throw Error('NSF は 2 MB までです');
 const bytes=new Uint8Array(await f.arrayBuffer());header(bytes);return [{bytes,name:f.name}]
}
async function walk(entry){
 if(entry.isFile)return [await new Promise((res,rej)=>entry.file(res,rej))];
 if(!entry.isDirectory)return [];
 let r=entry.createReader(),fs=[];
 for(;;){
  const group=await new Promise((res,rej)=>r.readEntries(res,rej));if(!group.length)break;
  for(let item of group)fs.push(...await walk(item))
 }
 return fs
}
const db=new Promise((res,rej)=>{
 const r=indexedDB.open('lunelle-collection',1);
 r.onupgradeneeded=()=>{for(const name of ['albums','covers','state'])r.result.createObjectStore(name)};
 r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)
});
async function dbOp(store,method,...args){
 const conn=await db;
 return new Promise((res,rej)=>{
  const tx=conn.transaction(store,method.startsWith('get')?'readonly':'readwrite');
  const r=tx.objectStore(store)[method](...args);
  tx.oncomplete=()=>res(r.result);tx.onerror=tx.onabort=()=>rej(tx.error)
 })
}
async function toRecord(o){
 const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',o.bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 const meta=header(o.bytes);
 const title=meta.title||o.alias||shortName(o.name);
 return {...meta,name:o.name,title,bytes:o.bytes,alias:o.alias||'',names:o.names||null,id,added:Date.now(),favorite:false}
}
async function fromOld(){
 if(!indexedDB.databases||!(await indexedDB.databases()).some(d=>d.name==='openpiano-nsf-musicbox'))return [];
 return new Promise(resolve=>{
   const r=indexedDB.open('openpiano-nsf-musicbox');
   r.onsuccess=()=>{const old=r.result;
    if(!old.objectStoreNames.contains('files')){old.close();return resolve([])}
    const get=old.transaction('files').objectStore('files').getAll();
    get.onsuccess=()=>{old.close();resolve(get.result)};get.onerror=()=>resolve([])
   };r.onerror=()=>resolve([])
 })
}
function persist(o){return dbOp('albums','put',o,o.id)}
const norm=s=>(s||'').normalize('NFKC').toLowerCase().replace(/\s*\([^)]*\)|\s*\[[^\]]*\]/g,'').replace(/^(the|a|an) |, (the|a|an)\b/g,'').replace(/[^\p{L}\p{N}]/gu,'');
const titleMap=new Map(),baseMap=new Map(),aliases={
 'スーパーマリオブラザーズ':'Super Mario Bros.', 'ドラゴンクエスト':'Dragon Quest','ロックマン':'Rockman','悪魔城ドラキュラ':'Akumajou Dracula','星のカービィ夢の泉の物語':'Hoshi no Kirby - Yume no Izumi no Monogatari','ゼルダの伝説':'Legend of Zelda, The','ファイナルファンタジー':'Final Fantasy','グラディウス':'Gradius','魔界村':'Makaimura','ドンキーコング':'Donkey Kong'
};
function titleRank(s){
 return (s.includes(': ')?-6:0)+(/\(Japan/.test(s)?100:/\(USA/.test(s)?80:/\(World/.test(s)?65:0)-(/\b(Proto|Beta|Pirate|Virtual Console|Switch|Demo|Unl|Aftermarket|FamicomBox|Capcom Town)\b/.test(s)?48:0)-s.length*.12
}
for(let name of TITLES){
 let clean=name.replace(/\s\((?:[A-Z][a-z],?)+\)/g,'');
 for(let s of new Set([clean,name])){
  const k=norm(s),g=titleMap.get(k)||[];if(!k)continue;
  const base=norm(s.split(' (')[0].split(/ - |: /)[0]);
  if(base!==k&&base.length>=4){
   const entries=baseMap.get(base)||[];if(!entries.includes(s))entries.push(s);baseMap.set(base,entries)
  }
  if(!g.includes(s))g.push(s);titleMap.set(k,g)
 }
}
function candidates(o){
 const keys=[o.search,o.alias,shortName(o.name),o.title].filter(Boolean).map(s=>norm(aliases[s]||s));
 const choices=[];
 for(const k of keys){
  const g=(titleMap.get(k)||[]).slice();
  const sub=baseMap.get(k)||[];
  if(!g.length||(/\d$/.test(k)&&!g.some(x=>titleRank(x)>69))){
   const stems=new Set(sub.map(x=>norm(x)));
   if(stems.size===1)g.push(...sub)
  }
  if(g.length)choices.push(...g.sort((a,b)=>titleRank(b)-titleRank(a)))
 }
 if(!choices.length)for(const k of keys){
   if(k.length<6)continue;
   const matches=[...titleMap.keys()].filter(t=>t.length>5&&(t.startsWith(k)||k.startsWith(t))&&Math.min(k.length,t.length)/Math.max(k.length,t.length)>.73&&t.replace(/\D/g,'')===k.replace(/\D/g,''));
   if(matches.length===1)choices.push(...titleMap.get(matches[0]))
 }
 return [...new Set(choices.map(s=>s.replace(/[&*/:\x60<>?\\|"]/g,'_')))].slice(0,5)
}
const covers=new Map(),queue=[],waiting=new Set(),failed=new Set();
let active=0,netPause=0;
async function putCover(id,blob,tag){
 if(blob.size>8*1024*1024||!/^image\/(png|webp|jpe?g|avif)$/i.test(blob.type))throw Error('PNG・JPG・WebP の画像を選んでください');
 const test=await createImageBitmap(blob);test.close();
 if(tag==='web'&&covers.has(id))return;
 await dbOp('covers','put',{blob,tag},id);showCover(id,blob)
}
function showCover(id,blob){
 if(covers.has(id))URL.revokeObjectURL(covers.get(id));
 covers.set(id,URL.createObjectURL(blob));
 if(current?.id===id)showHero();
 for(let el of document.querySelectorAll('[data-art="'+id+'"]'))paint(el,byId(id))
}
async function getArt(o,force=false){
 if(!o||o.demo||covers.has(o.id)||waiting.has(o.id)||!cfg.online||(!force&&failed.has(o.id)))return;
 waiting.add(o.id);if(force)queue.unshift(o);else queue.push(o);
 fetchArt()
}
async function fetchArt(){
 if(active>=3||!queue.length||!cfg.online)return;
 if(Date.now()<netPause){setTimeout(fetchArt,netPause-Date.now()+50);return}
 const o=queue.shift();active++;
 try{
   if(!byId(o.id)||covers.has(o.id))return;

   for(const name of candidates(o)){
     if(!cfg.online)return;
     const url='https://raw.githubusercontent.com/libretro-thumbnails/Nintendo_-_Nintendo_Entertainment_System/master/Named_Boxarts/'+encodeURIComponent(name)+'.png';
     const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(9000)});
     if(res.status===429){netPause=Date.now()+60000;return}
     if(!res.ok)continue;
     if(byId(o.id))await putCover(o.id,await res.blob(),'web');return
   }
   if(!await gallery(o))failed.add(o.id)
 }catch{if(!await gallery(o)){netPause=Date.now()+5000;failed.add(o.id)}}
 finally{active--;waiting.delete(o.id);setTimeout(fetchArt,270)}
}

