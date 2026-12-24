# FirstRupee demo: design brief

## Goal, audience, tone
- **Goal:** in 3 minutes a judge sees that the seller learns who paid before locking tokens, and that the chain does not learn the result.
- **Audience:** hackathon judges. Desktop first (1280-1440), fully usable at 360 wide.
- **Tone (assumed):** calm, exact, evidence-like. A bank statement, not a crypto casino. No "fraudster", no fear imagery.

## Sources and the one principle taken from each
| Source | Principle | Why it fits |
|---|---|---|
| modulify.ai | Every section: bold claim, one supporting line, then a visual block | Judges skim |
| wonderlist.design | Stacked sections with clear breaks; a primary action paired with a quieter secondary one | "Run the demo" + "Read the limits" |
| 60fps.design | Shared-element morph and distinct success/error states; feedback follows the user's gesture | The decrypt moment |
| motionin.design | A sequence that reverses cleanly, honours reduced motion, becomes one column on phones | Step timeline replay |
| recent.design | Tactile, physical controls (swipe and press buttons) | Decrypt as breaking a seal |
| footer.design | Large type footer as a closing statement | End on the limits, not on links |

Checked, not used: landdding.com (card gallery), on.design (titles only), backgrounds.supply (CSS textures chosen instead), iconly.design (no clear license), fontinlogo.com (no pairings shown). godly.website redirected to recent.design, so it was not seen.
Motion timings, colours and type below are our own choices; the sources gave no values.

## Combinations
- **A. Two Slips (recommended).** Paper bank slips on a light desk; the chain is a dark ledger strip where the same slips are sealed. Uses modulify, 60fps, motionin, footer.design.
- **B. One Window, Three Seats.** A single stage with a seller / buyer / chain switch that morphs in place. Uses 60fps, motionin, recent.design. Elegant, but hides the side-by-side proof.
- **C. The Exhibit File.** A long scrolling case file with numbered exhibits. Uses wonderlist, modulify, footer.design. Easy to build, weak signature.

Build A. It makes "same outside, different inside" visible in one glance.

## A: type
- Display: **Instrument Serif** 400. Body and UI: **IBM Plex Sans** 400/600. Data, hashes, amounts: **IBM Plex Mono** 500 with `tabular-nums`.
- Scale (px): 13, 15, 17 (body), 22, 32, hero `clamp(40px, 6vw, 80px)`, decrypted amount `clamp(48px, 7vw, 96px)` mono.
- Line height 1.55 body, 1.05 display. Measure max 62ch. Nothing below 13.
- Self-host (next/font or fontsource). Confirm the rupee sign renders in the chosen subsets.

## A: colour tokens
| Token | Hex | Use | Approx. contrast |
|---|---|---|---|
| paper | #F6F3EC | page | |
| card | #FFFDF8 | slips | |
| ink | #16150F | text | 16:1 on paper |
| muted | #55524A | secondary text | 7:1 on paper |
| edge | #8A8578 | control borders | 3.3:1 on paper |
| action | #2B3A8F | buttons (white text), links, focus | 9:1 on paper |
| ok | #17603A | funded | 6.8:1 on paper |
| stop | #8A4B00 | 0.00, "do not proceed" | 6:1 on paper |
| vault | #12130F | chain strip background | |
| vault-text | #EDEAE0 | text on vault | 15:1 |
| vault-muted | #A7A498 | labels on vault | 7:1 |
| seal | #F2C94C | ciphertext marks on vault only | 11:1 on vault |

- Never rely on colour: each outcome has a word and an icon ("Locked in full", "Locked nothing").
- No Binance or Zama logos or brand lookalikes. No red. Recheck ratios in the browser.

## A: layout
- 12 columns, max 1200, gutters 24 (16 on phone). Spacing steps 4, 8, 12, 16, 24, 40, 64, 96.
- Slips: 4px radius, 1px edge, dashed tear line, no drop-shadow stacks. Controls 8px radius, 44px minimum target.
- Background: faint CSS dot grid on paper; faint CSS ruled lines on vault. No images.

### 1. Landing (under one screen)
- Headline idea: the seller finds out who paid only after the money arrives. One supporting line.
- Right side (below on phone): a masked bank alert slip stamped **SIMULATED**.
- Primary "Run the demo", secondary "Honest limits". The first scenario control peeks above the fold.

### 2. Demo stage
- Scenario picker: three radio cards (Clean payer / Warned payer / Mismatched payer) and one "Run" button.
- Horizontal 5-step rail: Open, Accept, Fund, Confirm, Release. Vertical on phone.
- Failed scenarios stop at Confirm: "Do not proceed. Nothing was locked." Release is shown as not reached, then the expiry path.
- Below the rail: Seller slip | Buyer slip on paper, and a full-width vault strip "What the chain saw".
- Phone: Seller / Buyer as tabs, vault strip always visible underneath.
- Vault rows: function name, order id, wallets, state event, tx link, truncated ciphertext handle. Show only real public data, including the public `Reported` event.
- Each step shows idle, signing, confirming, done, failed (with retry). Show real elapsed time; never fake progress.

### 3. Signature: the twins
- Two vault cards side by side (stacked on phone, both fitting one 360x740 screen): Clean order and Warned order. Same structure, same labels, amount shown as a sealed strip.
- One "Open both seals" button. Press gives a 400ms fill; click, Enter and Space fire it too, no holding required.
- On real decryption result: seal splits (240ms), card turns paper (300ms), digits resolve to **500.00** and **0.00** (500ms), labels appear. Ease `cubic-bezier(.2,.8,.2,1)`.
- "Seal again" reverses it. The observer column beside them stays unchanged: that is the point.
- Caption only after comparing real testnet transactions: "Look the same from outside". Until then, no claim.
- Different wallets, ids and handles will be visible. Say "same calls, same events", never "identical bytes".

### 4. Who can decrypt what (matches current contracts; recheck after edits)
| Value | Seller | Buyer | Arbiter | Public |
|---|---|---|---|---|
| Order amount | yes | yes | no | no |
| Locked amount | yes | yes | no | no |
| Payer fingerprint | no | no | no | no |
| Warning list | no | no | no | no |

- Note under it: wallets, order state, timing and reports are public. Decryption relies on Zama's key network.
- Phone: one card per value, not a scrolling table.

### 5. Closing footer: honest limits
- Large serif line "What this does not prove", then the limits from docs/SOLUTION.md in plain numbered rows, not collapsed. Then repo, contract addresses, tests.

## Motion rules
- Step advance 240ms fade plus 8px rise; vault rows stagger 60ms. Only transform and opacity. No parallax, scroll-jacking or confetti.
- `prefers-reduced-motion`: no movement or digit roll; values swap instantly; rail still updates.

## Accessibility
- Native radios, buttons, tabs with arrow keys, real `<table>` with headers. 3px action-colour focus ring (seal colour on vault).
- `aria-live="polite"` announces step results and both decrypted amounts as whole sentences; sealed strips read "encrypted value".
- Skip link to the demo. Zoom to 200% without loss. No hover-only information.

## Demo safety
- Badges always visible: "BSC testnet", "test token", "simulated bank alert".
- Keep a "Replay recorded run" fallback, clearly labelled, with real tx links, for a slow relayer or faucet.
- Never render private keys; no real names or UPI IDs in sample data.

## Free assets
- Fonts: Instrument Serif, IBM Plex Sans, IBM Plex Mono (SIL OFL 1.1, Google Fonts).
- Icons: Lucide (ISC), 1.5px stroke, 20px. Not from the source list; chosen for its clear license.
- Backgrounds: our own CSS, nothing to license.

## Motion spec as built
Ease-out `cubic-bezier(.2,.8,.2,1)`. Only `transform` and `opacity` move. All of it is off under `prefers-reduced-motion`.

| What | When | Time |
|---|---|---|
| Alert slip rises, stamp presses, three-part mechanism follows (60 ms apart) | page load | 240-320 ms, done by 820 ms |
| Status ring breathes outward; no bar or percentage | while a request runs | 2.4 s loop |
| Two shutters close over a value, lock lands | its step is reported done | 300 ms + 60 ms stagger |
| Locked amount shutters open, figure rises | a real (or labelled simulated) result arrives | 300 + 420 ms |
| Active rail step breathes; ledger handles stamp in | step changes | 2.4 s loop; 320 ms |
| Headings and blocks rise (never hidden beforehand) | first scrolled into view | 350 ms |
| Section bar underline, hover lift, press scale | pointer or keyboard | 120-200 ms |

The wait panel shows only what the server reports: the step, what that step does, and elapsed time beside the usual duration.
