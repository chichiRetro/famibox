function queueCovers(){if(!cfg.online)return;getArt(current,true);for(const o of rows)getArt(o);for(let i=0;i<3;i++)fetchArt()}
async function intake(fs,legacy=false){
 const files=Array.from(fs).filter(f=>/\.(zip|nsf)$/i.test(f.name));
 if(!files.length)return toast('NSF または ZIP ファイルを選択してください。');
 if(working)return toast('現在取り込み中です。');
 working=true;let ok=0,dup=0,errors=[],first=null;
 const ids=new Set(rows.map(o=>o.id));
 try{
   for(let i=0;i<files.length;i++){
     if(i%10===0){toast('取り込み中　'+(i+1)+' / '+files.length,0);await new Promise(res=>setTimeout(res,0))}
     const f=files[i];
     try{
       const entries=legacy?[f]:await readOne(f);
       for(let item of entries){
         const o=await toRecord(item);
         if(ids.has(o.id)){dup++;const ex=byId(o.id);if(ex&&o.names&&!ex.names){ex.names=o.names;await persist(ex)}if(!first)first=ex;continue}
         await persist(o);ids.add(o.id);rows.unshift(o);ok++;
         if(!first)first=o;
         if(item.pic)try{await putCover(o.id,item.pic,'zip')}catch{}
       }
     }catch(e){errors.push(f.name+'　'+e.message)}
   }
   if(!legacy&&first){
    favOnly=false;$('query').value='';showCollection();
    if(!playing)choose(first,first.last||0,false);else{drawAlbums(true);showHero()}
   }
   if(!legacy||ok)toast([ok+' 作品を追加',dup?'登録済み '+dup+' 件':'',errors.length?'失敗 '+errors.length+' 件　'+errors[0]:''].filter(Boolean).join('　/　'),errors.length?6500:3000);
   if(!legacy)queueCovers()
 }finally{working=false}
}
$('add').onclick=()=>{$('autoArt').checked=cfg.online;panel('import','ライブラリに追加')};
for(const [button,input] of [['choose','files'],['dir','folder'],['chooseStart','files'],['dirStart','folder']])$(button).onclick=()=>$(input).click();
for(const input of ['files','folder'])$(input).onchange=e=>{const fs=Array.from(e.target.files);e.target.value='';if($('dialog').open)closePanel();intake(fs)};
document.ondragover=e=>{e.preventDefault();if(e.dataTransfer.types.includes('Files'))$('veil').hidden=false};
document.ondragleave=e=>{if(!e.relatedTarget)$('veil').hidden=true};
document.ondrop=async e=>{
 e.preventDefault();$('veil').hidden=true;if($('dialog').open)closePanel();
 const fs=Array.from(e.dataTransfer.files),items=Array.from(e.dataTransfer.items).map(i=>i.webkitGetAsEntry?.()).filter(Boolean);
 try{await intake(items.some(x=>x.isDirectory)?(await Promise.all(items.map(walk))).flat():fs)}catch(ex){toast('フォルダを読み込めませんでした。'+ex.message)}
};
$('pref').onclick=()=>{
 for(let k of ['online','autoplay'])$(k).checked=cfg[k];
 $('limit').value=cfg.limit;
 $('storage').textContent='NSF '+rows.length+' 作品　·　ジャケット '+covers.size+' 枚';
 panel('pref','設定')
};
for(let k of ['online','autoArt','autoplay'])$(k).onchange=e=>{
 cfg[k==='autoArt'?'online':k]=e.target.checked;saveSettings();
 if(k==='online'||k==='autoArt'){if(cfg.online)queueCovers();else{queue.length=0;waiting.clear()}}
};
$('limit').onchange=e=>{cfg.limit=+e.target.value;saveSettings();if(current)choose(current,track,playing)};
$('retryAll').onclick=()=>{if(!cfg.online){$('online').focus();return}failed.clear();queueCovers();closePanel();toast('未取得の表紙を検索します')};
$('more').onclick=()=>{
 const o=current;if(!o)return;$('details').replaceChildren();
 for(const s of [o.title+'　/　'+trackName(),o.name,o.exp?'拡張音源の一部は編曲されません。':'',err||'']){
  if(s){const p=document.createElement('p');p.textContent=s;$('details').append(p)}
 }
 $('retry').hidden=covers.has(o.id)||!cfg.online;
 panel('more','作品情報')
};
$('retry').onclick=()=>{closePanel();getArt(current,true);toast('表紙の検索を開始しました')};
$('pic').onclick=()=>$('picture').click();
$('picture').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 e.target.value='';closePanel();try{await putCover(current.id,f,'manual');toast('ジャケットを変更しました')}catch(ex){toast(ex.message)}
};
$('remove').onclick=async()=>{
 const o=current;
 if(!o||!confirm('「'+o.title+'」をライブラリから削除しますか？ 元のファイルは残ります。'))return;
 closePanel();await dbOp('albums','delete',o.id);await dbOp('covers','delete',o.id);
 if(covers.has(o.id)){URL.revokeObjectURL(covers.get(o.id));covers.delete(o.id)}
 rows=rows.filter(x=>x!==o);
 if(rows.length)choose(rows[0],rows[0].last||0);
 else{cancelJob();pause();current=null;raw=[];notes=[];seconds=0;offset=0;err='';delete cfg.current;saveSettings();showCollection();showHero();drawAlbums(true)}
 toast('ライブラリから削除しました')
};
function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
$('export').onclick=async()=>{
 const k=cfg.fmt;if(!current||!notes.length)return;
 const name=current.title.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_')+'-'+num(track)+'.'+k;
 exporting=true;exportInfo();
 try{
   if(k==='wav'){
    toast('WAV を作成中…',0);
    const seq=notes,secs=seconds,opt={...cfg};
    if(secs/opt.rate>230)throw Error('長い演奏です。再生速度を上げるか、演奏上限を短くしてください。');
    download(await bounce(seq,secs,opt),name)
   }else download(midi(notes,cfg),name);
   toast('書き出しました　'+name)
 }catch(e){toast('書き出しエラー　'+e.message)}finally{exporting=false;exportInfo()}
};
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||$('dialog').open||/INPUT|SELECT/.test(e.target.tagName)||!current)return;
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
 if(e.code==='KeyF'&&!e.repeat)focusView();
 if(e.key==='Escape')showCollection();
 if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();seek(at()+(e.key==='ArrowLeft'?-5:5)*cfg.rate)}
});
window.addEventListener('error',e=>{if(e.message)toast('エラー　'+e.message)});
async function start(){
 try{
  rows=await dbOp('albums','getAll');rows.sort((a,b)=>b.added-a.added);
  if(!cfg.migrated){
   const old=await fromOld();if(old.length)await intake(old,true);cfg.migrated=true;saveSettings()
  }
  const ids=await dbOp('covers','getAllKeys');
  await Promise.all(ids.map(async id=>{const data=await dbOp('covers','get',id);if(data)covers.set(id,URL.createObjectURL(data.blob))}))
 }catch(e){toast('保存領域を開けません。Chrome または Edge の通常ウィンドウで開いてください。')}
 showSide(cfg.side==='edit'?'edit':'track');drawAlbums(true);
 const initial=byId(cfg.current)||rows[0];
 if(initial)choose(initial,initial.last||0,false);else showHero();
 queueCovers();requestAnimationFrame(frame)
}
