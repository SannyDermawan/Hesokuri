# Design

## Direction

Pictures tell the story first; text only completes it. Each section has one picture, one headline and one thing to press. The colour comes from a red sea at dusk: near-black background, a glowing horizon and thin headlines. No cards, pink, cream, pastel, yellow or blue.

The reference for layout and story is the owner's preview (`referensi/pratinjau-hesokuri.html`, kept private). The reference for mood is the public preview of the Lumen template on getlayers.ai: a calm, slow sea, ripples that spread under an object on the horizon, and restrained motion. Lumen is a paid template; we took only the feeling. No code, prompt or asset was copied, downloaded or bought.

## Tokens

| Token | Value |
|---|---|
| Background | `#080406` |
| Main red | `#FF4B1F` |
| Button gradient | `#7D1304 → #E63A12 → #FF6A3A` |
| Text | white; secondary white 62–66% |
| Lines | white 16% |
| Font | Mulish (SIL OFL). Headlines 300, big numbers 200, text 400, labels 700 |
| Hero headline | 35–74 px, letter spacing −0.028em, line height 1.06 |
| Corners | buttons fully round, code buttons 16 px, panels 26 px |
| Motion | 0.35–1.1 s, `cubic-bezier(.2,.8,.2,1)` |

## Motion

| Where | What moves | How |
|---|---|---|
| Hero | A live 3D story in four beats that plays by itself: the robber runs in (4.2 s), PIN (4.4 s), everyday password (5.8 s), 5 secret words (8.6 s). Tapping a code stops autoplay and jumps to that beat | `components/three/heroStage.ts`. People are soft tubes over two-bone IK (`people.ts`), so every joint moves. Amounts come from the testnet reading |
| Hero sea | Ripples, the sun's path and reflections of the people; at the secret words the sea opens in front of the pier and the safe under it opens | `components/three/world.ts`. Stops when off screen or when the tab is hidden |
| Duel | Two piers robbed at the same moment. Left: every bundle flies into the sack, Leo falls to his knees. Right: the robber gets $300, Leo keeps the safe. Repeats every 12 s | `components/three/duelStage.ts`: one renderer, two windows, loaded only when the section is close |
| Real | Bars grow from zero | CSS height transition on first view |
| 72 hours | A vault door: the wheel turns as you drag time, bolts slide back at zero, everything spins shut on cancel; the door tilts with the cursor | Three.js, metal shading with an environment map |
| Why not two PINs | Two locks guessed side by side for 6.2 s, sped up. The PIN runs to its code and opens; the 5 words stay locked. Hours and years are our estimate: 0.26 s a guess, 8 cores. The button plays it again | `components/Why.tsx`, with the robber from `three/chainStage.ts` |
| Chain | One story in two pages (about 9.5 s, once, when the section is on screen). The robber looks up Leo: the normal page shows $250,300 and notes rain; the Hesokuri page shows two codes, he goes over them with a magnifying glass and gives up. Then the visitor can use the glass, guess the savings (every guess gets the same "maybe") or replay | `components/Chain.tsx` for the pages and timing, `components/three/chainStage.ts` for the robber. Both codes are read live from the demo contract on BNB testnet; recorded ones show, labelled as recorded, until it answers. The $250,300 page is an illustration of a normal wallet |
| Stolen phone or paper | Left: 12 words and 5 secret words add up to new keys, at once, while he shows off the old phone, taps it, shakes it and is locked out (`PHONE`). Right: a week runs day by day. It plays once with Leo stopping it on day 3; the visitor can also pick "Nobody looks", where the robber wins, and "Words forgotten" | `components/Lost.tsx`. The days stand in `FACTS`. Side by side, both cards start and end together; stacked on a phone, each starts when it is on screen. Both cards have a replay button. The robber of `three/chainStage.ts` holds the stolen phone or paper |
| Every part has a reason | Six things that could go wrong, each with the part that answers it. The list says everything; the picture on the right moves on every 5.2 s until the visitor picks a row | `components/Reasons.tsx`, drawn in CSS |
| Navbar | Clear over the hero, a glass pill after 10 px of scroll. A white pill slides to the link of the section on screen. Demo is the two robberies, Security covers the two PINs and the 72-hour wait, Privacy is the blockchain; Limits has no link, so the pill leaves there | `components/Nav.tsx` |

`prefers-reduced-motion` turns off autoplay, the shaders and every transition. There is no loading screen.

## Layout rules checked

On screens wider than 900 px every section, the footer included, fills one screen (`100svh`). On phones each section takes the height it needs.

Four layouts, all in `components/site.css`:

- **Phone, upright** (up to 639 px): one column. The two cards of a section are stacked, and each story starts when its own card is on screen (`components/story.ts`). In "Every part has a reason" the picture stays in view while the list scrolls under it.
- **Phone on its side** (height up to 500 px) and **tablet, upright** (640 to 900 px): two cards next to each other. On its side, the hero and the vault put the text on the left.
- **Laptop, desktop, tablet on its side:** one section, one screen. A big tablet held upright takes the height it needs.
- **Large monitor** (from 1800 x 1000): the page and the cards grow.

Buttons and links are at least 40 px high on phones. The long tables of `/limits` and `/privacy` become small cards. The 3D starts with fewer pixels on phones, lowers them again when frames are slow (`pace` in `three/world.ts`), and skips a card that is off the screen.

Sizes: 1920×950, 1536×730, 1440×900, 1366×650, 1280×900, 768, 390. Text always in the left column of the hero, scene whole on the right; on phones: headline, buttons, then the scene. No sideways scroll at any size (checked with Playwright, see `docs/TEST-REPORT.md`). That Playwright check was made before the 3D hero; the 3D scenes were checked frame by frame at 1920×950, 1440×900, 1366×650, 1280×900, 1024×900, 768 and 390. Speech bubbles are part of the 3D scene, so they shrink with it.

## Final visuals

The hero, the duel, the 72-hour vault and the blockchain section are live Three.js scenes with everything built in code: no model files and no downloads apart from the library. The pictures in `public/scene` that start with `hero-`, `duel-` and `robber-` are stills of those same scenes. They show first, and stay with reduced motion or without WebGL. So is the vault door of the 72-hour section (`vault.webp` shut, `vault-open.webp` open, `components/three/vaultStage.ts`): at 0h the bolts slide back and the door swings open on the savings, and a cancel locks it until the visitor starts over. The wallet still uses the older Blender picture of a vault (`bawah.webp`).
