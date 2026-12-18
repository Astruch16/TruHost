"""v6 service pages: product hero with depth, revealed widget, a portal notification stack that builds as you scroll."""
import json, sys
sys.path.insert(0, '/home/user/thc/src')
import services as old
from common import SERVICES
import kit
from kit import page, btn, tl, artefact, cta_band, ic, ICONS

lab = lambda n: n.replace("Airbnb ", "")[0].upper() + n.replace("Airbnb ", "")[1:]
STEP_ICON = {"InteriorDesign": ["doc", "doc", "tag", "sofa", "cam"], "GuestBooks": ["key", "book", "book", "doc"],
             "Cleaning": ["cal", "chk", "cam", "doc"], "PriceOptimization": ["tag", "cal", "tag", "doc"],
             "Licensing": ["chk", "doc", "doc", "key", "cal"], "BookingManagement": ["cal", "book", "key", "chk"]}

CSS_EXTRA = """
.nstack{position:relative;height:min(470px,56vh)}
.nstack .nc{position:absolute;left:0;right:0;top:86px;will-change:transform,opacity;transform-origin:50% 0}
.nframe{position:absolute;inset:0;border-radius:var(--r-dev);background:#F6F5F1;border:1px solid rgba(11,34,54,.1);box-shadow:var(--e3);overflow:hidden}
.nfoot{position:absolute;left:22px;right:22px;bottom:18px;display:flex;justify-content:space-between;font-size:13px;color:#56626F}
"""

kit.CSS += CSS_EXTRA


def sub_of(s):
    t = s[2].replace("In your portal: ", "")
    t = t[0].upper() + t[1:]
    return "Added to your portal" if t.lower() == s[0].lower() else t


def proc_scene(key, steps, title, sub):
    n = len(steps)
    icons = STEP_ICON.get(key, ["chk"] * n)
    lst = "\n".join(f"""<div class="stp" data-step="{i}">
<button type="button" class="stp-btn" onClick="{{{{jump{i}}}}}"><span class="t">{s[0]}</span></button>
<div class="b"><span><span style="display: block; margin-top: 10px; max-width: 460px; color: #4A5664">{s[1]}</span></span></div>
<span class="bar"></span></div>""" for i, s in enumerate(steps))
    cards = "\n".join(f"""<div class="nc" data-card="{i}"><div class="note" style="box-shadow: var(--e3)">{ic(ICONS[icons[i % len(icons)]])}<div><div style="font-weight: 600">{s[0]}</div><div style="color: #6A7684; font-size: 13px">{sub_of(s)}</div></div><div style="font-size: 12px; color: #2B6FA3">Just now</div></div></div>""" for i, s in enumerate(steps))
    return f"""<!-- HOW IT WORKS: each scroll adds the next update to a portal feed -->
<section id="how" data-scene="proc" style="position: relative; height: calc({n} * 80vh + 100vh)">
<div class="stage" style="display: flex; align-items: safe center; padding: 92px 0 24px">
<div class="wrap g2" style="width: 100%; align-items: center">
<div>
<p class="kick">How it works</p>
<h2 class="h2" style="font-size: clamp(36px, min(4.8vw, 8vh), 76px)">{title}</h2>
<p style="margin: min(20px, 2.4vh) 0 min(26px, 3vh); max-width: 440px; color: #4A5664">{sub}</p>
<div style="border-top: 1px solid var(--line)">{lst}</div>
</div>
<div class="hide9 nstack">
<div class="nframe" data-frame>
<div style="display: flex; align-items: center; gap: 8px; padding: 14px 18px; border-bottom: 1px solid rgba(11,34,54,.08); font-size: 12px; color: #6A7684"><span style="width: 9px; height: 9px; border-radius: 50%; background: #D5D9DE"></span><span style="width: 9px; height: 9px; border-radius: 50%; background: #D5D9DE"></span><span style="width: 9px; height: 9px; border-radius: 50%; background: #D5D9DE"></span><span style="margin-left: 8px">TruHost portal · Activity</span></div>
<div style="padding: 18px 22px 0; font-weight: 600; font-size: 15px">Updates for your place</div>
<div class="nfoot"><span><span data-count>0</span> of {n} done</span><span>Every update stays in your portal</span></div>
</div>
<div style="position: absolute; inset: 0 22px 50px; perspective: 1400px; overflow: hidden">{cards}</div>
</div>
</div>
</div>
</section>"""


PROC_FX = """
    proc(el, p) {
      const cards = el.querySelectorAll('[data-card]'), n = cards.length;
      const s = Math.min(n - 0.001, p * n * 1.05), cur = Math.floor(s), f = s - cur;
      this.markSteps(el, cur, f);
      const a = []; for (let i = 0; i < n; i++) a.push(this.sm((s - i) / 0.35));
      cards.forEach(k => {
        const i = Number(k.dataset.card);
        let below = 0; for (let j = i + 1; j < n; j++) below += a[j];
        const ai = a[i];
        const y = -(1 - ai) * 56 + below * 64, sc = 1 - below * 0.035, rx = -(1 - ai) * 24;
        k.style.transform = 'translateY(' + y.toFixed(1) + 'px) rotateX(' + rx.toFixed(1) + 'deg) scale(' + sc.toFixed(3) + ')';
        k.style.opacity = Math.max(0, Math.min(ai, 1 - Math.max(0, below - 2.2) * 0.8)).toFixed(3);
        k.style.zIndex = String(10 + i);
      });
      const cnt = el.querySelector('[data-count]'); const v = String(Math.min(n, cur + (f > 0.35 ? 1 : 0)));
      if (cnt && cnt.textContent !== v) cnt.textContent = v;
    },"""


def build_service(file, name, line, idx):
    key = file.split(".")[0]
    c = old.SVC[key]
    whtml, wjs, wstate = c["widget"]
    nxt = SERVICES[(idx + 1) % len(SERVICES)]
    facts = "\n".join(f'<div style="--i: {i}; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 20px; padding: 20px 0; border-top: 1px solid rgba(11,34,54,.16); font-size: 16px"><dt class="muted">{k}</dt><dd style="margin: 0">{v}</dd></div>' for i, (k, v) in enumerate(c["facts"]))
    faq = "\n".join(f'<details style="--i: {i}"><summary style="display: flex; justify-content: space-between; gap: 20px; align-items: center; padding: 24px 0; font-size: 20px; font-weight: 500; min-height: 44px">{q}<span class="pl" aria-hidden="true" style="flex: none; width: 34px; height: 34px; border-radius: 50%; border: 1px solid rgba(11,34,54,.16); display: flex; align-items: center; justify-content: center; font-size: 20px; font-weight: 300; color: #2B6FA3; transition: transform .5s var(--ease)">+</span></summary><p style="margin: 0 0 26px; max-width: 600px; color: #4A5664">{a}</p></details>' for i, (q, a) in enumerate(c["faq"]))
    others = "\n".join(f'<a class="row-link" href="{f}" style="--i: {i}"><span class="sf" style="font-size: clamp(28px, 2.6vw, 38px); line-height: 1.05">{lab(n)}</span><span class="arr" aria-hidden="true">&rarr;</span></a>'
                       for i, (f, n, d) in enumerate([s for s in SERVICES if s[0] not in (file, nxt[0])]))
    body = f"""<main>
<!-- HERO: the service as it shows up in the portal, in depth -->
<section style="position: relative; padding: clamp(140px, 14vw, 200px) 0 clamp(80px, 9vw, 130px); overflow: hidden">
<div class="wrap g2b" style="align-items: center; position: relative">
<div>
<nav aria-label="Breadcrumb" class="small ld" style="--d: 0s"><a href="Management.dc.html" style="text-decoration: none">Airbnb management</a><span aria-hidden="true" style="margin: 0 10px">/</span><span aria-current="page" style="color: #0B2236">{c["crumb"]}</span></nav>
<h1 class="h1 ld" style="--d: .08s; margin-top: 28px; font-size: clamp(52px, 6.4vw, 104px)">{c["h1"]}</h1>
<p class="lede ld" style="--d: .2s; margin-top: 30px">{c["intro"]}</p>
<div class="ld" style="--d: .3s; display: flex; flex-wrap: wrap; gap: 24px; align-items: center; margin-top: 36px">{btn("Get a free estimate", "Contact.dc.html")}{tl("How it works", "#how")}</div>
</div>
<div class="ld-tilt" style="--d: .25s">
<div data-tilt="9" class="tilt sheen surf" style="overflow: visible; background: #FBFAF7">
<div style="display: flex; align-items: center; gap: 8px; padding: 12px 16px; border-bottom: 1px solid rgba(11,34,54,.08); background: #F6F5F1; border-radius: 14px 14px 0 0; font-size: 12px; color: #6A7684"><span style="width: 9px; height: 9px; border-radius: 50%; background: #D5D9DE"></span><span style="width: 9px; height: 9px; border-radius: 50%; background: #D5D9DE"></span><span style="width: 9px; height: 9px; border-radius: 50%; background: #D5D9DE"></span><span style="margin-left: 8px">TruHost portal · {c["crumb"]}</span></div>
{artefact(key)}
</div>
<p class="small" style="margin: 16px 0 0; color: #6A7684">Illustration of the owner portal. Real screens to come.</p>
</div>
</div>
</section>
<!-- TRY IT: the example rises into place as it enters -->
<div data-reveal class="rv-tilt">{whtml}</div>
{proc_scene(key, c["steps"], c["steps_title"], c["steps_sub"])}
<!-- THE DETAILS: rows slide in one after another -->
<section class="sec" style="background: #E9E6DD">
<div class="wrap g2" style="align-items: start">
<div data-reveal class="rv-rise"><p class="kick">The details</p><h2 class="h2">What you can count on.</h2></div>
<dl data-reveal class="rv-sx" style="margin: 0">{facts}</dl>
</div>
</section>
<!-- QUESTIONS -->
<section class="sec">
<div class="wrap g2">
<div data-reveal class="rv-rise"><p class="kick">Questions</p><h2 class="h2">About {c["crumb"].lower()}.</h2><div style="margin-top: 32px">{tl("Ask us anything", "Contact.dc.html")}</div></div>
<div data-reveal class="faq rv-st">{faq}<hr class="rule"></div>
</div>
</section>
<!-- NEXT: the next service slides in from the side -->
<section style="padding: 0 0 var(--sec); overflow: hidden">
<div class="wrap g2">
<div data-reveal class="rv-x"><p class="kick">Next</p><a href="{nxt[0]}" class="sf" style="display: block; font-size: clamp(44px, 5vw, 76px); line-height: 1; text-decoration: none">{lab(nxt[1])}&nbsp;<span aria-hidden="true">&rarr;</span></a><p class="muted" style="margin: 14px 0 0; max-width: 380px">{nxt[2]}</p></div>
<div data-reveal class="rv-st"><div class="small" style="margin-bottom: 4px">The rest of Airbnb management</div>{others}</div>
</div>
</section>
</main>
{cta_band()}"""
    n = len(c["steps"])
    logic = f"""
  initState() {{ return {json.dumps(dict(wstate))}; }}
  renderVals2() {{
{wjs}
    const out = {{ w }};
    const sc = () => this.els.root && this.els.root.querySelector('[data-scene="proc"]');
    for (let i = 0; i < {n}; i++) out['jump' + i] = () => this.scrollToStep(sc(), i, {n});
    return out;
  }}"""
    title = f"{name} | TruHost"
    search = f"TruHost service page mockup for {name.lower()} in Chilliwack: product hero in depth, an interactive example, a portal feed that builds as you scroll, details, questions and the next service."
    return page(file, title, search, body, logic, scene_fx=PROC_FX, preview_h=6400)


def build_all():
    return {f: (build_service(f, n, d, i), lab(n), 6400) for i, (f, n, d) in enumerate(SERVICES)}
