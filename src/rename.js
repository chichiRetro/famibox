$('fixName').onclick=()=>{
 const o=current;
 if(!o)return;
 $('newName').value=o.title;$('searchName').value=o.search||o.alias||o.title;
 $('refreshPic').checked=!covers.has(o.id);
 panel('rename','作品名と表紙の検索')
};
$('saveName').onclick=async()=>{
 const o=current,a=$('newName').value.trim(),q=$('searchName').value.trim();
 if(!a)return $('newName').focus();
 o.title=a;o.search=q||a;
 await persist(o);
 if($('refreshPic').checked){
  if(covers.has(o.id)){URL.revokeObjectURL(covers.get(o.id));covers.delete(o.id)}
  await dbOp('covers','delete',o.id);failed.delete(o.id);
  if(cfg.online)getArt(o,true)
 }
 showHero();drawAlbums();closePanel()
};

