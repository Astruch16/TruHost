"""Shared pieces for every TruHost mockup page: styles, nav, footer and logic."""
import json

SERVICES = [
    # file, nav name, one line
    ("InteriorDesign.dc.html", "Airbnb interior design", "Furnished and styled for guests and photos"),
    ("GuestBooks.dc.html", "Airbnb guest books", "Every answer a guest needs, printed and online"),
    ("Cleaning.dc.html", "Airbnb cleaning", "A reset after every stay, with photos"),
    ("PriceOptimization.dc.html", "Airbnb price optimization", "Nightly rates that move with the calendar"),
    ("Licensing.dc.html", "Airbnb licensing", "City licence and provincial registration, handled"),
    ("BookingManagement.dc.html", "Airbnb booking management", "Every booking, from inquiry to review"),
]

TOP = [
    ("Pricing.dc.html", "Pricing"),
    ("About.dc.html", "About"),
    ("Blog.dc.html", "Blog"),
    ("Contact.dc.html", "Contact"),
]

CSS = r"""
body{margin:0;background:#F4F2EC}
*{box-sizing:border-box}
.r{font-family:'Geist',system-ui,sans-serif;color:#0B2236;background:#F4F2EC;min-width:0;overflow-x:clip;-webkit-font-smoothing:antialiased;font-size:17px;line-height:1.6}
.r a{color:inherit}
.sf{font-family:'Geist',system-ui,sans-serif;font-weight:400;letter-spacing:-0.012em}
.wrap{max-width:1280px;margin:0 auto;padding:0 max(4vw,20px)}
.h1{font-family:'Geist',system-ui,sans-serif;font-weight:400;font-size:clamp(56px,7.4vw,116px);line-height:.94;letter-spacing:-0.025em;margin:0}
.h2{font-family:'Geist',system-ui,sans-serif;font-weight:400;font-size:clamp(44px,5.6vw,84px);line-height:.98;letter-spacing:-0.02em;margin:0}
.h3{font-family:'Geist',system-ui,sans-serif;font-weight:400;font-size:clamp(30px,2.8vw,40px);line-height:1.04;letter-spacing:-0.01em;margin:0}
.kick{font-size:15px;color:#5F6B78;margin:0 0 20px}
.lede{font-size:clamp(18px,1.5vw,21px);line-height:1.55;color:#3E4C5A;max-width:560px;margin:0}
.muted{color:#56626F}
.small{font-size:14px;color:#6A7684}
.rule{border:0;border-top:1px solid rgba(11,34,54,.14);margin:0}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:50px;padding:0 24px;border-radius:6px;border:1px solid #0D3A5C;background:#0D3A5C;font:600 16px 'Geist',sans-serif;text-decoration:none;cursor:pointer;transition:background .2s cubic-bezier(.2,.8,.2,1),transform .2s cubic-bezier(.2,.8,.2,1)}
.r .btn{color:#FFFFFF}
.btn:hover{background:#082A44}
.btn:active{transform:translateY(1px)}
.tl{display:inline-flex;align-items:center;gap:8px;min-height:44px;font-weight:600;text-decoration:none;border-bottom:1px solid currentColor;padding-top:2px}
.tl:hover{color:#2B6FA3}
.ghost{display:inline-flex;align-items:center;min-height:40px;padding:0 14px;border-radius:6px;border:1px solid rgba(11,34,54,.18);background:#F4F2EC;color:#0B2236;font:500 14px 'Geist',sans-serif;cursor:pointer;text-decoration:none}
.ghost:hover{border-color:#0B2236}
.r button:focus-visible,.r a:focus-visible,.r input:focus-visible,.r select:focus-visible,.r textarea:focus-visible,.r summary:focus-visible{outline:2px solid #2B6FA3;outline-offset:3px}
.it{font-style:italic;color:#2B6FA3}
.sw{transition:color .4s cubic-bezier(.2,.8,.2,1)}
.svc{transition:background .3s}
.svc:hover{background:rgba(11,34,54,.025)}
.faq summary{list-style:none;cursor:pointer}
.faq summary::-webkit-details-marker{display:none}
.faq details[open] .pl{transform:rotate(45deg)}
.pl{transition:transform .3s cubic-bezier(.2,.8,.2,1);display:inline-block}
.row-link{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:24px;align-items:center;padding:26px 0;border-bottom:1px solid rgba(11,34,54,.14);text-decoration:none;transition:padding .35s cubic-bezier(.2,.8,.2,1),color .3s}
.row-link:hover{padding-left:14px;color:#2B6FA3}
.row-link .arr{transition:transform .35s cubic-bezier(.2,.8,.2,1)}
.row-link:hover .arr{transform:translateX(6px)}
.field{display:flex;flex-direction:column;gap:8px;font-size:14px;color:#56626F}
.field input,.field select,.field textarea{min-height:52px;border-radius:6px;border:1px solid rgba(11,34,54,.2);padding:0 16px;font:16px 'Geist',sans-serif;background:#FFFFFF;color:#0B2236}
.field textarea{padding:14px 16px;min-height:130px;resize:vertical}
.chip{min-height:44px;padding:0 18px;border-radius:6px;cursor:pointer;font:500 15px 'Geist',sans-serif;transition:background .2s,color .2s,border-color .2s}
.navl{display:flex;gap:28px;align-items:center}
.navl a,.navl button{text-decoration:none;font:400 15px 'Geist',sans-serif;color:#33475A;background:none;border:0;padding:0;cursor:pointer;min-height:44px;display:inline-flex;align-items:center;gap:6px}
.navl a:hover,.navl button:hover{color:#0B2236}
.mm-in{animation:mmIn .32s cubic-bezier(.2,.8,.2,1)}
@keyframes mmIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
.mm-link{display:block;padding:16px 0;border-top:1px solid rgba(11,34,54,.12);text-decoration:none}
.mm-link:hover .mm-t{color:#2B6FA3}
.navm{display:none}
input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:30px;background:transparent;cursor:pointer;margin:0}
input[type=range]::-webkit-slider-runnable-track{height:2px;background:linear-gradient(90deg,#0B2236 var(--v),#CDD3D9 var(--v))}
input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:18px;height:18px;margin-top:-8px;border-radius:50%;background:#0B2236;border:3px solid #FBFAF7}
input[type=range]::-moz-range-track{height:2px;background:#CDD3D9}
input[type=range]::-moz-range-progress{height:2px;background:#0B2236}
input[type=range]::-moz-range-thumb{width:14px;height:14px;border-radius:50%;background:#0B2236;border:3px solid #FBFAF7}
.g2{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:clamp(40px,6vw,110px)}
.g2b{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:clamp(40px,6vw,110px)}
.fg4{display:grid;grid-template-columns:minmax(0,2fr) repeat(3,minmax(0,1fr));gap:40px}
@media (max-width:900px){.g2,.g2b{grid-template-columns:minmax(0,1fr)}.navl{display:none}.navm{display:inline-flex}.hide9{display:none}.fg4{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:640px){.hidem{display:none}.fg4{grid-template-columns:minmax(0,1fr)}}
@media (prefers-reduced-motion: reduce){.sw,.pl,.row-link,.row-link .arr,.btn{transition:none}.mm-in{animation:none}}
"""

FONTS = """<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600;700&amp;family=Instrument+Serif:ital@0;1&amp;display=swap" rel="stylesheet">"""

CHEV = '<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" style="transform: {{nav.chev}}; transition: transform .3s cubic-bezier(.2,.8,.2,1)"><path d="M1.5 3.5 5 7l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>'


def nav_html():
    top = "".join(
        f'<a href="{f}" aria-current="{{{{nav.cur.{f.split(".")[0]}}}}}" style="color: {{{{nav.fg.{f.split(".")[0]}}}}}">{n}</a>'
        for f, n in TOP
    )
    svc = "\n".join(
        f'<a class="mm-link" href="{f}" onClick="{{{{nav.close}}}}"><span class="mm-t sf" style="display: block; font-size: 26px; line-height: 1.1; color: {{{{nav.fg.{f.split(".")[0]}}}}}">{n.replace("Airbnb ", "")[0].upper() + n.replace("Airbnb ", "")[1:]}</span><span style="display: block; font-size: 14px; color: #6A7684; margin-top: 2px">{d}</span></a>'
        for f, n, d in SERVICES
    )
    mob = "\n".join(
        f'<a href="{f}" style="display: block; padding: 12px 0; border-top: 1px solid rgba(11,34,54,.1); text-decoration: none; font-size: 17px">{n}</a>'
        for f, n in [("Management.dc.html", "Airbnb management")] + [(s[0], "&nbsp;&nbsp;&nbsp;" + s[1]) for s in SERVICES] + TOP
    )
    return f"""<!-- Nav: shared by every page. Airbnb management opens a menu of the six services -->
<div style="position: sticky; top: 0; z-index: 100; height: 0">
<nav aria-label="Main" onMouseLeave="{{{{nav.leave}}}}" style="position: relative; background: {{{{navBg}}}}; border-bottom: 1px solid {{{{navLine}}}}; transition: background .3s, border-color .3s">
<div style="height: 68px; display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 0 max(4vw, 20px)">
<a href="Main.dc.html" style="font-size: 22px; font-weight: 700; letter-spacing: -0.02em; text-decoration: none"><span style="color: #0D3A5C">Tru</span><span style="color: #2B6FA3">Host</span></a>
<div class="navl">
<button type="button" onClick="{{{{nav.toggle}}}}" onMouseEnter="{{{{nav.enter}}}}" aria-expanded="{{{{nav.openAria}}}}" aria-controls="mm" style="color: {{{{nav.fg.Management}}}}">Airbnb management {CHEV}</button>
{top}
</div>
<div style="display: flex; align-items: center; gap: 18px">
<a href="Main.dc.html#portal" class="hidem" style="font-size: 15px; color: #33475A; text-decoration: none">Owner login</a>
<a class="btn" href="{{{{nav.ctaHref}}}}" style="min-height: 42px; padding: 0 18px; font-size: 15px">Free estimate</a>
<button type="button" class="ghost navm" onClick="{{{{nav.toggleMob}}}}" aria-expanded="{{{{nav.mobAria}}}}">Menu</button>
</div>
</div>
<sc-if value="{{{{nav.open}}}}" hint-placeholder-val="{{{{ false }}}}">
<div id="mm" class="mm-in" style="position: absolute; left: 0; right: 0; top: 68px; background: #F4F2EC; border-top: 1px solid rgba(11,34,54,.1); border-bottom: 1px solid rgba(11,34,54,.14); box-shadow: 0 30px 60px -40px rgba(11,34,54,.35)">
<div class="wrap g2" style="padding-top: 36px; padding-bottom: 44px">
<div>
<p class="kick" style="margin-bottom: 12px">Airbnb management</p>
<div class="sf" style="font-size: 40px; line-height: 1.02">We run the whole stay, for one 22% plan.</div>
<a class="tl" href="Management.dc.html" onClick="{{{{nav.close}}}}" style="margin-top: 22px">See how management works</a>
</div>
<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 40px">
{svc}
</div>
</div>
</div>
</sc-if>
<sc-if value="{{{{nav.mob}}}}" hint-placeholder-val="{{{{ false }}}}">
<div class="mm-in" style="position: absolute; left: 0; right: 0; top: 68px; background: #F4F2EC; border-bottom: 1px solid rgba(11,34,54,.14); padding: 8px max(4vw, 20px) 24px">
{mob}
</div>
</sc-if>
</nav>
</div>
"""


def footer_html():
    col = lambda title, links: (
        f'<div><div style="font-size: 14px; color: #6A7684; margin-bottom: 12px">{title}</div>'
        + "".join(f'<a href="{f}" style="display: block; padding: 5px 0; text-decoration: none">{n}</a>' for f, n in links)
        + "</div>"
    )
    return f"""<!-- Footer: shared by every page -->
<footer style="border-top: 1px solid rgba(11,34,54,.14); padding: 64px 0 40px; background: #F4F2EC">
<div class="wrap">
<div class="fg4">
<div>
<div style="font-weight: 700; font-size: 24px; letter-spacing: -0.02em"><span style="color: #0D3A5C">Tru</span><span style="color: #2B6FA3">Host</span></div>
<p class="muted" style="margin: 12px 0 0; max-width: 300px; font-size: 15px">Short-term rental management in Chilliwack, BC. One plan, every dollar in plain sight.</p>
</div>
{col("Airbnb management", [("Management.dc.html", "Overview")] + [(f, n.replace("Airbnb ", "")[0].upper() + n.replace("Airbnb ", "")[1:]) for f, n, d in SERVICES])}
{col("Company", [("About.dc.html", "About"), ("Pricing.dc.html", "Pricing"), ("Blog.dc.html", "Blog"), ("Contact.dc.html", "Contact")])}
{col("Owners", [("Main.dc.html#portal", "Owner login"), ("Contact.dc.html", "Free estimate")])}
</div>
<div style="display: flex; flex-wrap: wrap; justify-content: space-between; gap: 16px; margin-top: 56px; padding-top: 22px; border-top: 1px solid rgba(11,34,54,.12); font-size: 14px; color: #6A7684">
<span>Chilliwack, BC</span>
<span style="display: flex; gap: 22px"><a href="Main.dc.html" style="text-decoration: none">Privacy</a><a href="Main.dc.html" style="text-decoration: none">Terms</a></span>
</div>
</div>
</footer>
"""


def cta_band(title="Thinking about your place?", body="Tell us a little about it. We'll come back with an honest estimate, and if it isn't a good fit, we'll say so."):
    return f"""<!-- Closing call to action -->
<section style="background: #0D3A5C; color: #FFFFFF; padding: clamp(90px, 10vw, 150px) 0">
<div class="wrap g2b" style="align-items: end">
<h2 class="h2">{title}</h2>
<div>
<p style="margin: 0; color: #C7D7E6; max-width: 440px">{body}</p>
<a class="btn" href="Contact.dc.html" style="margin-top: 28px; background: #F4F2EC; border-color: #F4F2EC; color: #0D3A5C">Get a free estimate</a>
</div>
</div>
</section>
"""


def nav_js(page):
    """Methods added to every page's logic class. page is this file's base name."""
    keys = [f.split(".")[0] for f, *_ in SERVICES] + [f.split(".")[0] for f, _ in TOP] + ["Management"]
    svc_keys = [f.split(".")[0] for f, *_ in SERVICES]
    return f"""
  navVals(ctaHref) {{
    const s = this.state;
    const page = {json.dumps(page)};
    const keys = {json.dumps(keys)};
    const svcKeys = {json.dumps(svc_keys)};
    const cur = {{}}, fg = {{}};
    keys.forEach(k => {{
      const on = k === page || (k === 'Management' && svcKeys.indexOf(page) >= 0);
      cur[k] = k === page ? 'page' : 'false';
      fg[k] = on ? '#0B2236' : '#33475A';
    }});
    if (svcKeys.indexOf(page) >= 0) fg[page] = '#2B6FA3';
    return {{
      open: !!s.navOpen, openAria: s.navOpen ? 'true' : 'false', mob: !!s.navMob, mobAria: s.navMob ? 'true' : 'false',
      chev: s.navOpen ? 'rotate(180deg)' : 'none', cur, fg, ctaHref: ctaHref || 'Contact.dc.html',
      toggle: () => this.setState({{ navOpen: !this.state.navOpen, navMob: false }}),
      enter: () => {{ clearTimeout(this._navT); this.setState({{ navOpen: true }}); }},
      leave: () => {{ clearTimeout(this._navT); this._navT = setTimeout(() => this.setState({{ navOpen: false }}), 160); }},
      toggleMob: () => this.setState({{ navMob: !this.state.navMob, navOpen: false }}),
      close: () => this.setState({{ navOpen: false, navMob: false }})
    }};
  }}
"""


def page(file, title, search, body, logic, props=None, preview_h=5200, nav_cta="Contact.dc.html"):
    """Assemble a full .dc.html page. logic: the class body after the shared methods. It must
    define renderVals2() returning page values; the shared renderVals merges nav and scroll state."""
    base = file.split(".")[0]
    props = dict(props or {})
    props["$preview"] = {"width": 1440, "height": preview_h}
    pj = json.dumps(props).replace("'", "&#39;").replace("&", "&amp;") if False else json.dumps(props).replace("'", "&#39;")
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="claude:search" content="{search}">
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{FONTS}
<style>{CSS}</style>
</helmet>
<div class="r" ref="{{{{rootRef}}}}">
{nav_html()}
{body}
{footer_html()}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{pj}'>
class Component extends DCLogic {{
  constructor(props) {{
    super(props);
    this.els = {{}};
    this.state = Object.assign({{ y: 0, navOpen: false, navMob: false }}, this.initState ? this.initState(props) : {{}});
    this.onScroll = () => {{
      const vh = Math.max(600, Math.min(window.innerHeight || 900, 1200));
      const n = {{}};
      const e = this.els;
      if (e.root) {{ const y = -e.root.getBoundingClientRect().top; const scrolled = y > 20; if (scrolled !== (this.state.y > 20)) n.y = y; }}
      (this.pins || []).forEach(k => {{
        const el = e[k]; if (!el) return;
        const r = el.getBoundingClientRect();
        const v = Math.min(1, Math.max(0, -r.top / Math.max(r.height - vh, 1)));
        if (Math.abs(v - (this.state[k] || 0)) > 0.002) {{ n[k] = v; n[k + 'Pick'] = -1; }}
      }});
      if (this.extraScroll) Object.assign(n, this.extraScroll());
      if (Object.keys(n).length) this.setState(n);
    }};
  }}
  componentDidMount() {{
    document.addEventListener('scroll', this.onScroll, true);
    window.addEventListener('resize', this.onScroll);
    this.onScroll();
    setTimeout(this.onScroll, 600);
  }}
  componentWillUnmount() {{ document.removeEventListener('scroll', this.onScroll, true); window.removeEventListener('resize', this.onScroll); clearTimeout(this._navT); }}
{nav_js(base)}
  refFor(k) {{ this._refs = this._refs || {{}}; if (!this._refs[k]) this._refs[k] = (el) => {{ this.els[k] = el; }}; return this._refs[k]; }}
  renderVals() {{
    const solid = this.state.y > 20 || this.state.navOpen || this.state.navMob;
    return Object.assign({{
      rootRef: this.refFor('root'),
      navBg: solid ? 'rgba(244,242,236,.97)' : 'rgba(244,242,236,0)',
      navLine: solid ? 'rgba(11,34,54,.1)' : 'rgba(11,34,54,0)',
      nav: this.navVals({json.dumps(nav_cta)})
    }}, this.renderVals2 ? this.renderVals2() : {{}});
  }}
{logic}
}}
</script>
</body>
</html>
"""


def pinned_steps(ref, title, sub, kick="How it works", height=None, n=5, dark=False):
    """A pinned list that opens one step per stretch of scroll. Values come from proc.* in renderVals2."""
    h = height or (n * 560 + 700)
    return f"""<!-- Pinned steps: each stretch of scroll opens the next one -->
<section ref="{{{{{ref}Ref}}}}" style="position: relative; height: {h}px">
<div style="position: sticky; top: 0; height: 100vh; min-height: 600px; max-height: 1200px; overflow: hidden; display: flex; align-items: center; padding-top: 68px">
<div class="wrap g2" style="width: 100%">
<div>
<p class="kick">{kick}</p>
<h2 class="h2">{title}</h2>
<p style="margin: 26px 0 0; max-width: 420px; color: #4A5664">{sub}</p>
<p style="margin: 36px 0 0; font-size: 14px; color: #6A7684; font-variant-numeric: tabular-nums">{{{{{ref}.count}}}}</p>
<div style="margin-top: 10px; width: 180px; height: 1px; background: rgba(11,34,54,.14)"><div style="height: 1px; width: {{{{{ref}.fill}}}}; background: #0B2236"></div></div>
</div>
<div>
<hr class="rule">
<sc-for list="{{{{{ref}.steps}}}}" as="st" hint-placeholder-count="{n}">
<button type="button" onClick="{{{{st.pick}}}}" aria-expanded="{{{{st.selected}}}}" class="svc" style="display: block; width: 100%; text-align: left; background: transparent; border: 0; border-bottom: 1px solid rgba(11,34,54,.14); padding: 20px 0; cursor: pointer; color: #0B2236; position: relative; font: inherit">
<span class="sf sw" style="display: block; font-size: clamp(30px, 3vw, 44px); line-height: 1; color: {{{{st.fg}}}}">{{{{st.title}}}}</span>
<span style="display: grid; grid-template-rows: {{{{st.rows}}}}; transition: grid-template-rows .5s cubic-bezier(.2,.8,.2,1)"><span style="overflow: hidden">
<span style="display: block; margin-top: 12px; max-width: 520px; color: #4A5664">{{{{st.body}}}}</span>
<span style="display: block; margin-top: 10px; font-size: 14px; color: #2B6FA3">{{{{st.log}}}}</span>
</span></span>
<span aria-hidden="true" style="position: absolute; left: 0; bottom: -1px; height: 1px; width: {{{{st.bar}}}}; background: #0B2236"></span>
</button>
</sc-for>
</div>
</div>
</div>
</section>
"""


def pinned_js(ref, steps_expr):
    """JS for renderVals2 that turns scroll progress state[ref] into proc values."""
    return f"""
    const {ref}Data = {steps_expr};
    const {ref}N = {ref}Data.length;
    const {ref}P = this.state.{ref} || 0;
    const {ref}From = Math.min({ref}N - 1, Math.floor({ref}P * {ref}N));
    const {ref}Cur = this.state.{ref}Pick >= 0 ? this.state.{ref}Pick : {ref}From;
    const {ref}Within = Math.min(1, Math.max(0, {ref}P * {ref}N - {ref}From));
    const {ref} = {{
      count: ({ref}Cur + 1) + ' of ' + {ref}N,
      fill: Math.round(({ref}Cur + {ref}Within) / {ref}N * 100) + '%',
      steps: {ref}Data.map((d, i) => {{ const on = i === {ref}Cur; return {{ title: d[0], body: d[1], log: d[2] || '', selected: on ? 'true' : 'false', fg: on ? '#0B2236' : (i < {ref}Cur ? '#6F7B87' : '#A3ACB5'), rows: on ? '1fr' : '0fr', bar: on ? Math.round({ref}Within * 100) + '%' : '0%', pick: () => this.setState({{ {ref}Pick: i }}) }}; }})
    }};
"""
