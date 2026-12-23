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
| Hero | Four states change by themselves: whole picture (4.2 s), PIN, password, five words (2.6 s each). Stops at the first tap | React state, CSS clip-path for the still images |
| Hero sea | Ripples on the reflection, the water line closing over the safe (PIN, password) and opening again, light and bubbles under water, slight drift with the cursor | One Three.js shader over the three Blender renders. Pauses when off screen or when the tab is hidden. The still images stay underneath as the fallback, and nothing loads before the first picture |
| Duel | Twenty bundles fly out of the normal wallet, one out of Hesokuri | CSS transforms, starts once when the panels are 60% visible |
| Real | Bars grow from zero | CSS height transition on first view |
| 72 hours | A vault door: the wheel turns as you drag time, bolts slide back at zero, everything spins shut on cancel; the door tilts with the cursor | Three.js, metal shading with an environment map |
| Chain | The encrypted value from the demo contract | Read from BNB testnet; a scrambling placeholder until it loads |

`prefers-reduced-motion` turns off autoplay, the shaders and every transition. There is no loading screen.

## Layout rules checked

Sizes: 1920×950, 1536×730, 1440×900, 1366×650, 1280×900, 768, 390. Text always in the left column of the hero, scene whole on the right; on phones: headline, buttons, then the scene. No sideways scroll at any size (checked with Playwright, see `docs/TEST-REPORT.md`). Speech bubbles are positioned in container units of the scene, so they shrink with it.

## Final visuals

Blender 5.3 (Python `bpy` build), Cycles on CPU with OpenImageDenoise. The scene script is the reference scene with a final pass: faces (nose, ear, brow, mouth, hair), a thumb on the phone, cloth folds and knit bump maps, wood grain, a rope coil and cleat on the pier, rivets and hinges on the safe, rocks, sand ripples and bubbles on the sea floor. Masters are 3840×2400; the site uses 2000-pixel WebP copies (hero under 3 MB). Stage images for the owner (plain model, lighting, final) are kept privately.
