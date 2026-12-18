"""TruHost design kit v2: tokens, depth, motion engine, shared chrome and product pieces.

Design rules applied (Apple HIG, Anthropic.com, Coframe/Octolane):
- 8pt spacing grid, one type scale, line length 60-75ch, AA contrast on all body text.
- Depth by elevation tokens (layered, ambient + key shadows), never glows or glass.
- Motion only on transform and opacity, driven by scroll through one rAF loop with
  inertial smoothing (lerp), so nothing re-renders while scrolling. Reduced motion snaps.
- Every section owns one scene; every scene ends in a call to action.
"""
import json
from common import SERVICES, TOP, nav_html, footer_html as _old_footer, nav_js

FONTS = """<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@300..700&amp;display=swap" rel="stylesheet">"""

CSS = r"""
:root{
  --paper:#F4F2EC;--sand:#E9E6DD;--card:#FBFAF7;--ink:#0B2236;--navy:#0D3A5C;--link:#2B6FA3;--sky:#7CC8FF;--night:#081A2B;
  --mute:#56626F;--mute2:#6A7684;--dim:#7D8894;--line:rgba(11,34,54,.14);
  --e1:0 1px 1px rgba(11,34,54,.05),0 2px 6px -2px rgba(11,34,54,.08);
  --e2:0 1px 1px rgba(11,34,54,.05),0 6px 14px -6px rgba(11,34,54,.12),0 18px 36px -18px rgba(11,34,54,.22);
  --e3:0 1px 2px rgba(11,34,54,.06),0 12px 24px -10px rgba(11,34,54,.16),0 40px 80px -30px rgba(11,34,54,.34);
  --e4:0 2px 4px rgba(11,34,54,.06),0 24px 48px -16px rgba(11,34,54,.22),0 80px 140px -50px rgba(11,34,54,.5);
  --ease:cubic-bezier(.22,1,.36,1);--ease2:cubic-bezier(.65,0,.35,1);
  --r-ctl:8px;--r-card:14px;--r-dev:20px;
  --sec:clamp(96px,11vw,176px);
}
body{margin:0;background:#F4F2EC}
*{box-sizing:border-box}
.r{font-family:'Geist',system-ui,sans-serif;color:var(--ink);background:var(--paper);min-width:0;overflow-x:clip;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;font-size:17px;line-height:1.6;text-rendering:optimizeLegibility}
.r a{color:inherit}
.sf{font-family:'Geist',system-ui,sans-serif;font-weight:400;letter-spacing:-0.012em}
.wrap{max-width:1280px;margin:0 auto;padding:0 max(4vw,24px)}
.h1{font-family:'Geist',system-ui,sans-serif;font-weight:400;font-size:clamp(56px,7.6vw,120px);line-height:.92;letter-spacing:-0.028em;margin:0}
.h2{font-family:'Geist',system-ui,sans-serif;font-weight:400;font-size:clamp(44px,5.6vw,88px);line-height:.96;letter-spacing:-0.022em;margin:0}
.h3{font-family:'Geist',system-ui,sans-serif;font-weight:400;font-size:clamp(30px,2.8vw,40px);line-height:1.04;letter-spacing:-0.01em;margin:0}
.kick{font-size:14px;font-weight:500;letter-spacing:.01em;color:var(--mute2);margin:0 0 24px}
.lede{font-size:clamp(18px,1.45vw,21px);line-height:1.55;color:#3E4C5A;max-width:34em;margin:0}
.muted{color:var(--mute)}
.small{font-size:14px;color:var(--mute2)}
.it{font-style:italic;color:var(--link)}
.rule{border:0;border-top:1px solid var(--line);margin:0}
.sec{padding:var(--sec) 0}

/* Controls: 44px+ targets, an arrow that moves, a lift on hover */
.btn{position:relative;display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:52px;padding:0 24px;border-radius:var(--r-ctl);border:1px solid #0A3150;background:#0D3A5C;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),var(--e2);font:600 16px 'Geist',sans-serif;text-decoration:none;cursor:pointer;transition:transform .35s var(--ease),box-shadow .35s var(--ease),background .25s}
.r .btn{color:#FFFFFF}
.btn:hover{transform:translateY(-2px);box-shadow:inset 0 1px 0 rgba(255,255,255,.16),var(--e3)}
.btn:active{transform:translateY(0);transition-duration:.1s}
.btn .ar,.tl .ar{transition:transform .35s var(--ease)}
.btn:hover .ar,.tl:hover .ar{transform:translateX(4px)}
.btn-light{background:linear-gradient(180deg,#FFFFFF,#F1EFE8);border-color:#FFFFFF;box-shadow:var(--e2)}
.r .btn-light{color:var(--navy)}
.tl{display:inline-flex;align-items:center;gap:8px;min-height:44px;font-weight:600;text-decoration:none;background:linear-gradient(currentColor,currentColor) 0 100%/100% 1px no-repeat;transition:background-size .4s var(--ease),color .2s}
.tl:hover{color:var(--link);background-size:0% 1px;background-position:100% 100%}
.ghost{display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border-radius:var(--r-ctl);border:1px solid rgba(11,34,54,.18);background:var(--card);color:var(--ink);font:500 14px 'Geist',sans-serif;cursor:pointer;text-decoration:none;transition:border-color .2s,box-shadow .3s var(--ease)}
.ghost:hover{border-color:var(--ink);box-shadow:var(--e1)}
.chip{min-height:44px;padding:0 18px;border-radius:var(--r-ctl);cursor:pointer;font:500 15px 'Geist',sans-serif;transition:background .25s,color .25s,border-color .25s,box-shadow .3s var(--ease)}
.r button:focus-visible,.r a:focus-visible,.r input:focus-visible,.r select:focus-visible,.r textarea:focus-visible,.r summary:focus-visible{outline:2px solid var(--link);outline-offset:3px}

/* Surfaces with depth */
.surf{background:var(--card);border:1px solid rgba(11,34,54,.08);border-radius:var(--r-card);box-shadow:var(--e3)}
.surf-2{background:var(--card);border:1px solid rgba(11,34,54,.08);border-radius:var(--r-card);box-shadow:var(--e2)}
.tilt{transform:perspective(1200px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transform-style:preserve-3d;transition:transform .9s var(--ease);will-change:transform}
.tilt.tilting{transition:transform .18s linear}
.tilt .z1{transform:translateZ(28px)}
.tilt .z2{transform:translateZ(56px)}
.tilt .z3{transform:translateZ(90px)}
.sheen{position:relative;overflow:hidden}
.sheen::after{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:radial-gradient(520px circle at var(--mx,50%) var(--my,-20%),rgba(255,255,255,.22),transparent 45%);opacity:var(--sheen,0);transition:opacity .5s var(--ease)}

/* Scroll reveals: --r goes 0 to 1 as the element comes into view, smoothed by the engine */
[data-reveal]{--r:0}
.rv-rise{opacity:calc(var(--r) * 1.6);transform:translateY(calc((1 - var(--r)) * 56px))}
.rv-tilt{opacity:calc(var(--r) * 1.8);transform:perspective(1600px) translateY(calc((1 - var(--r)) * 90px)) rotateX(calc((1 - var(--r)) * 18deg)) scale(calc(.93 + var(--r) * .07));transform-origin:50% 100%}
.rv-wipe{clip-path:inset(0 0 calc((1 - var(--r)) * 100%) 0);transform:translateY(calc((1 - var(--r)) * 30px))}
.rv-x{transform:translateX(calc((1 - var(--r)) * 18vw));opacity:calc(var(--r) * 1.5)}
.rv-zoom{transform:scale(calc(1.12 - var(--r) * .12));opacity:calc(var(--r) * 2)}
.rv-st>*{--l:clamp(0, calc(var(--r) * 2.2 - var(--i, 0) * .16), 1);opacity:var(--l);transform:translateY(calc((1 - var(--l)) * 28px))}
.rv-sx>*{--l:clamp(0, calc(var(--r) * 2.2 - var(--i, 0) * .14), 1);opacity:var(--l);transform:translateX(calc((1 - var(--l)) * -40px))}
.par{transform:translateY(calc(var(--y, 0) * var(--k, -60px)))}
/* Load reveal for page heroes */
.ld{animation:ld 1.1s var(--ease) both;animation-delay:var(--d,0s)}
@keyframes ld{from{opacity:0;transform:translateY(34px)}to{opacity:1;transform:none}}
.ld-tilt{animation:ldt 1.4s var(--ease) both;animation-delay:var(--d,.2s)}
@keyframes ldt{from{opacity:0;transform:perspective(1400px) translateY(80px) rotateX(16deg)}to{opacity:1;transform:none}}

/* Lists, rows, accordions */
.faq summary{list-style:none;cursor:pointer}
.faq summary::-webkit-details-marker{display:none}
.faq details{border-top:1px solid var(--line)}
.faq details[open] .pl{transform:rotate(45deg)}
.faq details[open] summary{color:var(--navy)}
.pl{transition:transform .4s var(--ease);display:inline-flex;width:32px;height:32px;border-radius:50%;border:1px solid var(--line);align-items:center;justify-content:center;font-size:18px;color:var(--link);flex:none}
.row-link{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:24px;align-items:center;padding:26px 0;border-bottom:1px solid var(--line);text-decoration:none;transition:padding .45s var(--ease),color .3s}
.row-link:hover{padding-left:16px;color:var(--link)}
.row-link .arr{transition:transform .45s var(--ease)}
.row-link:hover .arr{transform:translateX(8px)}
.field{display:flex;flex-direction:column;gap:8px;font-size:14px;color:var(--mute)}
.field input,.field select,.field textarea{min-height:52px;border-radius:var(--r-ctl);border:1px solid rgba(11,34,54,.18);padding:0 16px;font:16px 'Geist',sans-serif;background:#FFFFFF;color:var(--ink);box-shadow:inset 0 1px 2px rgba(11,34,54,.05);transition:border-color .2s,box-shadow .3s var(--ease)}
.field input:focus,.field select:focus,.field textarea:focus{border-color:var(--link);box-shadow:0 0 0 4px rgba(43,111,163,.12)}
.field textarea{padding:14px 16px;min-height:130px;resize:vertical}

/* Nav */
.navl{display:flex;gap:28px;align-items:center}
.navl a,.navl button{text-decoration:none;font:400 15px 'Geist',sans-serif;color:#33475A;background:none;border:0;padding:0;cursor:pointer;min-height:44px;display:inline-flex;align-items:center;gap:6px;transition:color .2s}
.navl a:hover,.navl button:hover{color:var(--ink)}
.mm-in{animation:mmIn .45s var(--ease)}
@keyframes mmIn{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}
.mm-link{display:block;padding:16px 0;border-top:1px solid rgba(11,34,54,.12);text-decoration:none}
.mm-link:hover .mm-t{color:var(--link)}
.navm{display:none}

/* Ranges */
input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:30px;background:transparent;cursor:pointer;margin:0}
input[type=range]::-webkit-slider-runnable-track{height:2px;background:linear-gradient(90deg,#0B2236 var(--v),#CDD3D9 var(--v))}
input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:20px;height:20px;margin-top:-9px;border-radius:50%;background:#0B2236;border:3px solid #FBFAF7;box-shadow:var(--e2)}
input[type=range]::-moz-range-track{height:2px;background:#CDD3D9}
input[type=range]::-moz-range-progress{height:2px;background:#0B2236}
input[type=range]::-moz-range-thumb{width:14px;height:14px;border-radius:50%;background:#0B2236;border:3px solid #FBFAF7}

/* Grids */
.g2{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:clamp(40px,6vw,112px)}
.g2b{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:clamp(40px,6vw,112px)}
.g11{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(40px,6vw,112px)}
.fg4{display:grid;grid-template-columns:minmax(0,2fr) repeat(3,minmax(0,1fr));gap:40px}

/* Pinned stage */
.stage{position:sticky;top:0;height:100vh;max-height:1200px;overflow:hidden}

/* Step list used by pinned scenes */
.stp{display:block;border-bottom:1px solid var(--line);padding:18px 0;color:var(--ink);position:relative}
.stp-btn{display:block;width:100%;text-align:left;background:none;border:0;padding:0;cursor:pointer;font:inherit;color:inherit;min-height:44px}
.stp .t{display:block;font-family:'Geist',system-ui,sans-serif;font-size:clamp(28px,2.6vw,40px);line-height:1;color:var(--dim);transition:color .5s var(--ease),transform .6s var(--ease)}
.stp[data-on="past"] .t{color:#6F7B87}
.stp[data-on="1"] .t{color:var(--ink);transform:translateX(10px)}
.stp .b{display:grid;grid-template-rows:0fr;transition:grid-template-rows .6s var(--ease)}
.stp[data-on="1"] .b{grid-template-rows:1fr}
.stp .b>span{overflow:hidden}
.stp .bar{position:absolute;left:0;bottom:-1px;height:1px;width:calc(var(--w, 0) * 100%);background:var(--ink)}

/* Portal notification card */
.note{display:grid;grid-template-columns:36px minmax(0,1fr) auto;gap:12px;align-items:center;padding:14px 16px;border-radius:12px;background:#FFFFFF;border:1px solid rgba(11,34,54,.08);box-shadow:var(--e2);font-size:14px}
.note .ic{width:36px;height:36px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:#E3EEF7;color:var(--navy)}

@media (max-width:900px){.g2,.g2b,.g11{grid-template-columns:minmax(0,1fr)}.navl{display:none}.navm{display:inline-flex}.hide9{display:none}.fg4{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:640px){.hidem{display:none}.fg4{grid-template-columns:minmax(0,1fr)}}
@media (prefers-reduced-motion: reduce){
  .ld,.ld-tilt,.mm-in{animation:none}
  .tilt,.btn,.row-link,.tl,.stp .t,.stp .b{transition:none}
  [data-reveal]{--r:1 !important}
}
"""

# ---------- Motion engine: one rAF loop, smoothed, no re-renders while scrolling ----------
ENGINE_JS = r"""
  startMotion() {
    const root = this.els.root; if (!root) return;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this._cur = new WeakMap();
    const ease = 0.12;
    const approach = (el, t) => {
      const v = this._cur.get(el);
      if (v === undefined || reduce) { this._cur.set(el, t); return [t, false]; }
      let nv = v + (t - v) * ease;
      const done = Math.abs(t - nv) < 0.0004;
      if (done) nv = t;
      this._cur.set(el, nv);
      return [nv, !done];
    };
    const tick = () => {
      this._raf = 0;
      const vh = window.innerHeight || 900;
      const stage = Math.min(vh, 1200);
      let moving = false;
      root.querySelectorAll('[data-scene]').forEach(el => {
        const r = el.getBoundingClientRect();
        const t = Math.min(1, Math.max(0, -r.top / Math.max(r.height - stage, 1)));
        const [v, m] = approach(el, t); if (m) moving = true;
        el.style.setProperty('--p', v.toFixed(4));
        const fx = this.sceneFx && this.sceneFx[el.dataset.scene];
        if (fx) fx.call(this, el, v, { vh, vw: window.innerWidth || 1440, stage });
      });
      root.querySelectorAll('[data-reveal]').forEach(el => {
        const r = el.getBoundingClientRect();
        const t = Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.62)));
        const [v, m] = approach(el, t); if (m) moving = true;
        el.style.setProperty('--r', v.toFixed(4));
      });
      root.querySelectorAll('[data-par]').forEach(el => {
        const r = el.getBoundingClientRect();
        const t = Math.max(-1.2, Math.min(1.2, ((r.top + r.height / 2) - vh / 2) / vh));
        const [v, m] = approach(el, t); if (m) moving = true;
        el.style.setProperty('--y', v.toFixed(4));
      });
      const solid = root.getBoundingClientRect().top < -20;
      if (solid !== this._solid) { this._solid = solid; this.setState({ y: solid ? 100 : 0 }); }
      if (moving) this._raf = requestAnimationFrame(tick);
    };
    this._kick = () => { if (!this._raf) this._raf = requestAnimationFrame(tick); };
    document.addEventListener('scroll', this._kick, true);
    window.addEventListener('resize', this._kick);
    this._kick();
    setTimeout(this._kick, 400);
    setTimeout(this._kick, 1200);

    // Pointer: 3D tilt on [data-tilt], parallax vars on [data-pointer]
    let lastTilt = null;
    this._ptr = (e) => {
      if (reduce || e.pointerType === 'touch') return;
      const tEl = e.target.closest ? e.target.closest('[data-tilt]') : null;
      if (lastTilt && lastTilt !== tEl) { lastTilt.style.setProperty('--rx', '0deg'); lastTilt.style.setProperty('--ry', '0deg'); lastTilt.style.setProperty('--sheen', '0'); lastTilt.classList.remove('tilting'); }
      if (tEl) {
        const r = tEl.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        const k = Number(tEl.dataset.tilt) || 8;
        tEl.style.setProperty('--rx', (-y * k).toFixed(2) + 'deg');
        tEl.style.setProperty('--ry', (x * k * 1.2).toFixed(2) + 'deg');
        tEl.style.setProperty('--mx', ((x + 0.5) * 100).toFixed(1) + '%');
        tEl.style.setProperty('--my', ((y + 0.5) * 100).toFixed(1) + '%');
        tEl.style.setProperty('--sheen', '1');
        tEl.classList.add('tilting');
        clearTimeout(this._tiltT); this._tiltT = setTimeout(() => tEl.classList.remove('tilting'), 120);
      }
      lastTilt = tEl;
      root.querySelectorAll('[data-pointer]').forEach(el => {
        const r = el.getBoundingClientRect();
        if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) { el.style.setProperty('--px', '0'); el.style.setProperty('--py', '0'); return; }
        el.style.setProperty('--px', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
        el.style.setProperty('--py', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
      });
    };
    this._ptrLeave = () => {
      if (lastTilt) { lastTilt.style.setProperty('--rx', '0deg'); lastTilt.style.setProperty('--ry', '0deg'); lastTilt.style.setProperty('--sheen', '0'); }
      lastTilt = null;
      root.querySelectorAll('[data-pointer]').forEach(el => { el.style.setProperty('--px', '0'); el.style.setProperty('--py', '0'); });
    };
    this._docOut = (e) => { if (!e.relatedTarget || e.relatedTarget.nodeName === 'HTML') this._ptrLeave(); };
    document.addEventListener('mouseout', this._docOut);
    document.documentElement.addEventListener('mouseleave', this._ptrLeave);
    window.addEventListener('blur', this._ptrLeave);
    root.addEventListener('pointermove', this._ptr);
    root.addEventListener('pointerleave', this._ptrLeave);
  }
  stopMotion() {
    cancelAnimationFrame(this._raf);
    document.removeEventListener('scroll', this._kick, true);
    window.removeEventListener('resize', this._kick);
    document.removeEventListener('mouseout', this._docOut); document.documentElement.removeEventListener('mouseleave', this._ptrLeave); window.removeEventListener('blur', this._ptrLeave);
    if (this.els.root) { this.els.root.removeEventListener('pointermove', this._ptr); this.els.root.removeEventListener('pointerleave', this._ptrLeave); }
  }
  // Helpers for scenes
  sm(v) { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); }
  cl(v) { return Math.min(1, Math.max(0, v)); }
  // Mark steps in a list by index: '1' current, 'past', 'next'
  markSteps(el, cur, within) {
    el.querySelectorAll('[data-step]').forEach(s => {
      const i = Number(s.dataset.step);
      const v = i === cur ? '1' : (i < cur ? 'past' : 'next');
      if (s.dataset.on !== v) s.dataset.on = v;
      s.style.setProperty('--w', i === cur ? within.toFixed(3) : (i < cur ? '1' : '0'));
    });
  }
  scrollToStep(el, i, n) {
    if (!el) return;
    const vh = window.innerHeight || 900;
    const stage = Math.min(vh, 1200);
    const r = el.getBoundingClientRect();
    const target = r.top + (i + 0.5) / n * (r.height - stage);
    window.scrollBy({ top: target, behavior: 'smooth' });
  }
"""

ARROW = '<svg class="ar" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'


def btn(label, href, light=False, extra=""):
    return f'<a class="btn{" btn-light" if light else ""}" href="{href}" {extra}>{label}{ARROW}</a>'


def tl(label, href):
    return f'<a class="tl" href="{href}">{label}{ARROW}</a>'


# ---------- Product pieces: small portal cards, one per service ----------

def ic(path):
    return f'<span class="ic"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="{path}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>'


ICONS = {
    "cal": "M3 5h12v10H3zM3 8h12M6 3v3M12 3v3",
    "cam": "M3 6h3l1.5-2h3L12 6h3v8H3zM9 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5",
    "tag": "M3 9V3h6l6 6-6 6zM6 6h.01",
    "doc": "M5 2.5h6l3 3v10H5zM11 2.5v3h3M7.5 9h4M7.5 12h4",
    "book": "M3 3.5h5a2 2 0 0 1 2 2v9a1.5 1.5 0 0 0-1.5-1.5H3zM15 3.5h-5",
    "key": "M11.5 3a3.5 3.5 0 1 1-3.3 4.7L3 13v2h2v-1.5h1.5V12h1.5l1-1",
    "chk": "M4 9.5 7.5 13 14 5",
    "sofa": "M3 9V7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2M2 9h14v4H2zM4 13v2M14 13v2",
}


def artefact(key):
    """A product card showing what that service looks like in the owner portal."""
    head = lambda title, sub: f'<div style="display: flex; justify-content: space-between; align-items: baseline; gap: 12px"><div style="font-weight: 600">{title}</div><div style="font-size: 12px; color: #6A7684">{sub}</div></div>'
    if key == "BookingManagement":
        bars = [(1, 3, "#0D3A5C", "Airbnb"), (5, 4, "#2B6FA3", "Vrbo"), (10, 2, "#7CC8FF", "Booking.com"), (13, 2, "#0D3A5C", "Airbnb")]
        b = "".join(f'<div style="position: absolute; top: 6px; bottom: 6px; left: calc({s - 1} * 100% / 14 + 2px); width: calc({l} * 100% / 14 - 4px); border-radius: 6px; background: {c}; color: {"#0B2236" if c == "#7CC8FF" else "#FFF"}; font-size: 11px; display: flex; align-items: center; padding: 0 8px; white-space: nowrap; overflow: hidden">{n}</div>' for s, l, c, n in bars)
        body = f"""{head("Bookings", "Next 14 nights")}
<div style="position: relative; height: 44px; margin-top: 14px; border-radius: 8px; background: repeating-linear-gradient(90deg, rgba(11,34,54,.06) 0 1px, transparent 1px calc(100% / 14)), #F4F6F8">{b}</div>
<div class="note z1" style="margin-top: 16px">{ic(ICONS["cal"])}<div><div style="font-weight: 600">New booking</div><div style="color: #6A7684; font-size: 13px">Fri to Sun · 2 guests · Airbnb</div></div><div style="font-weight: 600; font-variant-numeric: tabular-nums">$612</div></div>"""
    elif key == "PriceOptimization":
        rates = [189, 189, 199, 189, 229, 264, 264]
        mx = 280
        bars = "".join(f'<div style="display: flex; flex-direction: column; align-items: center; gap: 6px; flex: 1"><div style="width: 100%; height: {round(r / mx * 110)}px; border-radius: 6px 6px 3px 3px; background: {"#0D3A5C" if r > 200 else "#C9DCEC"}"></div><div style="font-size: 11px; color: #6A7684">{d}</div></div>' for r, d in zip(rates, "MTWTFSS"))
        body = f"""{head("Nightly rates", "This week")}
<div style="display: flex; align-items: flex-end; gap: 8px; height: 140px; margin-top: 14px">{bars}</div>
<div class="note z1" style="margin-top: 16px">{ic(ICONS["tag"])}<div><div style="font-weight: 600">Saturday raised to $264</div><div style="color: #6A7684; font-size: 13px">Long weekend demand</div></div><div style="font-size: 12px; color: #2B6FA3">Why</div></div>"""
    elif key == "Cleaning":
        cells = "".join(f'<div style="aspect-ratio: 4 / 3; border-radius: 8px; background: linear-gradient(160deg, {a}, {b}); display: flex; align-items: flex-end; padding: 6px 8px; font-size: 11px; color: #0B2236">{n}</div>' for n, a, b in [("Kitchen", "#E3EEF6", "#C7DAEA"), ("Bath", "#EAF2F8", "#D1E2EF"), ("Bedroom", "#DCE8F2", "#BFD3E5"), ("Living", "#E6EEF5", "#CADBEA"), ("Entry", "#EEF3F7", "#D6E3EE"), ("Deck", "#DDEAF3", "#C2D6E8")])
        body = f"""{head("Clean, Mar 14", "After photos")}
<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 14px">{cells}</div>
<div class="note z1" style="margin-top: 16px">{ic(ICONS["cam"])}<div><div style="font-weight: 600">Clean done</div><div style="color: #6A7684; font-size: 13px">14 photos, room by room</div></div><div style="font-size: 12px; color: #2B6FA3">View</div></div>"""
    elif key == "GuestBooks":
        rows = "".join(f'<div style="display: grid; grid-template-columns: 90px minmax(0, 1fr); gap: 12px; padding: 9px 0; border-top: 1px solid rgba(11,34,54,.08); font-size: 13px"><span style="color: #6A7684">{k}</span><span>{v}</span></div>' for k, v in [("Check-in", "From 4 pm, code by message"), ("Wi-Fi", "Card by the kettle"), ("Swim", "Cultus Lake, 20 min"), ("Checkout", "By 11 am")])
        body = f"""{head("Guest book", "Live link")}
<div class="sf" style="font-size: 30px; line-height: 1; margin-top: 12px">Welcome in.</div>
<div style="margin-top: 10px">{rows}</div>
<div class="note z1" style="margin-top: 14px">{ic(ICONS["book"])}<div><div style="font-weight: 600">Sent to Friday's guest</div><div style="color: #6A7684; font-size: 13px">Opened 2 days before arrival</div></div><div></div></div>"""
    elif key == "InteriorDesign":
        lines = "".join(f'<div style="display: flex; justify-content: space-between; padding: 9px 0; border-top: 1px solid rgba(11,34,54,.08); font-size: 13px"><span>{k}</span><span style="font-variant-numeric: tabular-nums">{v}</span></div>' for k, v in [("Sofa, 3 seat", "$1,240.00"), ("Bedding, 2 sets", "$318.40"), ("Lamps and art", "$286.75"), ("Kitchen kit", "$412.10")])
        body = f"""{head("Living room plan", "Approved")}
<div style="height: 8px; border-radius: 4px; background: #E6E9EC; margin-top: 14px; overflow: hidden"><div style="height: 100%; width: 72%; background: #0D3A5C; border-radius: 4px"></div></div>
<div style="display: flex; justify-content: space-between; font-size: 12px; color: #6A7684; margin-top: 6px"><span>$2,257.25 spent</span><span>Budget $3,100</span></div>
<div style="margin-top: 8px">{lines}</div>
<div class="note z1" style="margin-top: 14px">{ic(ICONS["doc"])}<div><div style="font-weight: 600">Receipt added</div><div style="color: #6A7684; font-size: 13px">Sofa, at cost</div></div><div></div></div>"""
    else:  # Licensing
        items = "".join(f'<div style="display: flex; align-items: center; gap: 10px; padding: 9px 0; border-top: 1px solid rgba(11,34,54,.08); font-size: 13px"><span style="width: 20px; height: 20px; border-radius: 50%; background: {"#0D3A5C" if d else "#FFFFFF"}; border: 1px solid {"#0D3A5C" if d else "rgba(11,34,54,.25)"}; display: inline-flex; align-items: center; justify-content: center"><svg width="12" height="12" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 9.5 7.5 13 14 5" fill="none" stroke="{"#FFFFFF" if d else "transparent"}" stroke-width="2"/></svg></span>{k}</div>' for k, d in [("Principal residence check", 1), ("Fire safety self-inspection", 1), ("City business licence", 1), ("Provincial registration", 1), ("Renewal reminder set", 0)])
        body = f"""{head("Licensing", "4 of 5 done")}
<div style="margin-top: 10px">{items}</div>
<div class="note z1" style="margin-top: 14px">{ic(ICONS["key"])}<div><div style="font-weight: 600">Registration approved</div><div style="color: #6A7684; font-size: 13px">Number added to every listing</div></div><div></div></div>"""
    return f'<div style="padding: 22px; transform-style: preserve-3d">{body}</div>'


def portal_rig(scale_label=True):
    """The owner portal, built in layers so it can be pulled apart in 3D. 1100 x 690 design size."""
    nav = "".join(f'<div style="padding: 9px 12px; border-radius: 8px; {"background: rgba(255,255,255,.12); color: #FFFFFF" if i == 0 else "color: #B9CCDD"}">{n}</div>' for i, n in enumerate(["Overview", "Bookings", "Statements", "Receipts", "Clean photos", "Calendar"]))
    kpis = "".join(f'<div style="flex: 1; background: #FFFFFF; border: 1px solid rgba(11,34,54,.08); border-radius: 12px; padding: 14px 16px; box-shadow: var(--e1)"><div style="font-size: 12px; color: #6A7684">{k}</div><div class="sf" style="font-size: 32px; line-height: 1.1; margin-top: 4px; color: {c}">{v}</div></div>' for k, v, c in [("Booking revenue", "$6,320.00", "#0B2236"), ("TruPlan, 22%", "-$1,390.40", "#56626F"), ("Paid to you", "$4,820.00", "#0D3A5C")])
    rows = "".join(f'<div style="display: grid; grid-template-columns: 34px minmax(0, 1.4fr) 1fr 1fr 80px; gap: 12px; align-items: center; padding: 10px 0; border-top: 1px solid rgba(11,34,54,.07); font-size: 13px"><span style="width: 30px; height: 30px; border-radius: 50%; background: {bg}; display: inline-flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 600; color: #0B2236">{ini}</span><span>{n}</span><span style="color: #6A7684">{d}</span><span style="color: #6A7684">{ch}</span><span style="text-align: right; font-variant-numeric: tabular-nums">{amt}</span></div>' for ini, n, d, ch, amt, bg in [("JL", "Guest, 2 nights", "Mar 1 to 3", "Airbnb", "$412.00", "#DCE8F2"), ("MK", "Family, 4 nights", "Mar 5 to 9", "Vrbo", "$1,036.00", "#E6E0F0"), ("SR", "Couple, 3 nights", "Mar 12 to 15", "Booking.com", "$689.00", "#DCE6D9"), ("AT", "Guest, 5 nights", "Mar 17 to 22", "Airbnb", "$1,245.00", "#F1E9D2"), ("You", "Owner stay", "Mar 24 to 26", "Calendar", "$0.00", "#E9E6DD")])
    photos = "".join(f'<div style="border-radius: 8px; background: linear-gradient(160deg, {a}, {b})"></div>' for a, b in [("#E3EEF6", "#C7DAEA"), ("#EAF2F8", "#D1E2EF"), ("#DCE8F2", "#BFD3E5"), ("#E6EEF5", "#CADBEA")])
    tag = lambda t: f'<span class="pt-tag" style="position: absolute; left: 0; top: -34px; background: #0B2236; color: #FFFFFF; font-size: 12px; font-weight: 500; padding: 5px 10px; border-radius: 6px; white-space: nowrap; opacity: var(--tag, 0)">{t}</span>'
    return f"""<div class="pt-rig" style="position: absolute; left: 50%; top: 50%; width: 1100px; height: 690px; transform-style: preserve-3d; will-change: transform">
<div class="pt-layer" data-layer="0" style="position: absolute; inset: 0; border-radius: 20px; background: #F6F5F1; border: 1px solid rgba(11,34,54,.1); box-shadow: var(--e4); overflow: hidden">
<div style="position: absolute; left: 0; top: 0; bottom: 0; width: 200px; background: #0D3A5C; padding: 22px 14px; font-size: 14px; display: flex; flex-direction: column; gap: 4px">
<div style="font-size: 20px; font-weight: 700; margin: 0 0 22px 10px"><span style="color: #FFFFFF">Tru</span><span style="color: #7CC8FF">Host</span></div>{nav}
<div style="margin-top: auto; padding: 10px 12px; color: #B9CCDD; font-size: 13px">Cedar Ridge Cabin</div>
</div>
</div>
<div class="pt-layer" data-layer="1" style="position: absolute; left: 228px; right: 28px; top: 26px; height: 52px; display: flex; justify-content: space-between; align-items: center">
<div><div style="font-size: 13px; color: #6A7684">Overview</div><div class="sf" style="font-size: 30px; line-height: 1">March statement</div></div>
<div style="display: flex; gap: 8px"><span style="padding: 8px 12px; border-radius: 8px; border: 1px solid rgba(11,34,54,.14); background: #FFFFFF; font-size: 13px">March</span><span style="padding: 8px 12px; border-radius: 8px; background: #0D3A5C; color: #FFFFFF; font-size: 13px">Download PDF</span></div>
</div>
<div class="pt-layer" data-layer="2" style="position: absolute; left: 228px; right: 28px; top: 100px; height: 96px; display: flex; gap: 14px">{tag("Every dollar, in plain sight")}{kpis}</div>
<div class="pt-layer" data-layer="3" style="position: absolute; left: 228px; width: 520px; top: 218px; bottom: 26px; background: #FFFFFF; border: 1px solid rgba(11,34,54,.08); border-radius: 14px; padding: 16px 18px; box-shadow: var(--e2)">{tag("Every booking")}
<div style="display: flex; justify-content: space-between; font-weight: 600; font-size: 14px; margin-bottom: 6px"><span>Bookings</span><span style="color: #6A7684; font-weight: 400">5 this month</span></div>{rows}</div>
<div class="pt-layer" data-layer="4" style="position: absolute; left: 768px; right: 28px; top: 218px; height: 228px; background: #FFFFFF; border: 1px solid rgba(11,34,54,.08); border-radius: 14px; padding: 16px 18px; box-shadow: var(--e2)">{tag("Every clean, photographed")}
<div style="display: flex; justify-content: space-between; font-weight: 600; font-size: 14px"><span>Clean photos</span><span style="color: #6A7684; font-weight: 400">Mar 22</span></div>
<div style="display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; gap: 8px; height: 160px; margin-top: 12px">{photos}</div></div>
<div class="pt-layer" data-layer="5" style="position: absolute; left: 768px; right: 28px; top: 464px; bottom: 26px; background: #FFFFFF; border: 1px solid rgba(11,34,54,.08); border-radius: 14px; padding: 16px 18px; box-shadow: var(--e2)">{tag("Every receipt")}
<div style="font-weight: 600; font-size: 14px">Receipts</div>
<div style="display: flex; justify-content: space-between; padding: 10px 0 0; font-size: 13px"><span>Coffee, soap, linens</span><span style="font-variant-numeric: tabular-nums">$109.60</span></div>
<div style="display: flex; justify-content: space-between; padding: 8px 0 0; font-size: 13px; color: #6A7684"><span>At cost, receipt attached</span><span>PDF</span></div>
<div style="height: 1px; background: rgba(11,34,54,.08); margin: 12px 0"></div>
<div style="display: flex; justify-content: space-between; font-size: 13px"><span>Paid to you</span><span style="font-weight: 600; font-variant-numeric: tabular-nums">$4,820.00</span></div></div>
</div>"""


PORTAL_FX = r"""
    portal(el, p, v) {
      const rig = el.querySelector('.pt-rig'); if (!rig) return;
      const a = this.sm(p / 0.28), b = this.sm((p - 0.42) / 0.3), c = this.sm((p - 0.8) / 0.2);
      const explode = a * (1 - b);
      const fit = Math.min(v.vw * 0.86 / 1100, v.stage * 0.68 / 690);
      const fill = Math.max(v.vw / 1100, v.stage / 690) * 1.04;
      const s = fit * (0.82 + 0.18 * b) * (1 - c) + fill * c;
      const rx = 54 * (1 - b), rz = -34 * (1 - b);
      const y = (1 - a) * 160 + explode * 40;
      rig.style.transform = 'translate(-50%, -50%) translateY(' + y.toFixed(1) + 'px) scale(' + s.toFixed(4) + ') rotateX(' + rx.toFixed(2) + 'deg) rotateZ(' + rz.toFixed(2) + 'deg)';
      rig.style.setProperty('--tag', this.sm((explode - 0.55) / 0.3).toFixed(3));
      rig.querySelectorAll('[data-layer]').forEach(l => { const i = Number(l.dataset.layer); l.style.transform = 'translateZ(' + (explode * i * 74).toFixed(1) + 'px)'; });
      const t = el.querySelector('.pt-title'); if (t) { t.style.opacity = (1 - this.sm((p - 0.3) / 0.14)).toFixed(3); t.style.transform = 'translateY(' + (-this.sm(p / 0.45) * 60).toFixed(1) + 'px)'; }
      const f = el.querySelector('.pt-final'); if (f) { const o = this.sm((p - 0.86) / 0.1); f.style.opacity = o.toFixed(3); f.style.transform = 'translate(-50%, -50%) translateY(' + ((1 - o) * 24).toFixed(1) + 'px)'; f.style.pointerEvents = o > 0.5 ? 'auto' : 'none'; }
      const caps = el.querySelectorAll('[data-cap]');
      caps.forEach(cp => { const i = Number(cp.dataset.cap); const lo = 0.12 + i * 0.12; const o = this.sm((p - lo) / 0.08) * (1 - this.sm((p - lo - 0.12) / 0.06)); cp.style.opacity = o.toFixed(3); cp.style.transform = 'translateY(' + ((1 - o) * 16).toFixed(1) + 'px)'; });
    },"""


def portal_scene(height=4400, title="Everything, as it happens.", kick="The owner portal"):
    caps = ["Bookings land the moment a guest books.", "Clean photos arrive before the next guest does.", "Receipts attach to the month they belong to.", "And it all adds up to one statement you can check."]
    caps_html = "".join(f'<p data-cap="{i}" style="position: absolute; left: 50%; bottom: 8vh; margin: 0; width: min(560px, 90vw); translate: -50% 0; text-align: center; font-size: clamp(18px, 1.6vw, 24px); line-height: 1.35; color: #0B2236; opacity: 0; width: fit-content; max-width: min(620px, 90vw); padding: 14px 22px; background: rgba(251,250,247,.96); border: 1px solid rgba(11,34,54,.08); border-radius: 12px; box-shadow: var(--e3)">{c}</p>' for i, c in enumerate(caps))
    return f"""<!-- PORTAL: the owner portal is pulled apart in 3D, then reassembles and fills the screen -->
<section id="portal" data-scene="portal" style="position: relative; height: {height}px; background: linear-gradient(180deg, #F4F2EC 0%, #E9E6DD 100%)">
<div class="stage" style="perspective: 2600px">
<div class="pt-title" style="position: absolute; left: 0; right: 0; top: 13vh; text-align: center; padding: 0 24px; z-index: 2">
<p class="kick" style="margin-bottom: 14px">{kick}</p>
<h2 class="h2">{title}</h2>
</div>
{portal_rig()}
{caps_html}
<div class="pt-final surf" style="position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); padding: 26px 28px; text-align: center; width: min(440px, calc(100% - 40px)); opacity: 0; z-index: 3">
<div class="sf" style="font-size: 34px; line-height: 1.05">Your place, in one view.</div>
<p class="muted" style="margin: 10px 0 20px; font-size: 15px">Illustrative screens. In the build, the live portal from the TruHost monorepo fills this frame.</p>
<div style="display: flex; flex-wrap: wrap; gap: 14px; justify-content: center">{btn("Get a free estimate", "Contact.dc.html")}<a class="ghost" href="Main.dc.html#portal" style="min-height: 52px">Owner login</a></div>
</div>
</div>
</section>
"""


def footer_html():
    col = lambda title, links: (
        f'<div><div style="font-size: 14px; color: #6A7684; margin-bottom: 14px">{title}</div>'
        + "".join(f'<a href="{f}" style="display: block; padding: 5px 0; text-decoration: none">{n}</a>' for f, n in links)
        + "</div>"
    )
    lab = lambda n: n.replace("Airbnb ", "")[0].upper() + n.replace("Airbnb ", "")[1:]
    return f"""<!-- Footer -->
<footer style="background: #F4F2EC; padding: 0 0 40px">
<div class="wrap">
<div data-reveal class="rv-rise" style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 32px; padding: 96px 0 64px; border-top: 1px solid var(--line)">
<div class="sf" style="font-size: clamp(48px, 6vw, 96px); line-height: .92; letter-spacing: -0.03em; max-width: 9em">Your rental, fully run.</div>
{btn("Get a free estimate", "Contact.dc.html")}
</div>
<div class="fg4">
<div>
<div style="font-weight: 700; font-size: 24px; letter-spacing: -0.02em"><span style="color: #0D3A5C">Tru</span><span style="color: #2B6FA3">Host</span></div>
<p class="muted" style="margin: 12px 0 0; max-width: 300px; font-size: 15px">Short-term rental management in Chilliwack, BC. One plan, every dollar in plain sight.</p>
</div>
{col("Airbnb management", [("Management.dc.html", "Overview")] + [(f, lab(n)) for f, n, d in SERVICES])}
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


def statement_card(compact=False):
    rows = [("Booking revenue", "$6,320.00", "#0B2236"), ("TruPlan, 22%", "-$1,390.40", "#56626F"), ("Supplies, at cost", "-$109.60", "#56626F")]
    r = "".join(f'<div style="display: flex; justify-content: space-between; padding: 11px 0; border-top: 1px solid rgba(11,34,54,.1); font-size: 15px; color: {c}; font-variant-numeric: tabular-nums"><span>{k}</span><span>{v}</span></div>' for k, v, c in rows)
    return f"""<div data-tilt="10" class="tilt sheen surf" style="padding: 26px 28px; width: min(400px, 100%); color: #0B2236">
<div class="z1" style="display: flex; justify-content: space-between; align-items: center"><div style="font-weight: 600">March statement</div><span style="font-size: 12px; padding: 4px 8px; border-radius: 6px; background: #E3EEF7; color: #0D3A5C">PDF</span></div>
<div class="z1" style="margin-top: 14px">{r}</div>
<div class="z2" style="display: flex; justify-content: space-between; align-items: baseline; padding-top: 14px; border-top: 1px solid #0B2236"><span style="font-weight: 600">Paid to you</span><span class="sf" style="font-size: 46px; line-height: 1">$4,820.00</span></div>
</div>"""


def cta_band(title="Thinking about your place?", body="Tell us a little about it. We'll come back with an honest estimate, and if it isn't a good fit, we'll say so."):
    return f"""<!-- Closing call to action, with the product in hand -->
<section style="background: #0D3A5C; color: #FFFFFF; padding: var(--sec) 0; overflow: hidden">
<div class="wrap g2b" style="align-items: center">
<div data-reveal class="rv-rise">
<h2 class="h2">{title}</h2>
<p style="margin: 24px 0 0; color: #C7D7E6; max-width: 440px">{body}</p>
<div style="margin-top: 32px">{btn("Get a free estimate", "Contact.dc.html", light=True)}</div>
</div>
<div data-reveal class="rv-tilt" style="display: flex; justify-content: center">{statement_card()}</div>
</div>
</section>
"""


def page(file, title, search, body, logic, scene_fx="", props=None, preview_h=5200, nav_cta="Contact.dc.html", extra_init="{}"):
    base = file.split(".")[0]
    props = dict(props or {})
    props["$preview"] = {"width": 1440, "height": preview_h}
    pj = json.dumps(props).replace("'", "&#39;")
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
<div class="r {{{{rootClass}}}}" ref="{{{{rootRef}}}}">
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
    this.state = Object.assign({{ y: 0, navOpen: false, navMob: false }}, {extra_init}, this.initState ? this.initState(props) : {{}});
    this.sceneFx = {{{scene_fx}
    }};
  }}
  componentDidMount() {{ this.startMotion(); if (this.mounted2) this.mounted2(); }}
  componentWillUnmount() {{ this.stopMotion(); clearTimeout(this._navT); if (this.unmount2) this.unmount2(); }}
{ENGINE_JS}
{nav_js(base)}
  navVals2(v) {{ const sv = {json.dumps([f.split('.')[0] for f,*_ in SERVICES]+['Management'])}; v.mgCls = sv.indexOf({json.dumps(base)}) >= 0 ? 'on' : ''; v.leaveNow = () => {{ clearTimeout(this._navT); if (this.state.navOpen) this.setState({{ navOpen: false }}); }}; return v; }}
  refFor(k) {{ this._refs = this._refs || {{}}; if (!this._refs[k]) this._refs[k] = (el) => {{ this.els[k] = el; }}; return this._refs[k]; }}
  renderVals() {{
    const solid = this.state.y > 20 || this.state.navOpen || this.state.navMob || this.forceSolid;
    return Object.assign({{
      rootRef: this.refFor('root'), rootClass: '',
      navCls: (this.state.y > 20 ? 'nav-s ' : '') + (this.state.navOpen ? 'nav-o' : ''),
      navBg: solid ? 'rgba(244,242,236,.97)' : 'rgba(244,242,236,0)',
      navLine: solid ? 'rgba(11,34,54,.1)' : 'rgba(11,34,54,0)',
      nav: this.navVals2(this.navVals({json.dumps(nav_cta)}))
    }}, this.renderVals2 ? this.renderVals2() : {{}});
  }}
{logic}
}}
</script>
</body>
</html>
"""


# ---------- v6.1 nav: a contained floating bar with a mega menu ----------
NAV_ICON = {"InteriorDesign": "sofa", "GuestBooks": "book", "Cleaning": "cam", "PriceOptimization": "tag", "Licensing": "key", "BookingManagement": "cal"}

CSS += """
.nvw{position:sticky;top:0;z-index:100;height:0}
.nv{position:absolute;left:50%;top:14px;transform:translateX(-50%);width:min(1120px,calc(100vw - 32px));transition:width .7s var(--ease),top .7s var(--ease)}
.nv.nav-s{width:min(1000px,calc(100vw - 32px));top:10px}
.nvbar{position:relative;z-index:2;height:60px;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:0 8px 0 22px;border-radius:16px;background:#FBFAF7;-webkit-border:1px solid rgba(11,34,54,.08);box-shadow:0 1px 0 rgba(255,255,255,.7) inset,0 10px 30px -16px rgba(11,34,54,.28);transition:box-shadow .5s var(--ease),background .5s}
.nv.nav-s .nvbar{background:#FBFAF7;box-shadow:0 1px 0 rgba(255,255,255,.7) inset,0 18px 44px -18px rgba(11,34,54,.38)}
.nv.nav-o .nvbar{border-radius:16px 16px 16px 16px}
.nvl{display:flex;align-items:center;gap:2px}
.r .nvl>a,.nvl>button{position:relative;display:inline-flex;align-items:center;gap:6px;height:40px;padding:0 14px;border-radius:10px;border:0;background:none;cursor:pointer;text-decoration:none;font:500 14.5px 'Geist',sans-serif;letter-spacing:-.005em;color:#3A4A5A;transition:background .25s var(--ease),color .25s}
.nvl>a:hover,.nvl>button:hover,.nvl>button[aria-expanded="true"]{background:rgba(11,34,54,.055);color:var(--ink)}
.nvl>a[aria-current="page"],.nvl>button.on{color:var(--ink)}
.nvl>a[aria-current="page"]::after,.nvl>button.on::after{content:'';position:absolute;left:14px;right:14px;bottom:6px;height:1.5px;border-radius:2px;background:var(--navy)}
.nvl>button.on::after{right:30px}
.nvr{display:flex;align-items:center;gap:6px}
.nvr .lg{height:40px;display:inline-flex;align-items:center;padding:0 12px;border-radius:10px;font:500 14.5px 'Geist',sans-serif;color:#3A4A5A;text-decoration:none;transition:background .25s}
.nvr .lg:hover{background:rgba(11,34,54,.055);color:var(--ink)}
.nvr .btn{min-height:44px;height:44px;padding:0 16px 0 18px;border-radius:11px;font-size:14.5px}
.nvlogo{display:inline-flex;align-items:center;gap:10px;text-decoration:none;font-size:20px;font-weight:700;letter-spacing:-.025em}
.nvlogo .mk{width:28px;height:28px;border-radius:8px;background:linear-gradient(150deg,#174B74,#0D3A5C);display:flex;align-items:center;justify-content:center;box-shadow:0 4px 10px -4px rgba(13,58,92,.6)}
.mmp{position:absolute;z-index:1;left:0;right:0;top:68px;border-radius:18px;background:#FBFAF7;border:1px solid rgba(11,34,54,.08);box-shadow:0 40px 80px -30px rgba(11,34,54,.42),0 12px 24px -12px rgba(11,34,54,.14);overflow:hidden;transform-origin:50% 0;animation:mmp .5s var(--ease) both}
@keyframes mmp{from{opacity:0;transform:translateY(-8px) scale(.985)}to{opacity:1;transform:none}}
.mmg{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr)}
.mmi{display:grid;grid-template-columns:40px minmax(0,1fr);gap:14px;align-items:start;padding:14px;border-radius:12px;text-decoration:none;color:var(--ink);transition:background .25s var(--ease);animation:mmi .55s var(--ease) both;animation-delay:calc(.04s + var(--i,0) * .035s)}
@keyframes mmi{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.mmi:hover,.mmi:focus-visible{background:#F1EFE9}
.mmi .ic{width:40px;height:40px;border-radius:11px;display:flex;align-items:center;justify-content:center;background:#E8F0F7;color:var(--navy);transition:background .25s,color .25s,transform .4s var(--ease)}
.mmi:hover .ic{background:var(--navy);color:#fff;transform:translateY(-1px)}
.mmi .t{display:flex;align-items:center;gap:6px;font-weight:600;font-size:15px}
.mmi .t .ar{opacity:0;transform:translateX(-4px);transition:opacity .25s,transform .35s var(--ease)}
.mmi:hover .t .ar{opacity:1;transform:none}
.mmi .d{font-size:13.5px;color:#5E6B78;margin-top:2px;line-height:1.4}
.r .mmf,.r .mmf span{color:#fff}.r .mmf .mini,.r .mmf .mini span{color:var(--ink)}.r .mmf .mini span.lab{color:#6A7684}.mmf{position:relative;margin:10px;border-radius:14px;padding:24px;background:#0D3A5C;color:#fff;display:flex;flex-direction:column;justify-content:space-between;min-height:100%;overflow:hidden;animation:mmi .6s var(--ease) both;animation-delay:.08s}
.mmf .mini{margin-top:18px;background:#FBFAF7;color:var(--ink);border-radius:12px;padding:14px 16px;box-shadow:0 24px 40px -18px rgba(0,0,0,.55);transform:perspective(900px) rotateX(10deg) rotateZ(-2deg);transform-origin:50% 100%;transition:transform .7s var(--ease)}
.mmf:hover .mini{transform:perspective(900px) rotateX(0) rotateZ(0) translateY(-4px)}
.mmfoot{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:14px 22px;border-top:1px solid rgba(11,34,54,.08);background:#F5F3EE;font-size:13.5px;color:#5E6B78}
.mmfoot a{color:var(--ink);font-weight:600;text-decoration:none;display:inline-flex;align-items:center;gap:6px}
.nvm{display:none}
.mob a{display:flex;justify-content:space-between;align-items:center;min-height:48px;padding:0 6px;border-top:1px solid rgba(11,34,54,.08);text-decoration:none;font-size:16px;color:var(--ink)}
@media (max-width:900px){.nvl,.nvr .lg{display:none}.nvm{display:inline-flex}.nvr .btn{display:none}}
@media (prefers-reduced-motion:reduce){.mmp,.mmi,.mmf{animation:none}.nv{transition:none}}
"""


def nav_html():
    key = lambda f: f.split(".")[0]
    top = "".join(f'<a href="{f}" aria-current="{{{{nav.cur.{key(f)}}}}}" onMouseEnter="{{{{nav.leaveNow}}}}">{n}</a>' for f, n in TOP)
    items = "\n".join(
        f'<a class="mmi" href="{f}" onClick="{{{{nav.close}}}}" style="--i: {i}">{ic(ICONS[NAV_ICON[key(f)]])}<span><span class="t">{n.replace("Airbnb ", "")[0].upper() + n.replace("Airbnb ", "")[1:]}{ARROW}</span><span class="d" style="display: block">{d}</span></span></a>'
        for i, (f, n, d) in enumerate(SERVICES))
    mob = "\n".join(f'<a href="{f}" onClick="{{{{nav.close}}}}"><span>{n}</span>{ARROW}</a>' for f, n in [("Management.dc.html", "Airbnb management")] + [(s[0], "&nbsp;&nbsp;&nbsp;&nbsp;" + s[1].replace("Airbnb ", "")[0].upper() + s[1].replace("Airbnb ", "")[1:]) for s in SERVICES] + TOP + [("Main.dc.html#portal", "Owner login")])
    logo_mark = '<span class="mk" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 14 14"><path d="M2 6.2 7 2l5 4.2V12H2z" fill="none" stroke="#7CC8FF" stroke-width="1.6" stroke-linejoin="round"/><path d="M5.6 12V8.6h2.8V12" fill="none" stroke="#fff" stroke-width="1.6"/></svg></span>'
    return f"""<!-- Nav: a contained floating bar. Airbnb management opens a mega menu -->
<div class="nvw">
<nav aria-label="Main" class="nv {{{{navCls}}}}" onMouseLeave="{{{{nav.leave}}}}">
<div class="nvbar">
<a href="Main.dc.html" class="nvlogo" aria-label="TruHost home">{logo_mark}<span><span style="color: #0D3A5C">Tru</span><span style="color: #2B6FA3">Host</span></span></a>
<div class="nvl">
<button type="button" class="{{{{nav.mgCls}}}}" onClick="{{{{nav.toggle}}}}" onMouseEnter="{{{{nav.enter}}}}" aria-expanded="{{{{nav.openAria}}}}" aria-controls="mm">Airbnb management <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" style="transform: {{{{nav.chev}}}}; transition: transform .35s var(--ease)"><path d="M1.5 3.5 5 7l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg></button>
{top}
</div>
<div class="nvr">
<a href="Main.dc.html#portal" class="lg">Owner login</a>
<a class="btn" href="{{{{nav.ctaHref}}}}">Free estimate{ARROW}</a>
<button type="button" class="ghost nvm" onClick="{{{{nav.toggleMob}}}}" aria-expanded="{{{{nav.mobAria}}}}" style="border-radius: 11px">Menu</button>
</div>
</div>
<sc-if value="{{{{nav.open}}}}" hint-placeholder-val="{{{{ false }}}}">
<div id="mm" class="mmp" onMouseEnter="{{{{nav.enter}}}}">
<div class="mmg">
<div style="padding: 18px 12px 12px 14px">
<div style="padding: 0 14px 8px; font-size: 13px; color: #6A7684">Six services, one 22% plan</div>
<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px">{items}</div>
</div>
<a href="Management.dc.html" class="mmf" onClick="{{{{nav.close}}}}" style="text-decoration: none">
<span>
<span style="display: block; font-size: 13px; color: #9FC3E3 !important">Airbnb management</span>
<span class="sf" style="display: block; font-size: 30px; line-height: 1.04; margin-top: 8px">We run the whole stay. <span class="it" style="color: #7CC8FF !important">You see all of it.</span></span>
</span>
<span class="mini">
<span style="display: flex; justify-content: space-between; font-size: 12px"><span class="lab">March statement</span><span class="lab">PDF</span></span>
<span style="display: flex; justify-content: space-between; align-items: baseline; margin-top: 6px"><span style="font-size: 13px; font-weight: 600">Paid to you</span><span class="sf" style="font-size: 28px; line-height: 1">$4,820.00</span></span>
</span>
<span style="display: inline-flex; align-items: center; gap: 8px; margin-top: 18px; font-size: 14px; font-weight: 600">How management works{ARROW}</span>
</a>
</div>
<div class="mmfoot"><span>Taking new places in Chilliwack for 2027.</span><a href="Contact.dc.html" onClick="{{{{nav.close}}}}">Get a free estimate{ARROW}</a></div>
</div>
</sc-if>
<sc-if value="{{{{nav.mob}}}}" hint-placeholder-val="{{{{ false }}}}">
<div class="mmp mob" style="padding: 8px 14px 14px">{mob}<div style="padding-top: 14px">{btn("Free estimate", "Contact.dc.html")}</div></div>
</sc-if>
</nav>
</div>
"""

# ---------- v6.2 type system: one family, Apple-style optical rules ----------
CSS += """
.r{font-size:17px;line-height:1.55;letter-spacing:-0.011em;font-feature-settings:'ss01','cv11';font-optical-sizing:auto}
.sf{font-family:'Geist',system-ui,sans-serif;font-weight:560;letter-spacing:-0.032em}
.h1{font-weight:600;font-size:clamp(44px,5.4vw,84px);line-height:1;letter-spacing:-0.048em;text-wrap:balance}
.h2{font-weight:600;font-size:clamp(34px,3.7vw,58px);line-height:1.04;letter-spacing:-0.04em;text-wrap:balance}
.h3{font-weight:600;font-size:clamp(24px,2vw,30px);line-height:1.1;letter-spacing:-0.028em}
.it{font-style:normal;color:#6B7A88}
.lede{font-size:clamp(18px,1.3vw,20px);line-height:1.5;letter-spacing:-0.014em;text-wrap:pretty}
.kick{font-size:13px;font-weight:500;letter-spacing:0;color:#5E6B78}
.small{font-size:14px;letter-spacing:-0.005em}
.stp .t{font-weight:560;letter-spacing:-0.03em}
.btn{font-weight:550;letter-spacing:-0.01em}
p{text-wrap:pretty}
.r [class*="tabular"],.r .sf{font-variant-numeric:tabular-nums}
"""

CSS += """
.sheen::after{display:none}
"""
