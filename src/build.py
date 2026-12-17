from pathlib import Path
import base64,json,sys
root=Path(__file__).parent
def read(f):return (root/f).read_text(encoding='utf8')
def b64(f):return base64.b64encode((root/f).read_bytes()).decode()
# 3.0 is written beside the 2.0 build so the old one is never overwritten.
dst=root.parent/'dist'/'Famibox'
dst.mkdir(parents=True,exist_ok=True)
def pack(s):return json.dumps(s,ensure_ascii=False,separators=(',',':'))
parts=['const BANK='+read('bank.json')+',TITLES='+pack(json.loads(read('titles.json')))+',ARCADE='+read('arcade.json')+',SOURCE='+pack(read('core.js')+read('worker.js'))+';']
parts+=[read(x+'.js') for x in ['icons','music','library','fallback','app','actions','rename','visual']]
script='\n'.join(parts).replace('</script','<\\/script')
css=('@font-face{font-family:"DotGothic16";src:url(data:font/ttf;base64,'+b64('DotGothic16-Regular.ttf')+') format("truetype");font-display:block}\n'
     '@font-face{font-family:"Press Start 2P";src:url(data:font/ttf;base64,'+b64('PressStart2P-Regular.ttf')+') format("truetype");font-display:block}\n'
     '#welcome .startBtns{background:url("data:image/png;base64,'+b64('controller.png')+'") center/100% 100% no-repeat}\n#welcome,#viewArt{background-image:url("data:image/jpeg;base64,'+b64('night.jpg')+'")}\n'+read('style.css'))
html=read('index.html').replace('LOGO_SRC','data:image/png;base64,'+b64('logo.png')).replace('ICON_SRC','data:image/png;base64,'+b64('favicon.png')).replace('/*STYLE*/',css).replace('/*SCRIPT*/',script)
(dst/'Famibox.html').write_text(html,encoding='utf8')
for f in ['README.txt']:(dst/f).write_text(read(f),encoding='utf8')
lic=('DotGothic16 — SIL Open Font License 1.1\n\n'+read('dotgothic16-OFL.txt')+'\n\n'+
     'Press Start 2P — SIL Open Font License 1.1\n\n'+read('pressstart2p-OFL.txt'))
(dst/'FONTS-OFL.txt').write_text(lic,encoding='utf8')
(dst/'CREDITS.txt').write_text(read('CREDITS.txt'),encoding='utf8')
print(len(html),dst)
