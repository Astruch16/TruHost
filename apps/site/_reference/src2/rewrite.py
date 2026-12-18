"""Home page: one scene per section."""
import json
from kit import page, btn, tl, artefact, portal_scene, PORTAL_FX, cta_band
from common import SERVICES

LISTINGS = [
    ['Cedar Ridge Cabin', 'Chilliwack', 2, '$189', 'Airbnb'], ['Cultus Lake A-Frame', 'Cultus Lake', 3, '$245', 'Vrbo'], ['Lakefront Condo', 'Harrison', 2, '$210', 'Booking.com'],
    ['Ryder Lake Farmhouse', 'Chilliwack', 4, '$320', 'Airbnb'], ['Vedder River Suite', 'Chilliwack', 1, '$129', 'Airbnb'], ['Downtown Loft', 'Chilliwack', 1, '$139', 'Booking.com'],
    ['Sumas Mountain Retreat', 'Abbotsford', 3, '$265', 'Vrbo'], ['Mount Thom Townhouse', 'Chilliwack', 3, '$199', 'Airbnb'], ['River Cottage', 'Hope', 2, '$169', 'Vrbo'],
    ['Orchard House', 'Agassiz', 3, '$229', 'Airbnb'], ['Promontory View Home', 'Chilliwack', 4, '$289', 'Booking.com'], ['Lindell Beach Cabin', 'Cultus Lake', 2, '$219', 'Vrbo'],
    ['Garrison Village Flat', 'Chilliwack', 2, '$159', 'Airbnb'], ['Fraser River Lodge', 'Agassiz', 5, '$410', 'Vrbo'], ['Hot Springs Bungalow', 'Harrison', 2, '$185', 'Airbnb'],
    ['Columbia Valley Barn', 'Cultus Lake', 3, '$275', 'Booking.com'], ['Sardis Garden Suite', 'Chilliwack', 1, '$119', 'Airbnb'], ['Hatzic Lake House', 'Mission', 3, '$239', 'Vrbo'],
    ['Elk Creek Chalet', 'Chilliwack', 4, '$305', 'Airbnb'], ['Kent Farm Stay', 'Agassiz', 2, '$175', 'Booking.com'], ['Chilliwack Lake Hideaway', 'Chilliwack', 2, '$199', 'Vrbo'],
    ['Yarrow Cottage', 'Chilliwack', 2, '$155', 'Airbnb'], ['Rosedale Guest House', 'Chilliwack', 3, '$215', 'Booking.com'], ['Bridal Falls Retreat', 'Rosedale', 4, '$295', 'Vrbo'],
]
SCENES = [
    ['#CFE2F1', '#EEF4F8', '#A9C0D2', '#7FA39A', '#5E857A', '#2F5A55', '#F3EFE6', '#0D3A5C', '#DCE8F5'],
    ['#C4C0DE', '#ECE8F3', '#A4A3C8', '#7484A9', '#52648A', '#2E3E66', '#EDE7F2', '#1F3557', '#F4EEDD'],
    ['#DCE6EF', '#F6F7F8', '#BCCBD8', '#95AEC0', '#6F8EA4', '#3E5D75', '#FFFFFF', '#2B6FA3', '#DCE8F5'],
    ['#D6E4D6', '#F1F5EF', '#B3CAB6', '#8BAA92', '#698E75', '#345C49', '#F7F4EC', '#0D3A5C', '#E6EEF5'],
    ['#0F3A5A', '#2B6A99', '#1D4A6E', '#163B58', '#0F2D45', '#0A2236', '#C9D8E6', '#07192A', '#F1E9D2'],
]
NOTES = [
    ['Owner statement', 'Ready to download', 'March, every line traceable', '#0D3A5C', '#FFFFFF', '#A9C4DB'],
    ['Clean done', '14 photos, room by room', 'Before and after', '#FBFAF7', '#0B2236', '#6A7684'],
    ['Next guest', 'Friday, 4 PM check-in', 'Messages answered by us', '#E4E0F0', '#0B2236', '#5F5A7A'],
    ['Receipt added', 'Supplies, at cost', 'Attached to this month', '#FBFAF7', '#0B2236', '#6A7684'],
    ['TruPlan', '22% of booking revenue', 'One plan, nothing hidden', '#BFE3FF', '#07192A', '#33536E'],
    ['Owner stay', 'Booked for the long weekend', 'Same calendar as guests', '#DCE6D9', '#0B2236', '#4F6B5A'],
]
RATIOS = ['4 / 5', '1 / 1', '4 / 3', '3 / 4', '5 / 4']


def listing_card(L, sc, gid, ratio):
    s1, s2, far, near, ground, tree, wall, roof, win = sc
    return f"""<div class="wc" style="border-radius: 12px; overflow: hidden; background: #FBFAF7">
<div style="position: relative; aspect-ratio: {ratio}; overflow: hidden">
<svg viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" style="position: absolute; inset: 0; width: 100%; height: 100%; display: block" aria-hidden="true">
<defs><linearGradient id="{gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{s1}"/><stop offset="1" stop-color="{s2}"/></linearGradient></defs>
<rect width="200" height="150" fill="url(#{gid})"/>
<path d="M0 94 L30 66 L52 80 L86 44 L118 74 L146 54 L176 72 L200 60 L200 150 L0 150Z" fill="{far}"/>
<path d="M86 44 L96 54 L90 53 L84 58 L78 52Z" fill="#FFFFFF" opacity=".55"/>
<path d="M0 110 C36 94 70 104 104 98 C140 92 170 104 200 98 L200 150 L0 150Z" fill="{near}"/>
<path d="M18 112 L26 88 L34 112Z M30 112 L37 94 L44 112Z M156 110 L164 84 L172 110Z M168 110 L175 92 L182 110Z" fill="{tree}"/>
<path d="M70 104 L102 80 L134 104Z" fill="{roof}"/><rect x="78" y="103" width="48" height="24" fill="{wall}"/>
<rect x="86" y="109" width="10" height="8" fill="{win}"/><rect x="108" y="109" width="10" height="8" fill="{win}"/>
<path d="M0 124 C60 118 140 120 200 125 L200 150 L0 150Z" fill="{ground}"/>
</svg></div>
<div style="padding: 11px 13px 13px"><div style="font-weight: 600; font-size: 14px; line-height: 1.3">{L[0]}</div>
<div style="color: #6A7684; font-size: 12px; margin-top: 3px">{L[1]} · {L[2]} bd · {L[4]}</div>
<div style="font-size: 13px; margin-top: 6px"><span style="font-weight: 600">{L[3]}</span> <span style="color: #6A7684">night</span></div></div>
</div>"""


def note_card(n, h):
    return f"""<div class="wc" style="border-radius: 12px; background: {n[3]}; padding: 16px 16px 15px; min-height: {h}px; display: flex; flex-direction: column; justify-content: space-between; gap: 16px">
<div style="font-size: 12px; color: {n[5]}">{n[0]}</div><div class="sf" style="font-size: 27px; line-height: 1; color: {n[4]}">{n[1]}</div><div style="font-size: 12px; color: {n[5]}">{n[2]}</div></div>"""


def card_wall():
    cols = []
    li = ni = 0
    bases = [-160, -40, -250, -100, -200, -30]
    for ci in range(6):
        d = (ci - 2.5) / 2.5
        cards = []
        for ri in range(6):
            if (ci * 6 + ri) % 5 == 3:
                cards.append(note_card(NOTES[ni % len(NOTES)], 180 + (ri % 3) * 30)); ni += 1
            else:
                cards.append(listing_card(LISTINGS[li % len(LISTINGS)], SCENES[(ci + ri * 2) % len(SCENES)], f"g{ci}_{ri}", RATIOS[(ci + ri) % len(RATIOS)])); li += 1
        k = round(0.6 + abs(d) * 0.7, 2)
        body = "\n".join(cards)
        cols.append(f"""<div class="wcol{' hcol' if ci >= 3 else ''}" style="flex: 1; min-width: 0; transform: translateY({bases[ci]}px) skewY({-d * 5:.2f}deg) translate(calc(var(--px, 0) * {-120 * k:.0f}px), calc(var(--py, 0) * {-160 * k:.0f}px)); transition: transform 1.6s var(--ease)">
<div class="wdrift {'up' if ci % 2 == 0 else 'dn'}" style="display: flex; flex-direction: column; gap: 18px; animation-duration: {70 + ci * 9}s">
{body}
{body.replace('id="g', 'id="h').replace('url(#g', 'url(#h')}
</div></div>""")
    return "\n".join(cols)


HOME_CSS = """<style>
.wc{box-shadow:0 1px 1px rgba(11,34,54,.06),0 10px 24px -12px rgba(11,34,54,.3),0 30px 60px -40px rgba(11,34,54,.35)}
.wdrift{animation-timing-function:linear;animation-iteration-count:infinite;will-change:transform}
.wdrift.up{animation-name:wup}.wdrift.dn{animation-name:wdn}
@keyframes wup{from{transform:translateY(0)}to{transform:translateY(calc(-50% - 9px))}}
@keyframes wdn{from{transform:translateY(calc(-50% - 9px))}to{transform:translateY(0)}}
.still .wdrift{animation-play-state:paused}
@media (max-width:700px){.hcol{display:none}}
@media (prefers-reduced-motion: reduce){.wdrift{animation:none}}
.ab-ch{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid rgba(11,34,54,.08);font-size:15px;color:var(--dim);transition:color .5s var(--ease)}
.ab-ch[data-on="1"]{color:var(--ink)}.ab-ch[data-on="past"]{color:#6F7B87}
.ab-ch .bar2{width:40px;height:1px;align-self:center;background:rgba(11,34,54,.12)}
.ab-ch .bar2>span{display:block;height:1px;width:calc(var(--w,0)*100%);background:var(--ink)}
.dk{position:absolute;inset:0;transform-origin:50% 100%;will-change:transform,opacity}
.mc{border-radius:14px;padding:20px 18px 18px;min-height:190px;display:flex;flex-direction:column;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.02);transition:transform .8s var(--ease),border-color .6s,background .6s,box-shadow .8s var(--ease)}
.mc .ft{opacity:.32;transition:opacity .6s}
.mc[data-on="past"],.mc[data-on="1"]{border-color:rgba(124,200,255,.55);background:rgba(124,200,255,.05)}
.mc[data-on="past"] .ft,.mc[data-on="1"] .ft{opacity:1}
.mc[data-on="1"]{transform:translateY(-16px);box-shadow:0 40px 70px -30px rgba(0,0,0,.7),inset 0 1px 0 rgba(255,255,255,.08);background:rgba(124,200,255,.09)}
.trk{position:relative;height:2px;background:rgba(255,255,255,.12);margin:56px 0 30px}
.trk-fill{position:absolute;left:0;top:0;height:2px;width:calc(var(--t,0)*100%);background:#7CC8FF}
.tok{position:absolute;top:50%;left:calc(var(--t,0)*100%);transform:translate(calc(var(--t,0)*-100%),-50%);background:#F4F2EC;color:#0B2236;border-radius:999px;padding:8px 14px;font-size:15px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap;box-shadow:0 12px 30px -10px rgba(0,0,0,.6)}
.lit{color:#5B7590;transition:color .8s var(--ease)}
.lit[data-on="1"]{color:#BFE3FF}
.money-end{opacity:clamp(0,calc((var(--p,0) - .8) * 7),1);transform:translateY(calc((1 - clamp(0,calc((var(--p,0) - .8) * 7),1)) * 30px))}
.conv{letter-spacing:calc((1 - var(--r)) * .32em - .03em);opacity:calc(var(--r) * 1.4)}
.est-opt{min-height:52px;padding:0 20px;border-radius:10px;cursor:pointer;font:500 16px 'Hanken Grotesk',sans-serif;transition:background .25s,color .25s,border-color .25s,box-shadow .3s var(--ease),transform .3s var(--ease)}
.est-opt:hover{transform:translateY(-2px);box-shadow:var(--e2)}
</style>"""


def home():
    chapters = [
        ['Where it started', ['We bought a small place near the Vedder River, meaning to rent it out long-term. A friend talked us into trying it on Airbnb for one summer instead.', 'That summer taught us more about hosting than any course could: a late check-in at midnight, a burst pipe on a long weekend, a cleaner who did not show, and a statement from our manager that we could not make sense of.']],
        ['The statement problem', ['The last one stuck with us. We were paying someone to run the place, and every month we got one number. No receipts, no photos, no way to check.', 'When we asked where a maintenance charge came from, it took two weeks to get an answer. So we took the place back and ran it ourselves.']],
        ['Building TruPlan', ['Running it ourselves, we wrote down everything we wished a manager had done for us. One price instead of a menu of fees. Supplies at cost, with the receipt. Photos after every clean. A statement where every line traces back to something real.', 'That list became TruPlan: 22% of booking revenue, and nothing added on top.']],
        ['Building the portal', ['Adam built the owner portal so we could see our own place the way we wanted owners to see theirs. Bookings, receipts, cleaning photos and the calendar in one place, updated as things happen.', 'We use it every day for our own rental. Yours would sit right next to it.']],
        ['How we work', ['We keep it small on purpose. We would rather run a handful of places well than a long list badly.', 'You will have our phone numbers, and you will talk to us, not a call centre. When something goes wrong at your place, we are the ones who go.']],
        ['What we will not do', ['We will not add a fee you did not agree to. We will not buy supplies without a receipt. We will not go ahead with a bigger repair without asking you first.', 'And we will not tell you a number we cannot show you the working for.']],
        ['Where we work', ['Chilliwack, Sardis, Cultus Lake and the places close by, so we can be at your door when it matters. [SERVICE AREA TO CONFIRM]']],
        ['Your turn', ['If that sounds like how you would want your place run, tell us about it. We will come back with an honest estimate, and if it is not a good fit, we will say so.', 'Adam and [NAME]']],
    ]
    ch_list = "\n".join(f'<li class="ab-ch" data-step="{i}"><span>{t}</span><span class="bar2"><span></span></span></li>' for i, (t, _) in enumerate(chapters))
    ch_body = "\n".join(f'<div style="margin-top: 64px"><h3 class="sf" style="margin: 0; font-size: clamp(30px, 2.8vw, 42px); line-height: 1.05; font-weight: 400">{t}</h3>' + "".join(f'<p style="margin: 16px 0 0; color: #3E4A57; font-size: 18px; line-height: 1.65">{x}</p>' for x in ps) + "</div>" for t, ps in chapters)

    deck_order = ["BookingManagement", "PriceOptimization", "Cleaning", "GuestBooks", "InteriorDesign", "Licensing"]
    svc_by = {f.split(".")[0]: (f, n, d) for f, n, d in SERVICES}
    deck_text = {
        "BookingManagement": "Listed on Airbnb, Vrbo and Booking.com, one calendar, every guest looked after from inquiry to review.",
        "PriceOptimization": "Each night priced on its own for season, weekends and local events, and every change explained.",
        "Cleaning": "The same checklist after every stay, with before and after photos of each room.",
        "GuestBooks": "A book written for your house, printed and online, so guests have answers before they ask.",
        "InteriorDesign": "Furnished and styled for guests and photos, on a budget you approve first.",
        "Licensing": "City business licence and provincial registration prepared, filed and renewed for you.",
    }
    lab = lambda n: n.replace("Airbnb ", "")[0].upper() + n.replace("Airbnb ", "")[1:]
    steps_html = "\n".join(f"""<div class="stp" data-step="{i}">
<button type="button" class="stp-btn" onClick="{{{{jump{i}}}}}"><span class="t">{lab(svc_by[k][1])}</span></button>
<div class="b"><span><span style="display: block; margin-top: 10px; max-width: 460px; color: #4A5664">{deck_text[k]}</span><span style="display: block; margin-top: 6px">{tl("Explore " + lab(svc_by[k][1]).lower(), svc_by[k][0])}</span></span></div>
<span class="bar"></span></div>""" for i, k in enumerate(deck_order))
    deck_html = "\n".join(f"""<div class="dk surf" data-card="{i}" style="overflow: hidden">
<div style="display: flex; align-items: center; gap: 8px; padding: 12px 16px; border-bottom: 1px solid rgba(11,34,54,.08); background: #F6F5F1; font-size: 12px; color: #6A7684"><span style="width: 9px; height: 9px; border-radius: 50%; background: #D5D9DE"></span><span style="width: 9px; height: 9px; border-radius: 50%; background: #D5D9DE"></span><span style="width: 9px; height: 9px; border-radius: 50%; background: #D5D9DE"></span><span style="margin-left: 8px">TruHost portal · {lab(svc_by[k][1])}</span></div>
{artefact(k)}
</div>""" for i, k in enumerate(deck_order))

    terms = [("Booking revenue", "What Airbnb, Vrbo and Booking.com pay out, minus the guest cleaning fee"), ("Cleaning fee", "Paid by guests. It comes to us because we pay the cleaners"), ("Supplies", "At cost, with every receipt in your portal"), ("Owner stays", "Any time, with a standard cleaning charge")]
    terms_html = "".join(f'<div style="--i: {i}; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 20px; padding: 18px 0; border-top: 1px solid rgba(11,34,54,.16); font-size: 16px"><dt class="muted">{k}</dt><dd style="margin: 0">{v}</dd></div>' for i, (k, v) in enumerate(terms))

    money = [("Guests book", "Payouts from Airbnb, Vrbo and Booking.com, minus the guest cleaning fee", "+$6,320.00"), ("Each clean, photographed", "Guests pay the cleaning fee. It covers our cleaners", "Paid by guests"), ("Supplies, at cost", "Each receipt lands in your portal", "-$109.60"), ("TruPlan, 22%", "One plan. Nothing added on top", "-$1,390.40"), ("Your statement", "A monthly PDF where every line traces back", "$4,820.00")]
    money_html = "".join(f'<li class="mc" data-step="{i}"><div class="ft" style="display: flex; flex-direction: column; width: 100%; height: 100%"><div style="font-size: 17px; font-weight: 600; color: #F2F6FA">{t}</div><div style="margin-top: 6px; font-size: 14px; line-height: 1.45; color: rgba(220,232,245,.7)">{b}</div><div style="margin-top: auto; padding-top: 16px; font-size: 16px; color: #BFE3FF; font-variant-numeric: tabular-nums">{a}</div></div></li>' for i, (t, b, a) in enumerate(money))

    faq = [
        ['What does the 22% include?', 'Listing, pricing, guest messages, cleaning management, restocking, maintenance coordination and your monthly statement. Supplies are passed through at cost, with receipts.'],
        ['Who gets the guest cleaning fee?', 'It comes to TruHost, because we pay the cleaners. It is left out of booking revenue, so the 22% never applies to it.'],
        ['Can I still stay at my place?', 'Yes. Book it on the same calendar as guests. Owner stays carry a standard cleaning charge.'],
        ['Does my place qualify in Chilliwack?', "If it's your home, or a suite or cottage on the property you live in, it likely does. We check before anything is listed."],
        ['When do I get paid?', 'Each month ends with a statement before funds are released. [PAYOUT DATE TO CONFIRM]'],
        ['Is there a contract or minimum term?', '[TO CONFIRM]'],
    ]
    faq_html = "".join(f'<details style="--i: {i}"><summary style="display: flex; justify-content: space-between; gap: 20px; align-items: center; padding: 24px 0; font-size: 20px; font-weight: 500">{q}<span class="pl" aria-hidden="true">+</span></summary><p style="margin: 0 0 26px; max-width: 600px; color: #4A5664">{a}</p></details>' for i, (q, a) in enumerate(faq))

    body = f"""{HOME_CSS}
<!-- HERO: a living wall of listings. Scroll tilts it back and opens a window onto our story -->
<section id="top" data-scene="hero" style="position: relative; height: 7400px">
<div class="stage" data-pointer style="background: #E9E6DD">
<div style="position: absolute; inset: -6% -3%; transform-origin: 50% 20%; transform: perspective(1600px) translateY(calc(var(--back, 0) * -6%)) rotateX(calc(var(--back, 0) * 32deg)) scale(calc(1 - var(--back, 0) * .28)); opacity: calc(1 - var(--back, 0) * .35)">
<div style="display: flex; gap: 18px; height: 100%; padding: 0 9px">
{card_wall()}
</div>
</div>
<div aria-hidden="true" style="position: absolute; inset: 0; background: linear-gradient(180deg, rgba(233,230,221,0) 55%, rgba(233,230,221,.55) 100%); pointer-events: none"></div>

<div class="hero-panel surf" style="position: absolute; left: max(4vw, 24px); bottom: max(5vh, 28px); width: min(680px, calc(100% - 48px)); padding: clamp(28px, 3.2vw, 44px); z-index: 5; opacity: calc(1 - var(--back, 0) * 2.2); transform: translateY(calc(var(--back, 0) * -140px)); border-radius: 18px">
<p class="ld" style="--d: .1s; margin: 0 0 18px; font-size: 14px; color: #5F6B78">Short-term rental management in Chilliwack, BC</p>
<h1 class="sf ld" style="--d: .2s; margin: 0; font-size: clamp(46px, 5.6vw, 86px); line-height: .94; letter-spacing: -0.028em">Your rental, fully run. <span class="it">Every dollar in plain sight.</span></h1>
<p class="ld" style="--d: .35s; margin: 22px 0 0; font-size: 17px; line-height: 1.55; color: #4A5664; max-width: 500px">We list, price, host, clean and look after your place on Airbnb, Vrbo and Booking.com. You see every booking, clean and receipt in your owner portal.</p>
<div class="ld" style="--d: .5s; display: flex; flex-wrap: wrap; align-items: center; gap: 22px; margin-top: 28px">{btn("Get a free revenue estimate", "#estimate")}{tl("Our story", "#about")}</div>
<p style="margin: 22px 0 0; font-size: 13px; color: #6A7684; min-height: 20px">Right now we're <span class="ticker">answering a guest about late check-in.</span></p>
</div>

<div class="hidem" style="position: absolute; right: max(4vw, 24px); bottom: max(5vh, 28px); z-index: 5; display: flex; flex-direction: column; align-items: flex-end; gap: 10px; opacity: calc(1 - var(--back, 0) * 2.2)">
<button type="button" onClick="{{{{togglePause}}}}" aria-pressed="{{{{pausedAria}}}}" class="ghost">{{{{pauseLabel}}}}</button>
<span style="font-size: 12px; color: #4A5664; background: #F4F2EC; padding: 4px 8px; border-radius: 6px">Example listings, for illustration</span>
</div>

<div aria-hidden="true" style="position: absolute; top: calc(50% - var(--open, 0) * 42%); bottom: calc(50% - var(--open, 0) * 46%); left: calc(50% - var(--open, 0) * 47%); right: calc(50% - var(--open, 0) * 47%); border-radius: calc(44px - var(--open, 0) * 26px); box-shadow: var(--e4); opacity: calc(var(--open, 0) * 12); z-index: 6; pointer-events: none"></div>
<div id="about" style="position: absolute; inset: 0; z-index: 7; clip-path: inset(calc(50% - var(--open, 0) * 42%) calc(50% - var(--open, 0) * 47%) calc(50% - var(--open, 0) * 46%) calc(50% - var(--open, 0) * 47%) round calc(44px - var(--open, 0) * 26px)); background: #F4F2EC; opacity: calc(var(--open, 0) * 12); pointer-events: none">
<div style="position: absolute; top: max(84px, 9%); bottom: 3%; left: 3%; right: 3%; transform: scale(calc(.94 + var(--open, 0) * .06))">
<div class="g2" style="height: 100%; padding: clamp(28px, 4vw, 64px) clamp(20px, 5vw, 80px) 0; max-width: 1320px; margin: 0 auto">
<div class="hide9" style="display: flex; flex-direction: column; gap: 28px; padding-bottom: 40px; min-height: 0">
<div data-picture-slot="about-photo" style="flex: 1; min-height: 160px; max-height: 420px; border-radius: 14px; background: linear-gradient(170deg, #D9E4EE, #C4D3E2); display: flex; align-items: flex-end; padding: 18px; color: #33475A; font-size: 14px; box-shadow: var(--e2)">Photo of Adam and [NAME]</div>
<ol style="list-style: none; margin: 0; padding: 0; border-top: 1px solid rgba(11,34,54,.14)">{ch_list}</ol>
</div>
<div class="ab-view" style="position: relative; height: 100%; overflow: hidden; -webkit-mask-image: linear-gradient(180deg, transparent 0, #000 40px, #000 calc(100% - 80px), transparent 100%); mask-image: linear-gradient(180deg, transparent 0, #000 40px, #000 calc(100% - 80px), transparent 100%)">
<div class="ab-inner" style="padding: 40px 0 120px; max-width: 620px; will-change: transform">
<p class="kick">About us</p>
<h2 class="h2">Two locals, running rentals the way <span class="it">we'd want ours run.</span></h2>
<p style="margin: 18px 0 0; font-size: 13px; color: #6A7684">Sample story for the mockup. Your real one replaces it.</p>
{ch_body}
<div style="display: flex; flex-wrap: wrap; gap: 22px; align-items: center; margin-top: 48px">{btn("Talk to us about your place", "#estimate")}{tl("Read the full story", "About.dc.html")}</div>
</div>
</div>
</div>
</div>
</div>
</div>
</section>

<!-- SERVICES: a deck of portal cards; each stretch of scroll deals the next one -->
<section id="services" data-scene="svc" style="position: relative; height: 4800px">
<div class="stage" style="display: flex; align-items: safe center; padding: 92px 0 24px">
<div class="wrap g2" style="width: 100%; align-items: center">
<div>
<p class="kick">What we do</p>
<h2 class="h2" style="font-size: clamp(36px, min(5.2vw, 8.5vh), 84px)">We run every part of the stay.</h2>
<p style="margin: min(22px, 2.4vh) 0 min(28px, 3vh); max-width: 420px; color: #4A5664">Six services, one plan. Each one shows up in your portal as it happens.</p>
<div style="border-top: 1px solid var(--line)">{steps_html}</div>
</div>
<div class="hide9" style="position: relative; height: min(560px, 62vh); perspective: 1800px; transform-style: preserve-3d">
{deck_html}
</div>
</div>
</div>
</section>

<!-- TRUPLAN: the statement rises out of the page; drag to try your own numbers -->
<section id="truplan" class="sec" style="background: #E9E6DD">
<div class="wrap g2b" style="align-items: center">
<div>
<p class="kick">TruPlan</p>
<h2 class="h2" data-reveal><span class="rv-wipe" style="display: block">One plan. 22% of booking revenue. <span class="it">Nothing on top.</span></span></h2>
<dl data-reveal class="rv-st" style="margin: 48px 0 0; max-width: 560px">{terms_html}</dl>
<div style="margin-top: 32px">{tl("See everything that's included", "Pricing.dc.html")}</div>
</div>
<div data-reveal class="rv-tilt">
<div class="surf" style="padding: clamp(26px, 3vw, 40px); border-radius: 18px; box-shadow: var(--e4)">
<div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 12px">
<div><div style="font-weight: 600">Owner statement</div><div style="font-size: 13px; color: #6A7684; margin-top: 2px">Example month. Drag to try your own numbers.</div></div>
<button type="button" onClick="{{{{resetCalc}}}}" class="ghost">Reset</button>
</div>
<div style="margin-top: 30px">
<label for="rev" style="display: flex; justify-content: space-between; font-size: 15px" class="muted">Booking revenue<span style="color: #0B2236; font-variant-numeric: tabular-nums">{{{{calc.rev}}}}</span></label>
<input id="rev" type="range" min="1000" max="15000" step="10" value="{{{{calc.revRaw}}}}" onInput="{{{{setRev}}}}" style="--v: {{{{calc.revPct}}}}">
<label for="exp" style="display: flex; justify-content: space-between; font-size: 15px; margin-top: 10px" class="muted">Supplies for your place<span style="color: #0B2236; font-variant-numeric: tabular-nums">{{{{calc.exp}}}}</span></label>
<input id="exp" type="range" min="0" max="600" step="0.4" value="{{{{calc.expRaw}}}}" onInput="{{{{setExp}}}}" style="--v: {{{{calc.expPct}}}}">
</div>
<div class="rv-st" style="margin-top: 26px; font-variant-numeric: tabular-nums; font-size: 15px">
<div style="--i: 2; display: flex; justify-content: space-between; padding: 12px 0; border-top: 1px solid rgba(11,34,54,.12)"><span>Booking revenue</span><span>{{{{calc.rev}}}}</span></div>
<div class="muted" style="--i: 3; display: flex; justify-content: space-between; padding: 12px 0; border-top: 1px solid rgba(11,34,54,.12)"><span>TruPlan, 22%</span><span>{{{{calc.fee}}}}</span></div>
<div class="muted" style="--i: 4; display: flex; justify-content: space-between; padding: 12px 0; border-top: 1px solid rgba(11,34,54,.12)"><span>Supplies, at cost, with receipts</span><span>{{{{calc.expNeg}}}}</span></div>
<div style="--i: 5; display: flex; justify-content: space-between; align-items: baseline; padding: 18px 0 0; border-top: 1px solid #0B2236"><span style="font-weight: 600">Paid to you</span><span class="sf" style="font-size: clamp(48px, 5vw, 72px); line-height: 1">{{{{calc.net}}}}</span></div>
</div>
<p style="margin: 18px 0 0; font-size: 13px; color: #6A7684">Starts on our worked example. An illustration, not an estimate for your property.</p>
</div>
</div>
</div>
</section>

<!-- FOLLOW THE MONEY: a running total travels the month, station by station -->
<section data-scene="money" style="position: relative; height: 3400px; background: #0A2236">
<div class="stage" style="color: #E6EEF5; display: flex; align-items: safe center; padding: 92px 0 24px">
<div class="wrap" style="width: 100%">
<p style="margin: 0; font-size: 15px; color: #8FA5BA">One month, start to finish</p>
<h2 class="sf" style="margin: 18px 0 0; font-size: clamp(44px, 5.6vw, 88px); line-height: .96">Your <span class="lit" data-lit>$6,320 month</span>&hellip;</h2>
<div class="trk"><div class="trk-fill"></div><div class="tok">$<span data-money>6,320.00</span></div></div>
<ol style="list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px">{money_html}</ol>
<div class="money-end" style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 24px; margin-top: 44px">
<div class="sf" style="font-size: clamp(44px, 5.6vw, 88px); line-height: .96">&hellip;into <span style="color: #BFE3FF">$4,820.00</span> paid to you.</div>
{btn("Try it with your numbers", "Pricing.dc.html", light=True)}
</div>
</div>
</div>
</section>

<!-- QUESTIONS -->
<section id="faq" class="sec">
<div class="wrap g2">
<div>
<p class="kick">Questions</p>
<h2 class="h2" data-reveal><span class="rv-wipe" style="display: block">Straight answers.</span></h2>
<p class="muted" style="margin: 24px 0 28px; max-width: 360px">Anything else, ask us. You'll get a straight answer from one of us.</p>
{btn("Ask us anything", "Contact.dc.html")}
</div>
<div class="faq rv-st" data-reveal>{faq_html}<hr class="rule"></div>
</div>
</section>

<!-- ESTIMATE: one question at a time, on a card that floats up -->
<section id="estimate" class="sec" style="background: #0D3A5C; color: #FFFFFF; overflow: hidden">
<div class="wrap g2b" style="align-items: center">
<div data-reveal class="rv-rise">
<p class="kick" style="color: #A9C4DB">Free revenue estimate</p>
<h2 class="h2">What could your place earn?</h2>
<p style="margin: 26px 0 0; max-width: 460px; color: #C7D7E6">Five short questions. We'll come back with an estimate for your property, how TruPlan would run it, and whether it qualifies under Chilliwack's rules.</p>
</div>
<div data-reveal class="rv-tilt">
<div style="background: #F4F2EC; color: #0B2236; border-radius: 18px; padding: clamp(26px, 3.4vw, 44px); box-shadow: 0 2px 4px rgba(0,0,0,.1), 0 50px 100px -40px rgba(0,0,0,.6)">
<div style="display: flex; justify-content: space-between; font-size: 13px; color: #6A7684"><span>Question {{{{q.num}}}} of 5</span><span>{{{{q.pct}}}}</span></div>
<div style="margin-top: 10px; height: 2px; background: rgba(11,34,54,.12)"><div style="height: 2px; width: {{{{q.pct}}}}; background: #0D3A5C; transition: width .6s var(--ease)"></div></div>
<h3 class="sf" style="margin: 26px 0 24px; font-size: clamp(32px, 3vw, 44px); line-height: 1.02; font-weight: 400">{{{{q.title}}}}</h3>
<sc-if value="{{{{q.isChoice}}}}" hint-placeholder-val="{{{{ true }}}}">
<div style="display: flex; flex-wrap: wrap; gap: 8px">
<sc-for list="{{{{q.options}}}}" as="o" hint-placeholder-count="4">
<button type="button" class="est-opt" onClick="{{{{o.pick}}}}" aria-pressed="{{{{o.selected}}}}" style="border: 1px solid {{{{o.border}}}}; background: {{{{o.bg}}}}; color: {{{{o.fg}}}}">{{{{o.label}}}}</button>
</sc-for>
</div>
</sc-if>
<sc-if value="{{{{q.isAddress}}}}" hint-placeholder-val="{{{{ false }}}}">
<label class="field" for="est-address">Street address and town<input id="est-address" type="text" placeholder="123 Example Rd, Chilliwack"></label>
</sc-if>
<sc-if value="{{{{q.isContact}}}}" hint-placeholder-val="{{{{ false }}}}">
<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px">
<label class="field" for="est-name">Name<input id="est-name" type="text" autocomplete="name"></label>
<label class="field" for="est-email">Email<input id="est-email" type="email" autocomplete="email"></label>
</div>
</sc-if>
<div style="display: flex; justify-content: space-between; gap: 12px; margin-top: 32px">
<button type="button" onClick="{{{{qBack}}}}" class="ghost">Back</button>
<button type="button" onClick="{{{{qNext}}}}" class="btn">{{{{q.nextLabel}}}}</button>
</div>
</div>
</div>
</div>
</section>

<!-- The type converges as it arrives, then the portal takes over -->
<section style="padding: clamp(110px, 12vw, 180px) 0 40px">
<div class="wrap" style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 30px">
<div data-reveal class="sf conv" style="font-size: clamp(64px, 10vw, 160px); line-height: .9; white-space: nowrap">That's TruHost.</div>
<div style="max-width: 320px; color: #4A5664">One more thing worth seeing. Keep scrolling and we'll open up the owner portal.</div>
</div>
</section>

{portal_scene()}
"""
    scene_fx = PORTAL_FX + r"""
    hero(el, p) {
      const back = this.sm(p / 0.12), open = this.sm((p - 0.05) / 0.15), read = this.cl((p - 0.22) / 0.72);
      el.style.setProperty('--back', back.toFixed(4));
      el.style.setProperty('--open', open.toFixed(4));
      const view = el.querySelector('.ab-view'), inner = el.querySelector('.ab-inner');
      if (view && inner) { const amax = Math.max(0, inner.offsetHeight - view.clientHeight); inner.style.transform = 'translateY(' + (-read * amax).toFixed(1) + 'px)'; }
      const n = 8, cur = Math.min(n - 1, Math.floor(read * n));
      this.markSteps(el, cur, this.cl(read * n - cur));
      const ab = el.querySelector('#about'); if (ab) ab.style.pointerEvents = open > 0.9 ? 'auto' : 'none';
      const pn = el.querySelector('.hero-panel'); if (pn) pn.style.pointerEvents = back < 0.3 ? 'auto' : 'none';
    },
    svc(el, p) {
      const n = 6, s = Math.min(n - 0.001, p * n * 1.04), cur = Math.floor(s), f = s - cur;
      this.markSteps(el, cur, f);
      const c = Math.min(n - 1, cur + this.sm((f - 0.55) / 0.45));
      el.querySelectorAll('[data-card]').forEach(k => {
        const i = Number(k.dataset.card), d = i - c;
        let t, o;
        if (d < 0) { const a = Math.min(1, -d); t = 'translate3d(0,' + (-a * 34).toFixed(1) + '%,' + (-a * 260).toFixed(0) + 'px) rotateX(' + (a * 28).toFixed(1) + 'deg)'; o = 1 - a * 2.2; }
        else { t = 'translate3d(0,' + (-d * 26).toFixed(1) + 'px,' + (-d * 90).toFixed(1) + 'px) rotateX(' + (d * 2).toFixed(1) + 'deg)'; o = d > 3 ? 0 : 1 - d * 0.22; }
        k.style.transform = t; k.style.opacity = Math.max(0, Math.min(1, o)).toFixed(3);
        k.style.visibility = o <= 0 ? 'hidden' : 'visible';
      });
    },
    money(el, p) {
      const t = this.cl((p - 0.06) / 0.72);
      el.style.setProperty('--t', t.toFixed(4));
      const pts = [6320, 6320, 6210.4, 4820, 4820];
      const seg = t * 4, i = Math.min(3, Math.floor(seg)), f = seg - i;
      const val = pts[i] + (pts[i + 1] - pts[i]) * this.sm(f);
      const m = el.querySelector('[data-money]'); if (m) m.textContent = val.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const cur = Math.min(4, Math.floor(t * 4 + 0.08));
      this.markSteps(el, t > 0.01 ? cur : -1, 0);
      const lit = el.querySelector('[data-lit]'); if (lit) lit.dataset.on = p > 0.03 ? '1' : '0';
    },"""
    logic = r"""
  get forceSolid() { return true; }
  initState() { return { paused: false, rev: 6320, exp: 109.6, q: 0, answers: {} }; }
  mounted2() {
    const tk = ['answering a guest about late check-in.', 'booking the cleaners for Friday.', 'adding a receipt to this month.', 'adjusting weekend prices.', 'blocking off an owner stay.'];
    let i = 0;
    this._tick = setInterval(() => { if (this.state.paused) return; i = (i + 1) % tk.length; const el = this.els.root && this.els.root.querySelector('.ticker'); if (el) el.textContent = tk[i]; }, 3200);
  }
  unmount2() { clearInterval(this._tick); }
  renderVals2() {
    const s = this.state;
    const money = (n) => '$' + n.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const fee = s.rev * 0.22, net = s.rev - fee - s.exp;
    const calc = { rev: money(s.rev), revRaw: String(s.rev), revPct: ((s.rev - 1000) / 140).toFixed(1) + '%', exp: money(s.exp), expRaw: String(s.exp), expPct: (s.exp / 6).toFixed(1) + '%', expNeg: '-' + money(s.exp), fee: '-' + money(fee), net: money(net) };
    const qs = [
      { title: 'What kind of property is it?', options: ['House', 'Suite or cottage', 'Condo or townhouse', 'Cabin'] },
      { title: 'Do you live on the property?', options: ['Yes, it is my home', 'Yes, it is a suite on my lot', 'No'] },
      { title: 'How many bedrooms?', options: ['1', '2', '3', '4 or more'] },
      { title: 'Where is it?', address: true },
      { title: 'Where should we send your estimate?', contact: true }
    ];
    const cq = qs[s.q];
    const q = {
      num: s.q + 1, pct: ((s.q + 1) * 20) + '%', title: cq.title, isChoice: !!cq.options, isAddress: !!cq.address, isContact: !!cq.contact,
      nextLabel: s.q === 4 ? 'Send' : 'Next',
      options: (cq.options || []).map(o => { const on = s.answers[s.q] === o; return { label: o, selected: on ? 'true' : 'false', border: on ? '#0D3A5C' : 'rgba(11,34,54,.2)', bg: on ? '#0D3A5C' : '#FFFFFF', fg: on ? '#FFFFFF' : '#0B2236', pick: () => this.setState({ answers: { ...this.state.answers, [this.state.q]: o }, q: Math.min(4, this.state.q + 1) }) }; })
    };
    const svcEl = () => this.els.root && this.els.root.querySelector('[data-scene="svc"]');
    const out = {
      rootClass: s.paused ? 'still' : '', calc, q,
      pauseLabel: s.paused ? 'Play motion' : 'Pause motion', pausedAria: s.paused ? 'true' : 'false',
      togglePause: () => this.setState({ paused: !this.state.paused }),
      setRev: (e) => this.setState({ rev: Number(e.target.value) }),
      setExp: (e) => this.setState({ exp: Number(e.target.value) }),
      resetCalc: () => this.setState({ rev: 6320, exp: 109.6 }),
      qBack: () => this.setState({ q: Math.max(0, this.state.q - 1) }),
      qNext: () => this.setState({ q: Math.min(4, this.state.q + 1) })
    };
    for (let i = 0; i < 6; i++) out['jump' + i] = () => this.scrollToStep(svcEl(), i, 6);
    return out;
  }"""
    return page("Main.dc.html", "TruHost: short-term rental management in Chilliwack",
                "A premium landing page mockup for TruHost: a living wall of listing cards that tilts back to open a window onto a long about story, a pinned deck of 3D portal cards for six services, a rising owner statement, a running-total money scene, FAQ, a one-question estimate, and a finale that pulls the owner portal apart in 3D layers and reassembles it full screen.",
                body, logic, scene_fx=scene_fx, preview_h=26000, nav_cta="#estimate")
