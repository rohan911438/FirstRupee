# FirstRupee app: design brief

**Home page:** scrolling sends ₹1 through the check. Four steps, one headline each, then the app.

**Colour:** two families only. Lilac to indigo carries every ground, card and control; saffron marks the ₹1 coin and what it touches. Green and red appear only on results. The ground stays calm so the product carries the colour.

**Order room:** one order per screen, two views of it: what this wallet can read (light working surface) and what the chain sees (dark ledger panel).

## Inspiration (principles only, nothing copied)

| Source | Principle taken |
| --- | --- |
| 60fps.design | Every state (loading, success, error, empty) gets its own designed form; ticker, stagger and success patterns |
| motionin.design | The sealed element itself turns into the result (aperture opening); reduced motion shows a complete still; loops stop off screen |
| landdding.com | Headline and action first, one explanatory visual |
| recent.design | Tactile buttons; irreversible actions take a deliberate second step |
| scrolltide.co and its MIT-licensed [ai-studio-skill](https://github.com/scrolltide/ai-studio-skill) | One moment the scroll performs, on a flat ground; short headlines, pill buttons, 28px cards. No build or code from its library is used |
| supply.madebyoversight.com | One accent on a calm ground; dark pill button with a coloured chip |
| mobbin.com, shots.so | Icons set inside the headline; device screens explain the product |
| getshipframe.com | Two-tone headlines; before and after side by side |
| 60fps.design (home page) | Oversized wordmark, used in the footer |
| footer.design | A small-type footer instead of a long limits section |

## Rules

- One primary button per screen. Only the current timeline step is open.
- Tokens live in `src/tokens.css`. IBM Plex Sans for text, IBM Plex Mono for amounts and handles, Figtree for headlines.
- The scroll story maps scroll position to `transform`, `opacity` and one line drawing (`src/components/Story.tsx`). Reduced motion or a short screen shows it finished and unpinned.
- Timed motion lives in `src/motion.css`, moves only `transform` and `opacity`, and `prefers-reduced-motion` removes it.
- Waiting is shown as a named stage with elapsed seconds, never a percentage.
- Outcomes use words and an icon, never colour alone.
- "BSC testnet" once in the header; "Test tokens, made-up names, not affiliated with Binance" once in the footer.

## Motion

| What | When | Duration | Easing |
| --- | --- | --- | --- |
| Two-phone demo: ₹1 flies, the bank alert lands, the verdict drops in | Loop, right and wrong payer in turn, with a Pause button | 7 s per payer | Ease-out, spring |
| Before and after cards advance in step; privacy tiles rise | Once, when first seen | 0.5 to 0.7 s | Ease-out, spring |
| ₹1 story: name, send, compare, lock | Scroll position, over a 420svh stage | None: tied to scroll | Ease-out cubic inside each beat |
| Rolling characters and stage list | While a proof is queued or encrypting (the job's real state) | 1.1 to 1.7 s loop | Steps |
| Reveal: aperture, digits, verdict; rings for a match, one shake for 0.00 | When the decrypted amount arrives | Under 1.4 s (rings repeat once) | Ease-out, spring |
| Route and step entrances, handle stagger (45 ms) | On mount | 220 to 350 ms | Ease-out |
| Hover lift, press scale | Pointer | 140 ms | Ease-out |
