"""v6 Management, Pricing, About, Contact and Blog: each section with its own motion."""
import json, sys
sys.path.insert(0, '/home/user/thc/src')
import pages as old
import kit
from common import SERVICES
from kit import page, btn, tl, artefact, cta_band, ic, ICONS, statement_card

lab = old.svc_label

kit.CSS += """
.chrome{display:flex;align-items:center;gap:8px;padding:12px 16px;border-bottom:1px solid rgba(11,34,54,.08);background:#F6F5F1;border-radius:14px 14px 0 0;font-size:12px;color:#6A7684}
.chrome i{width:9px;height:9px;border-radius:50%;background:#D5D9DE;display:block}
.pv{position:absolute;inset:0;transition:opacity .5s var(--ease),transform .7s var(--ease)}
.trow{display:flex;gap:28px;will-change:transform}
.tcard{flex:none;width:min(430px,78vw);padding:30px 30px 26px;will-change:transform}
.hl p{transition:color .4s}
.ab-nav [data-step] .t2{color:var(--dim);transition:color .4s}
.ab-nav [data-step][data-on="1"] .t2{color:var(--ink)}
.ab-nav [data-step][data-on="past"] .t2{color:#6F7B87}
.ab-nav .bar3{height:1px;background:rgba(11,34,54,.14);position:relative}
.ab-nav .bar3::after{content:'';position:absolute;left:0;top:0;height:1px;width:calc(var(--w,0)*100%);background:var(--ink)}
.chip{min-height:44px}
"""


def chrome(label):
    return f'<div class="chrome"><i></i><i></i><i></i><span style="margin-left: 8px">TruHost portal · {label}</span></div>'


def faq_html(items):
    return "\n".join(f'<details style="--i: {i}"><summary style="display: flex; justify-content: space-between; gap: 20px; align-items: center; padding: 24px 0; font-size: 20px; font-weight: 500; min-height: 44px">{q}<span class="pl" aria-hidden="true" style="flex: none; width: 34px; height: 34px; border-radius: 50%; border: 1px solid rgba(11,34,54,.16); display: flex; align-items: center; justify-content: center; font-size: 20px; font-weight: 300; color: #2B6FA3; transition: transform .5s var(--ease)">+</span></summary><p style="margin: 0 0 26px; max-width: 600px; color: #4A5664">{a}</p></details>' for i, (q, a) in enumerate(items))


# ---------------- Management ----------------
def management():
    keys = [f.split(".")[0] for f, n, d in SERVICES]
    comp = f"""<div data-pointer class="ld-tilt hide9" style="--d: .2s; position: relative; height: 600px; perspective: 1700px">
<div style="position: absolute; inset: 0; transform-style: preserve-3d; transform: rotateX(calc(8deg - var(--py, 0) * 10deg)) rotateY(calc(-14deg + var(--px, 0) * 14deg)); transition: transform 1s var(--ease)">
<div class="surf" style="position: absolute; left: 0; top: 70px; width: 78%; transform: translateZ(0)">{chrome("Booking management")}{artefact("BookingManagement")}</div>
<div class="surf" style="position: absolute; right: -4%; top: 0; width: 56%; transform: translateZ(90px)">{chrome("Price optimization")}{artefact("PriceOptimization")}</div>
<div style="position: absolute; left: 10%; bottom: 10px; width: 62%; transform: translateZ(180px)"><div class="note" style="box-shadow: var(--e4)">{ic(ICONS["cam"])}<div><div style="font-weight: 600">Clean done</div><div style="color: #6A7684; font-size: 13px">14 photos, room by room</div></div><div style="font-size: 12px; color: #2B6FA3">View</div></div></div>
<div style="position: absolute; right: 2%; bottom: 120px; width: 46%; transform: translateZ(240px)"><div class="note" style="box-shadow: var(--e4)">{ic(ICONS["doc"])}<div><div style="font-weight: 600">March statement</div><div style="color: #6A7684; font-size: 13px">Paid to you $4,820.00</div></div><div style="font-size: 12px; color: #2B6FA3">PDF</div></div></div>
</div>
</div>"""
    previews = "\n".join(f'<div class="pv" style="opacity: {{{{pv{i}.o}}}}; transform: {{{{pv{i}.t}}}}; pointer-events: none"><div class="surf" style="height: 100%; overflow: hidden">{chrome(lab(n))}{artefact(k)}</div></div>' for i, ((f, n, d), k) in enumerate(zip(SERVICES, keys)))
    rows = "\n".join(f'<a class="row-link" href="{f}" style="--i: {i}" onMouseEnter="{{{{hov{i}}}}}" onFocus="{{{{hov{i}}}}}"><span><span class="sf" style="display: block; font-size: clamp(34px, 3.6vw, 54px); line-height: 1.02; color: {{{{fg{i}}}}}; transition: color .4s">{lab(n)}</span><span style="display: block; font-size: 15px; color: #56626F; margin-top: 4px">{d}</span></span><span class="arr" aria-hidden="true" style="font-size: 22px">&rarr;</span></a>' for i, (f, n, d) in enumerate(SERVICES))
    steps = [
        ["Free estimate", "Tell us about your place. We come back with an honest estimate and whether it is a good fit.", "Five short questions", "doc"],
        ["Walkthrough", "We visit, check the place qualifies and note what it needs before guests arrive.", "Walkthrough notes and photos", "cam"],
        ["Licence and setup", "City licence, provincial registration, guest book and anything the place needs.", "Each form and receipt", "key"],
        ["Go live", "Photos, listings on Airbnb, Vrbo and Booking.com, and pricing set night by night.", "Your live listings", "cal"],
        ["First statement", "At month end, a statement where every line traces back to something real.", "Your first PDF statement", "doc"],
    ]
    tcards = "\n".join(f"""<div class="tcard surf" data-tc="{i}" data-step="{i}">
<div style="display: flex; justify-content: space-between; align-items: baseline"><span class="sf" style="font-size: 72px; line-height: .9; color: #0D3A5C">{i + 1:02d}</span><span class="small">Step {i + 1} of 5</span></div>
<h3 class="sf" style="margin: 26px 0 0; font-size: clamp(32px, 2.8vw, 42px); line-height: 1; font-weight: 400">{t}</h3>
<p style="margin: 12px 0 22px; color: #4A5664">{b}</p>
<div class="note">{ic(ICONS[icn])}<div><div style="font-weight: 600">In your portal</div><div style="color: #6A7684; font-size: 13px">{p}</div></div><div></div></div>
</div>""" for i, (t, b, p, icn) in enumerate(steps))
    ticks = "".join(f'<span style="position: absolute; top: -4px; left: {i * 25}%; width: 9px; height: 9px; margin-left: -4px; border-radius: 50%; background: #F4F2EC; border: 1px solid #0B2236"></span>' for i in range(5))
    body = f"""<main>
<!-- HERO: the portal pulled apart in layers; move the pointer to look around it -->
<section style="position: relative; padding: clamp(130px, 13vw, 180px) 0 clamp(70px, 8vw, 110px); overflow: hidden">
<div class="wrap g2" style="align-items: center; grid-template-columns: minmax(0, 6fr) minmax(0, 6fr)">
<div>
<p class="kick ld">Airbnb management in Chilliwack</p>
<h1 class="h1 ld" style="--d: .08s; font-size: clamp(54px, 6.6vw, 108px)">Airbnb management, <span class="it">done in the open.</span></h1>
<p class="lede ld" style="--d: .2s; margin-top: 30px">We run your short-term rental from the listing to the payout, for one plan: 22% of booking revenue. Every booking, receipt and clean shows up in your portal as it happens.</p>
<div class="ld" style="--d: .3s; display: flex; flex-wrap: wrap; gap: 24px; align-items: center; margin-top: 36px">{btn("Get a free estimate", "Contact.dc.html")}{tl("See pricing", "Pricing.dc.html")}</div>
</div>
{comp}
</div>
</section>

<!-- SERVICES INDEX: hover a row and its portal screen turns to face you -->
<section class="sec" style="padding-top: 0">
<div class="wrap g2b" style="align-items: start">
<div>
<p class="kick">What's included</p>
<div data-reveal class="rv-st" style="border-top: 1px solid var(--line)">{rows}</div>
</div>
<div class="hide9" style="position: sticky; top: 120px; height: 520px; perspective: 1600px">{previews}</div>
</div>
</section>

<!-- ONBOARDING: a track that slides sideways as you scroll -->
<section data-scene="track" style="position: relative; height: 380vh; background: #E9E6DD">
<div class="stage" style="display: flex; flex-direction: column; justify-content: safe center; padding: 92px 0 24px; gap: min(40px, 4vh)">
<div class="wrap" style="width: 100%">
<div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 24px">
<div><p class="kick">Getting started</p><h2 class="h2" style="font-size: clamp(36px, min(4.8vw, 8vh), 76px)">How we take on a new place.</h2></div>
<p class="muted" style="max-width: 360px; margin: 0">Most of this happens before your first guest. You can follow every step in your portal.</p>
</div>
<div style="position: relative; height: 1px; background: rgba(11,34,54,.16); margin-top: min(36px, 3.6vh)"><div style="height: 1px; width: calc(var(--p, 0) * 100%); background: #0B2236"></div>{ticks}</div>
</div>
<div style="perspective: 1800px; overflow: visible"><div class="trow" data-row style="padding: 0 max(24px, calc((100vw - 1240px) / 2))">{tcards}</div></div>
</div>
</section>

<!-- TRUPLAN -->
<section class="sec">
<div class="wrap g2" style="align-items: center">
<div><p class="kick">TruPlan</p><h2 class="h2" data-reveal><span class="rv-wipe" style="display: block">One plan covers <span class="it">all of it.</span></span></h2></div>
<div data-reveal class="rv-rise">
<p class="lede">22% of booking revenue. Cleaning is paid by guests, supplies are at cost with receipts, and nothing else is added on top.</p>
<div style="margin-top: 28px">{tl("See what's included and try the statement", "Pricing.dc.html")}</div>
</div>
</div>
</section>
</main>
{cta_band()}"""
    fx = """
    track(el, p) {
      const row = el.querySelector('[data-row]'); if (!row) return;
      const vw = window.innerWidth || 1440;
      const max = Math.max(0, row.scrollWidth - vw);
      const t = this.cl((p - 0.04) / 0.9);
      row.style.transform = 'translate3d(' + (-t * max).toFixed(1) + 'px,0,0)';
      const cards = row.querySelectorAll('[data-tc]');
      let best = 0, bd = 1e9;
      cards.forEach((c, i) => {
        const r = c.getBoundingClientRect();
        const d = ((r.left + r.width / 2) - vw / 2) / vw;
        if (Math.abs(d) < bd) { bd = Math.abs(d); best = i; }
        c.style.transform = 'rotateY(' + (-d * 22).toFixed(2) + 'deg) translateZ(' + (-Math.abs(d) * 120).toFixed(1) + 'px)';
        c.style.opacity = (1 - Math.min(0.5, Math.abs(d) * 0.5)).toFixed(3);
      });
      el.style.setProperty('--p', t.toFixed(4));
    },"""
    logic = f"""
  initState() {{ return {{ hov: 0 }}; }}
  renderVals2() {{
    const h = this.state.hov, out = {{}};
    for (let i = 0; i < 6; i++) {{
      const d = i - h;
      out['pv' + i] = {{ o: i === h ? '1' : '0', t: i === h ? 'none' : 'translateY(' + (d > 0 ? 40 : -40) + 'px) rotateX(' + (d > 0 ? -12 : 12) + 'deg) scale(.96)' }};
      out['fg' + i] = i === h ? '#0B2236' : '#33475A';
      out['hov' + i] = () => {{ if (this.state.hov !== i) this.setState({{ hov: i }}); }};
    }}
    return out;
  }}"""
    return page("Management.dc.html", "Airbnb management in Chilliwack | TruHost",
                "TruHost mockup: Airbnb management overview with a layered 3D portal hero, a services index whose portal preview turns on hover, and a sideways onboarding track driven by scroll.",
                body, logic, scene_fx=fx, preview_h=5600)


# ---------------- Pricing ----------------
def pricing():
    rows = [
        ["Listing set-up and photos", "Included", ""], ["Nightly pricing", "Included", ""], ["Guest messages and screening", "Included", ""],
        ["Guest book", "Included", "Printing at cost [TO CONFIRM]"], ["Licensing paperwork", "Included", "Government fees at cost [TO CONFIRM]"],
        ["Owner portal and monthly statement", "Included", ""],
        ["Cleaning after each stay", "Paid by guests", "The guest cleaning fee comes to us, because we pay the cleaners"],
        ["Owner stays", "Cleaning charge", "A standard cleaning charge per stay"], ["Supplies and restocking", "At cost", "Every receipt in your portal"],
        ["Repairs", "Your approval first", "Anything over [AMOUNT TO CONFIRM] waits for your yes"],
        ["Interior design", "Quoted per project", "Purchases at cost, nothing bought before you approve"],
    ]
    table = "\n".join(f'<div style="--i: {i}; display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) minmax(0, 1.6fr); gap: 20px; padding: 18px 0; border-top: 1px solid rgba(11,34,54,.14); font-size: 17px; align-items: baseline"><span>{a}</span><span style="color: {"#0D3A5C" if b == "Included" else "#0B2236"}; font-weight: {600 if b == "Included" else 400}">{("<span style=\"display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: #0D3A5C; margin-right: 10px; vertical-align: middle\"></span>" if b == "Included" else "") + b}</span><span style="color: #56626F; font-size: 15px">{c}</span></div>' for i, (a, b, c) in enumerate(rows))
    faq = [
        ["What does the 22% include?", "Listing, pricing, guest messages, cleaning management, restocking, maintenance coordination and your monthly statement. Supplies are passed through at cost, with receipts."],
        ["What counts as booking revenue?", "What Airbnb, Vrbo and Booking.com pay out, minus the guest cleaning fee. The 22% is worked out on that."],
        ["Who gets the guest cleaning fee?", "It comes to TruHost, because we pay the cleaners. It is left out of booking revenue, so the 22% never applies to it."],
        ["When do I get paid?", "Each month ends with a statement before funds are released. [PAYOUT DATE TO CONFIRM]"],
        ["Is there a contract or minimum term?", "[TO CONFIRM]"], ["Are there set-up fees?", "[TO CONFIRM]"],
    ]
    line = lambda k, v, cls="muted": f'<div class="{cls}" style="display: flex; justify-content: space-between; padding: 12px 0; border-top: 1px solid rgba(11,34,54,.12)"><span>{k}</span><span>{v}</span></div>'
    body = f"""<main>
<!-- HERO: the statement card lifts off the page; drag to change it -->
<section style="position: relative; padding: clamp(130px, 13vw, 180px) 0 clamp(80px, 9vw, 130px); overflow: hidden">
<div class="wrap g2b" style="align-items: center; position: relative">
<div>
<p class="kick ld">Pricing</p>
<h1 class="h1 ld" style="--d: .08s">One plan. <span class="it">22% of booking revenue.</span></h1>
<p class="lede ld" style="--d: .2s; margin-top: 32px">No set-up menu, no markups, no line you can't trace. Drag the numbers to see a month's statement.</p>
</div>
<div class="ld-tilt" style="--d: .25s">
<div data-tilt="6" class="tilt sheen surf" style="padding: clamp(24px, 3vw, 38px)">
<div class="z1" style="display: flex; justify-content: space-between; align-items: flex-start; gap: 12px">
<div><div style="font-weight: 600">Owner statement</div><div style="font-size: 13px; color: #6A7684; margin-top: 2px">Example month. Drag to try your own numbers.</div></div>
<button type="button" onClick="{{{{resetCalc}}}}" class="ghost">Reset</button>
</div>
<div class="z1" style="margin-top: 26px">
<label for="rev" style="display: flex; justify-content: space-between; font-size: 15px" class="muted">Booking revenue<span style="color: #0B2236; font-variant-numeric: tabular-nums">{{{{calc.rev}}}}</span></label>
<input id="rev" type="range" min="1000" max="15000" step="10" value="{{{{calc.revRaw}}}}" onInput="{{{{setRev}}}}" style="--v: {{{{calc.revPct}}}}">
<label for="exp" style="display: flex; justify-content: space-between; font-size: 15px; margin-top: 10px" class="muted">Supplies for your place<span style="color: #0B2236; font-variant-numeric: tabular-nums">{{{{calc.exp}}}}</span></label>
<input id="exp" type="range" min="0" max="600" step="0.4" value="{{{{calc.expRaw}}}}" onInput="{{{{setExp}}}}" style="--v: {{{{calc.expPct}}}}">
</div>
<div class="z1" style="margin-top: 22px; font-variant-numeric: tabular-nums; font-size: 15px">
{line("Booking revenue", "{{calc.rev}}", "")}{line("TruPlan, 22%", "{{calc.fee}}")}{line("Supplies, at cost, with receipts", "{{calc.expNeg}}")}
</div>
<div class="z2" style="display: flex; justify-content: space-between; align-items: baseline; padding: 18px 0 0; border-top: 1px solid #0B2236"><span style="font-weight: 600">Paid to you</span><span class="sf" style="font-size: clamp(48px, 5vw, 72px); line-height: 1; font-variant-numeric: tabular-nums">{{{{calc.net}}}}</span></div>
<p class="z1" style="margin: 16px 0 0; font-size: 13px; color: #6A7684">Starts on our worked example. An illustration, not an estimate for your property.</p>
</div>
</div>
</div>
</section>

<!-- LINE BY LINE: rows land one after another -->
<section class="sec" style="background: #E9E6DD">
<div class="wrap">
<div class="g2" style="align-items: end"><div data-reveal class="rv-rise"><p class="kick">Line by line</p><h2 class="h2">What's in, what's at cost.</h2></div><p class="lede rv-rise" data-reveal>If it isn't on this list, it isn't on your statement.</p></div>
<div role="table" aria-label="What TruPlan covers" style="margin-top: 56px; border-bottom: 1px solid rgba(11,34,54,.14)">
<div role="row" style="display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) minmax(0, 1.6fr); gap: 20px; padding: 0 0 12px; font-size: 14px; color: #6A7684"><span role="columnheader">Service</span><span role="columnheader">How it's paid</span><span role="columnheader">Notes</span></div>
<div data-reveal class="rv-st">{table}</div>
</div>
</div>
</section>

<!-- QUESTIONS -->
<section class="sec">
<div class="wrap g2">
<div data-reveal class="rv-rise"><p class="kick">Questions</p><h2 class="h2">About the money.</h2><div style="margin-top: 32px">{tl("Ask us anything", "Contact.dc.html")}</div></div>
<div data-reveal class="faq rv-st">{faq_html(faq)}<hr class="rule"></div>
</div>
</section>
</main>
{cta_band("See your own numbers.", "Tell us about your place and we'll send an estimate of what it could earn, and what TruPlan would cost.")}"""
    logic = """
  initState() { return { rev: 6320, exp: 109.6 }; }
  renderVals2() {
    const s = this.state;
    const money = (n) => '$' + n.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const fee = s.rev * 0.22, net = s.rev - fee - s.exp;
    const calc = { rev: money(s.rev), revRaw: String(s.rev), revPct: ((s.rev - 1000) / 140).toFixed(1) + '%', exp: money(s.exp), expRaw: String(s.exp), expPct: (s.exp / 6).toFixed(1) + '%', expNeg: '-' + money(s.exp), fee: '-' + money(fee), net: money(net) };
    return { calc, setRev: (e) => this.setState({ rev: Number(e.target.value) }), setExp: (e) => this.setState({ exp: Number(e.target.value) }), resetCalc: () => this.setState({ rev: 6320, exp: 109.6 }) };
  }"""
    return page("Pricing.dc.html", "Pricing | TruHost",
                "TruHost mockup pricing page: a tilting owner statement you can drag, a line-by-line list of what is included or at cost that lands row by row, and money questions.",
                body, logic, preview_h=4400)


# ---------------- About ----------------
def about():
    ch = old.CHAPTERS
    nav = "\n".join(f'<a href="#ch-{i}" data-step="{i}" style="display: grid; grid-template-columns: minmax(0, 1fr) 60px; gap: 12px; align-items: center; padding: 11px 0; border-top: 1px solid rgba(11,34,54,.12); text-decoration: none; font-size: 15px; min-height: 44px"><span class="t2">{t}</span><span class="bar3"></span></a>' for i, (t, _) in enumerate(ch))
    story = "\n".join(f'<section id="ch-{i}" data-ch="{i}" style="padding: 0 0 clamp(70px, 8vw, 110px)"><h2 class="sf" style="margin: 0 0 22px; font-size: clamp(40px, 4.2vw, 60px); line-height: 1; font-weight: 400">{t}</h2>' + "".join(f'<p data-hl style="margin: 0 0 18px; font-size: clamp(19px, 1.5vw, 22px); line-height: 1.6; color: #2F3E4D; max-width: 640px">{p}</p>' for p in ps) + "</section>" for i, (t, ps) in enumerate(ch))
    body = f"""<main>
<!-- HERO: the photo drifts against the page as you scroll -->
<section style="padding: clamp(130px, 13vw, 180px) 0 clamp(70px, 8vw, 110px); overflow: hidden">
<div class="wrap g2b" style="align-items: end">
<div>
<p class="kick ld">About us</p>
<h1 class="h1 ld" style="--d: .08s">Two locals, running rentals <span class="it">the way we'd want ours run.</span></h1>
<p class="small ld" style="--d: .2s; margin-top: 26px">Sample story for the mockup. Your real one replaces it.</p>
</div>
<div class="ld-tilt" style="--d: .2s" data-par>
<div data-tilt="7" class="tilt surf" style="aspect-ratio: 4 / 5; overflow: hidden; transform: perspective(1200px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg)) translateY(calc(var(--y, 0) * -40px))">
<div data-picture-slot="about-photo" style="position: absolute; inset: -8% 0; background: linear-gradient(160deg, #DCE8F2, #C3D3E1); transform: translateY(calc(var(--y, 0) * 40px)); display: flex; align-items: flex-end; padding: 26px; font-size: 14px; color: #33475A">Photo of Adam and [NAME]</div>
</div>
</div>
</div>
</section>

<!-- STORY: the line you're reading lights up; the index keeps your place -->
<section data-scene="story" style="padding: 0 0 clamp(60px, 6vw, 100px)">
<div class="wrap" style="display: flex; flex-wrap: wrap; gap: clamp(40px, 6vw, 110px); align-items: flex-start">
<nav aria-label="Chapters" class="hide9 ab-nav" style="flex: 0 0 280px; position: sticky; top: 120px">{nav}</nav>
<div class="hl" style="flex: 999 1 560px; min-width: 0">
{story}
<div style="display: flex; flex-wrap: wrap; gap: 24px; align-items: center">{btn("Tell us about your place", "Contact.dc.html")}{tl("See what we do", "Management.dc.html")}</div>
</div>
</div>
</section>
</main>
{cta_band()}"""
    fx = """
    story(el) {
      const vh = window.innerHeight || 900;
      let cur = 0, within = 0;
      el.querySelectorAll('[data-ch]').forEach((c, i) => { const r = c.getBoundingClientRect(); if (r.top < vh * 0.45) { cur = i; within = this.cl((vh * 0.45 - r.top) / Math.max(r.height, 1)); } });
      this.markSteps(el, cur, within);
      el.querySelectorAll('[data-hl]').forEach(p => {
        const r = p.getBoundingClientRect();
        const d = Math.abs((r.top + r.height / 2) - vh * 0.48) / (vh * 0.5);
        const v = 1 - this.cl(d);
        const c = Math.round(150 - v * 103);
        p.style.color = 'rgb(' + Math.round(c * 0.75) + ',' + Math.round(c * 0.85) + ',' + Math.round(c * 0.98) + ')';
      });
    },"""
    logic = """
  renderVals2() { return {}; }"""
    return page("About.dc.html", "About | TruHost",
                "TruHost mockup about page: a parallax photo, and a sample story in eight chapters where the paragraph being read lights up and a sticky chapter index fills as you go.",
                body, logic, scene_fx=fx, preview_h=6400)


# ---------------- Contact ----------------
def contact():
    html = old.contact()
    a = html.index("<main>"); b = html.index("</main>") + len("</main>")
    main = html[a:b]
    main = main.replace('<p class="kick">Contact</p>\n<h1 class="h1">', '<p class="kick ld">Contact</p>\n<h1 class="h1 ld" style="--d: .08s">')
    main = main.replace('<p class="lede" style="margin-top: 28px">', '<p class="lede ld" style="--d: .18s; margin-top: 28px">')
    main = main.replace('<dl style="margin: 48px 0 0">', '<dl data-reveal class="rv-sx" style="margin: 48px 0 0">')
    main = main.replace('<div style="background: #FBFAF7; border: 1px solid rgba(11,34,54,.12); border-radius: 4px; padding: clamp(26px, 3.4vw, 48px); box-shadow: 0 50px 90px -70px rgba(11,34,54,.6)">',
                        '<div class="ld-tilt" style="--d: .22s"><div class="surf" style="padding: clamp(26px, 3.4vw, 48px); box-shadow: var(--e4)">')
    main = main.replace('</form>\n</sc-if>\n</div>\n</div>\n</section>', '</form>\n</sc-if>\n</div></div>\n</div>\n</section>')
    nxt = [("We read it", "One of us reads every message. No forms routed to a call centre."), ("We call or write back", "With questions about the place, or an honest no if it isn't a fit. [REPLY TIME TO CONFIRM]"), ("A walkthrough", "If it looks like a fit, we visit, check it qualifies in Chilliwack and send an estimate.")]
    nh = "".join(f'<div style="--i: {i}; display: grid; grid-template-columns: 80px minmax(0, 1fr) minmax(0, 1.4fr); gap: 24px; padding: 26px 0; border-top: 1px solid rgba(11,34,54,.16); align-items: baseline"><span class="sf" style="font-size: 44px; line-height: 1; color: #0D3A5C">{i + 1:02d}</span><span class="sf" style="font-size: clamp(28px, 2.4vw, 36px); line-height: 1.05">{t}</span><span class="muted">{d}</span></div>' for i, (t, d) in enumerate(nxt))
    main = main.replace("</main>", f"""<!-- WHAT HAPPENS NEXT: three rows that land in turn -->
<section class="sec" style="background: #E9E6DD">
<div class="wrap">
<div data-reveal class="rv-rise"><p class="kick">What happens next</p><h2 class="h2">After you press send.</h2></div>
<div data-reveal class="rv-st" style="margin-top: 48px; border-bottom: 1px solid rgba(11,34,54,.16)">{nh}</div>
</div>
</section>
</main>""")
    logic = html[html.index("  initState()"):html.index("\n}\n</script>")]
    return page("Contact.dc.html", "Contact | TruHost",
                "TruHost mockup contact page: details that slide in, a raised form card that changes with the topic and shows a thank-you state, and what happens next.",
                main, logic.replace("renderVals2() {", "renderVals2() {", 1), preview_h=2600)


# ---------------- Blog ----------------
def blog():
    html = old.blog()
    a = html.index("<main>"); b = html.index("</main>") + len("</main>")
    main = html[a:b]
    main = main.replace('<h1 class="h1">', '<h1 class="h1 ld" style="--d: .05s">').replace('<p class="lede">What we learn', '<p class="lede ld" style="--d: .18s">What we learn')
    main = main.replace('<a href="Blog.dc.html" class="g2b" style="text-decoration: none; margin-top: 48px; align-items: center">',
                        '<a href="Blog.dc.html" class="g2b" data-reveal style="text-decoration: none; margin-top: 48px; align-items: center">')
    main = main.replace('<div style="aspect-ratio: 16 / 10; border-radius: 4px; overflow: hidden; border: 1px solid rgba(11,34,54,.1)">',
                        '<div class="rv-tilt"><div data-tilt="6" class="tilt sheen surf" data-par style="aspect-ratio: 16 / 10; overflow: hidden; position: relative"><div style="position: absolute; inset: -10% 0; transform: translateY(calc(var(--y, 0) * 50px))">')
    main = main.replace('</svg></div>\n<div>\n<div class="small">{{feat.cat}}', '</svg></div></div></div>\n<div class="rv-rise">\n<div class="small">{{feat.cat}}')
    main = main.replace('<div style="margin-top: 72px; border-top: 1px solid rgba(11,34,54,.14)">', '<div data-reveal class="rv-st" style="margin-top: 72px; border-top: 1px solid rgba(11,34,54,.14)">')
    main = main.replace('<a class="row-link" href="Blog.dc.html" style="grid-template-columns: 120px minmax(0, 1fr) auto">', '<a class="row-link" href="Blog.dc.html" style="--i: {{p.i}}; grid-template-columns: 120px minmax(0, 1fr) auto">')
    logic = html[html.index("  initState()"):html.index("\n}\n</script>")]
    logic = logic.replace("const rest = shown.slice(1).map(p => ({ title: p[0], cat: p[1], read: p[2], date: p[3] }));", "const rest = shown.slice(1).map((p, i) => ({ title: p[0], cat: p[1], read: p[2], date: p[3], i: String(i) }));")
    body = main + "\n" + cta_band("Rather we just ran it?", "Reading about licensing and pricing is one thing. Tell us about your place and we'll handle the rest.")
    return page("Blog.dc.html", "Blog | TruHost",
                "TruHost mockup blog index: a featured post whose picture tilts and drifts, topic filters with counts, and sample posts that land in turn.",
                body, logic, preview_h=3200)


def build_all():
    return {"Management.dc.html": (management(), "Airbnb management", 5600), "Pricing.dc.html": (pricing(), "Pricing", 4400),
            "About.dc.html": (about(), "About", 6400), "Contact.dc.html": (contact(), "Contact", 2600), "Blog.dc.html": (blog(), "Blog", 3200)}
