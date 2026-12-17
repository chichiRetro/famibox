// A second, independent matching source for North American and Japanese packages.
// A plain image request also works when the gallery does not offer CORS.
const alternateMap=new Map();
for(let file of ARCADE){
 const s=file.split(/--(?:U|J|E|Unl|JU|B|A|W|F|G|UE|UK|Ch)-/)[0].replace(/--The$/,'').replace(/--A$/,'');
 alternateMap.set(norm(s),file);if(s.includes('---')&&/\d$/.test(s.split('---')[0]))alternateMap.set(norm(s.split('---')[0]),file)
}
function alternate(o){
 for(const s of [o.search,o.alias,shortName(o.name),o.title]){
  if(!s)continue;const k=norm(s);if(!k)continue;
  if(alternateMap.has(k))return alternateMap.get(k);
 }
 const name=candidates(o).find(p=>/\b(USA|World)\b/.test(p));
 return name?name.split(' (')[0].replace(/[^a-z0-9.]/gi,'-')+'--U-----':null
}
async function gallery(o){
 const candidate=alternate(o);if(!candidate||!cfg.online)return false;
 const url='https://www.arcadeartwork.org/galleries/nesbox/'+encodeURIComponent(candidate)+'.jpg';
 const pic=new Image();pic.referrerPolicy='no-referrer';pic.src=url;
 try{
  await Promise.race([pic.decode(),new Promise((_,rej)=>setTimeout(rej,7000))]);
  if(!cfg.online||covers.has(o.id)||!byId(o.id)||pic.naturalWidth<80)return false;
  covers.set(o.id,url);
  if(current.id===o.id)showHero();
  for(const el of document.querySelectorAll('[data-art="'+o.id+'"]'))paint(el,o);
  return true
 }catch{return false}
}

