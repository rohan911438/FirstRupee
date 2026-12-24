# FirstRupee app: design brief

One order per screen, two views of it: what this wallet can read (light working surface) and what the chain sees (dark ledger panel).

## Inspiration (principles only, nothing copied)

| Source | Principle taken |
| --- | --- |
| 60fps.design | Every state (loading, success, error, empty) gets its own designed form; ticker, stagger and success patterns |
| motionin.design | The sealed element itself turns into the result (aperture opening); reduced motion shows a complete still; loops stop off screen |
| backgrounds.supply | A faint dot grid behind the diagram |
| landdding.com | Headline and action beside one explanatory visual |
| recent.design | Tactile buttons; irreversible actions take a deliberate second step |
| footer.design | A small-type footer instead of a long limits section |

## Rules

- One primary button per screen. Only the current timeline step is open.
- Tokens live in `src/tokens.css`. IBM Plex Sans for text, IBM Plex Mono for amounts and handles.
- Motion lives in `src/motion.css`, moves only `transform` and `opacity`, and `prefers-reduced-motion` removes it.
- Waiting is shown as a named stage with elapsed seconds, never a percentage.
- Outcomes use words and an icon, never colour alone.
- "BSC testnet" once in the header; "Test tokens, made-up names, not affiliated with Binance" once in the footer.

## Motion

| What | When | Duration | Easing |
| --- | --- | --- | --- |
| Mechanism diagram: encrypt, travel, compare, lock | Loop, one pass per outcome; pausable, stops off screen | 8 s per pass, 16 s for both | Ease-in-out travel, ease-out results |
| Rolling characters and stage list | While a proof is queued or encrypting (the job's real state) | 1.1 to 1.7 s loop | Steps |
| Reveal: aperture, digits, verdict; rings for a match, one shake for 0.00 | When the decrypted amount arrives | Under 1.4 s (rings repeat once) | Ease-out, spring |
| Route and step entrances, handle stagger (45 ms) | On mount | 220 to 350 ms | Ease-out |
| Hover lift, press scale | Pointer | 140 ms | Ease-out |
