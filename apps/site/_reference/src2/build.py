import json, re, sys, subprocess
sys.path.insert(0, '.')
import home
OUT = '/home/user/thc/project/'
pages = {"Main.dc.html": (home.home(), "Home", 26000)}
import importlib
for mod in ('svc2', 'pages2'):
    try:
        m = importlib.import_module(mod)
    except ModuleNotFoundError as e:
        print('skipped', e); continue
    pages.update(m.build_all())
import re
from rewrite import REWRITE
def retype(html):
    for a_, b_ in REWRITE: html = html.replace(a_, b_)
    html = html.replace("'Hanken Grotesk'", "'Geist'").replace("'Instrument Serif',Georgia,serif", "'Geist',system-ui,sans-serif").replace("'Instrument Serif'", "'Geist'")
    a, b = html.index('</helmet>'), html.index('</x-dc>')
    body = html[a:b]
    def cl(m):
        lo, mid, hi = float(m.group(1)), m.group(2), float(m.group(3))
        if hi < 34: return m.group(0)
        f = 0.76
        return f'font-size: clamp({lo*f:.0f}px, {mid}, {hi*f:.0f}px)'
    body = re.sub(r'font-size: clamp\(([\d.]+)px, ([^,]+), ([\d.]+)px\)', cl, body)
    def px(m):
        v = float(m.group(1))
        return m.group(0) if v < 28 else f'font-size: {v*0.8:.0f}px'
    body = re.sub(r'font-size: ([\d.]+)px', px, body)
    body = body.replace('line-height: .9;', 'line-height: 1;').replace('line-height: .92', 'line-height: 1')
    return html[:a] + body + html[b:]
pages = {f: (retype(h), t, hh) for f, (h, t, hh) in pages.items()}
for f, (html, title, h) in pages.items():
    open(OUT + f, 'w').write(html)
    js = re.search(r'data-dc-script[^>]*>(.*?)</script>', html, re.S).group(1)
    open('/tmp/chk.js', 'w').write('class DCLogic{}\n' + js)
    r = subprocess.run(['node', '--check', '/tmp/chk.js'], capture_output=True, text=True)
    if r.returncode: print('JS ERROR in', f, r.stderr[:800])
c = json.load(open(OUT + 'canvas.json'))
for f, (html, title, h) in pages.items():
    if f in c['boards']: c['boards'][f]['h'] = h
c['launch'] = {'view': 'focused', 'file': 'Main.dc.html'}
json.dump(c, open(OUT + 'canvas.json', 'w'))
print('built', list(pages))
