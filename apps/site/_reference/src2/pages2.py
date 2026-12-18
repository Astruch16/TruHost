import re,glob,html,sys
from html.parser import HTMLParser
SKIP=('br','input','img','path','link','meta','hr','rect','svg','circle','line','polyline')
class P(HTMLParser):
    def __init__(s): super().__init__(); s.stack=[]; s.out=[]
    def handle_starttag(s,t,a):
        if t in SKIP: return
        d=dict(a)
        s.stack.append([t, t in('p','h1','h2','h3','dd') , '', 'data-hl' in d or t=='details' or any(x[0]=='details' or x[3] for x in s.stack)])
    def handle_endtag(s,t):
        if t in SKIP: return
        while s.stack:
            e=s.stack.pop()
            if s.stack: s.stack[-1][2]+=e[2]
            if e[1] and not e[3]: s.out.append(e[2])
            if e[0]==t: break
    def handle_data(s,d):
        if s.stack: s.stack[-1][2]+=d
seen=set()
for f in sorted(glob.glob('*.dc.html')):
    s=open(f).read(); s=s[s.index('</helmet>'):s.index('</x-dc>')]
    p=P(); p.feed(s)
    for t in p.out:
        t=re.sub(r'\s+',' ',html.unescape(t)).strip()
        if '{{' in t or t in seen: continue
        if len(re.findall(r'[.?!](\s|$)',t))>=2: seen.add(t); print(f,'|',t)
print(len(seen))
