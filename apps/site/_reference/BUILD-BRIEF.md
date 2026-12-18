# TruHost website: build brief for Claude Code

Build the TruHost marketing site as an Astro app at `apps/site` in the TruHost monorepo, deployed to Cloudflare Pages at truhost.ca (www redirects to the apex). The approved design is the mockup in `project-v6/` (12 pages, `.dc.html` files). Treat it as the visual and motion spec: match it, don't redesign it.

## Reference files (put this folder in the repo at `apps/site/_reference/`)
- `project-v6/*.dc.html`: the 12 approved pages. The markup is inside `<x-dc>`; the logic and scroll scenes are in the `<script data-dc-script>` class.
- `src2/kit.py`: design tokens, all CSS, the motion engine (`ENGINE_JS`), the nav and mega menu, the footer, the portal illustrations.
- `src2/home.py`, `src2/svc2.py`, `src2/pages2.py`: the page structure and every scene's code.
- `src2/rewrite.py`: final copy for headlines and intros. It overrides the text in the .py files.

## Pages
- `/`: Home
- `/airbnb-management`: overview
- Six service pages under `/airbnb-management/`:
  - `interior-design`
  - `guest-books`
  - `cleaning`
  - `price-optimization`
  - `licensing`
  - `booking-management`
- `/pricing`, `/about`, `/contact` and `/blog`

## Stack and structure
- Use Astro with static output. Keep client JavaScript to small islands.
- Port the motion engine from `kit.py ENGINE_JS` into one plain TypeScript module, `src/lib/motion.ts`. Load it once in the base layout. Don't add GSAP unless something can't be done without it.
  - One requestAnimationFrame loop with lerp smoothing (0.12).
  - `[data-scene]` elements get `--p` and a per-scene function.
  - `[data-reveal]` elements get `--r`.
  - `[data-tilt]` elements tilt toward the pointer.
  - `[data-pointer]` elements get pointer parallax that recentres when the mouse leaves the window.
  - `[data-par]` elements get parallax.
  - No framework re-renders while scrolling.
- Write each scene (hero, svc, money, portal, proc, track, story) as its own small function in `src/scenes/`.
- Use islands (vanilla JS or Preact) only for the interactive pieces:
  - the TruPlan calculator
  - the estimate form
  - the mega menu
  - the service widgets
  - the blog filter
  - the contact form
- Shared components: Nav (floating contained bar plus mega menu), Footer, CtaBand, StatementCard, PortalRig, Artefact (the per-service portal cards), FAQ.

## Design rules (keep these)
- **Type:** Geist only.
  - Headlines are weight 600 with letter-spacing from -0.04em to -0.048em and `text-wrap: balance`.
  - Body text is 17px at 1.55 line height.
  - The emphasis phrase in a headline is grey (#6B7A88), not italic.
- **Colours:**
  - paper #F4F2EC, sand #E9E6DD, card #FBFAF7
  - ink #0B2236, navy #0D3A5C, link #2B6FA3, sky #7CC8FF
  - NO orange, NO gold, NO green.
- **Depth:** depth comes from shadow tokens only (--e1 to --e4). No glass, blur, glows, gradient buttons or sheen.
- **Radii:** controls 8, cards 14, devices 20.
- **Easing:** cubic-bezier(.22,1,.36,1). Animate only transform and opacity. Respect prefers-reduced-motion.
- **Copy:** one sentence per headline, intro, caption and card line. The long About story and FAQ answers are the only exceptions. No exclamation marks or hype.
  - Don't claim a portfolio size, years in business, reviews or ratings.
  - Don't use the line "Better stays. Higher returns."
- **Accessibility:** AA contrast, touch targets of at least 44px, visible focus, and a reduced-motion fallback for every scene.

## Facts to keep exact
- TruPlan is 22% of booking revenue. Booking revenue is the payout minus the guest cleaning fee.
- The guest cleaning fee goes to TruHost.
- Supplies are charged at cost, with receipts.
- Owner stays carry a standard cleaning charge.
- Worked example: $6,320 → $1,390.40 fee → $109.60 supplies → $4,820.00 paid to the owner.
- Licensing (checked Dec 2026): B.C.'s principal residence requirement applies in Chilliwack. The provincial registry costs $100 a year for a home and $450 for a suite or ADU. The city requires a business licence. Show this as a summary, not legal advice.

## Placeholders still open (leave them visible as [BRACKETS])
- Partner name and photo
- Service area
- Payout date
- Contract term and setup fees
- Repair approval limit
- Reply time and inbox
- Logo (SVG to come)
- Real portal screenshots: the portal is illustrated until the live one can be embedded from the monorepo.

## Done when
- All 12 pages match the mockup at 1440 and 390 wide.
- Lighthouse scores 95 or higher.
- No layout shift.
- The site deploys to Cloudflare Pages from `apps/site`.

## Build order: one stage per pull request
Build one stage at a time. Each stage is its own branch and pull request, refined until it's right, then merged before the next one starts. Don't build ahead of the current stage.

1. **Foundation.** Astro app in `apps/site`; the Geist font; design tokens and base CSS from `kit.py`; an empty base layout; the Cloudflare Pages config.
2. **Motion engine.** `src/lib/motion.ts` ported from `ENGINE_JS`, with a small test page proving that reveal, tilt, parallax and a sticky scene all work, and that reduced motion is respected.
3. **Nav and mega menu.** The floating bar, the Airbnb management dropdown and the mobile menu.
4. **Footer and closing call to action.** The footer, the CtaBand and the StatementCard.
5. **Home: hero.** The card wall, the pointer parallax that recentres when the mouse leaves, and the tilt-back that opens the About window.
6. **Home: services deck.** The six portal cards dealt one per scroll.
7. **Home: TruPlan and follow the money.** The calculator and the dark money track.
8. **Home: FAQ, estimate form and "That's TruHost."**
9. **Home: 3D owner portal.** The exploded portal that settles into a full view.
10. **Service page template.** Build it with Cleaning first: hero, widget, and the "How it works" activity feed.
11. **The other five service pages.**
12. **Airbnb management overview.**
13. **Pricing.**
14. **About.**
15. **Contact.**
16. **Blog.**
17. **Polish.** Mobile at 390px, Lighthouse 95+, accessibility pass, then deploy.
