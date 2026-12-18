# usage: testscroll.py File.dc.html y1 y2 ... (px; or 'sN' = fraction N of scrollable height)
import sys, json
f = '/home/user/thc/project/' + sys.argv[1]
stops = sys.argv[2:]
s = open(f).read()
inj = """componentDidMount() { (()=>{ const S=%s; let i=0; const d=document.createElement('div');
 d.style.cssText='position:fixed;inset:0;z-index:2147483647;cursor:pointer;background:transparent';
 const lab=document.createElement('div'); lab.style.cssText='position:fixed;right:6px;top:70px;z-index:2147483647;font:11px monospace;background:#000;color:#fff;padding:2px 5px';
 d.addEventListener('click',()=>{ const v=S[Math.min(i,S.length-1)]; i++; const H=document.documentElement.scrollHeight-innerHeight;
   const y= typeof v==='string' ? Math.round(parseFloat(v.slice(1))*H) : v; window.scrollTo({top:y,behavior:'instant'}); lab.textContent='y='+y+' / '+H; });
 document.body.appendChild(d); document.body.appendChild(lab); })(); """ % json.dumps([x if x.startswith('s') else int(x) for x in stops])
assert s.count("componentDidMount() {") == 1
s = s.replace("componentDidMount() {", inj, 1)
open('/home/user/thc/testp/' + sys.argv[1], 'w').write(s)
print('ok', len(stops))
