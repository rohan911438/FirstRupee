# FirstRupee app: design brief

One order per screen, two views of it: what this wallet can read (light working surface) and what the chain sees (dark ledger panel).

## Inspiration (principles only, nothing copied)

| Source | Principle taken |
| --- | --- |
| 60fps.design | Every state (loading, success, error, empty) gets its own designed form |
| motionin.design | The sealed element itself turns into the result; reduced motion shows the final still |
| recent.design | Tactile buttons; irreversible actions take a deliberate second step |
| footer.design | A small-type footer instead of a long limits section |

## Rules

- One primary button per screen. Only the current timeline step is open.
- Tokens live in `src/tokens.css`. IBM Plex Sans for text, IBM Plex Mono for amounts and handles.
- One animation: the reveal (`transform` and `opacity`). `prefers-reduced-motion` removes it.
- Waiting is shown as a named stage with elapsed seconds, never a percentage.
- Outcomes use words and an icon, never colour alone.
- "BSC testnet" once in the header; "Test tokens, made-up names, not affiliated with Binance" once in the footer.
