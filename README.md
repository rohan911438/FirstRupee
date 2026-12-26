<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.png">
    <img src="docs/images/logo-light.png" alt="FirstRupee" width="340">
  </picture>
</p>

<p align="center">
  <strong>Know who is paying. ₹1 first.</strong><br>
  A confidential P2P escrow that locks tokens only if the payer is the person the buyer declared, and is not on an encrypted warning list.
</p>

<p align="center">
  <a href="https://firstrupee-five.vercel.app">Live app</a> ·
  <a href="#problem">Problem</a> ·
  <a href="#solution">Solution</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#benchmarks">Benchmarks</a> ·
  <a href="#security-and-limits">Security</a> ·
  <a href="#run-it">Run it</a>
</p>

<p align="center">
  <a href="https://firstrupee-five.vercel.app"><img src="docs/images/home.jpg" alt="FirstRupee home page" width="820"></a>
</p>

## Hackathon submission

| Item | Detail |
| --- | --- |
| Event | [BNB Privacy Hackathon](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) |
| Track | **Zama: Confidential Onchain Finance** |
| Team | BROTHERHOOD |
| Network | BNB Smart Chain testnet (chain 97), Zama Protocol (FHEVM) |
| Codebase | [github.com/rohan911438/FirstRupee](https://github.com/rohan911438/FirstRupee) |
| App website | [firstrupee-five.vercel.app](https://firstrupee-five.vercel.app) |
| Video pitch | [Watch on YouTube (2 minutes)](https://youtu.be/JzObKezkLro) |
| Demo video | [Watch the walkthrough on YouTube (3 minutes)](https://youtu.be/NFytQfmGfNY) |
| Blog | [FirstRupee: check who is paying with ₹1, before the real money moves](https://dev.to/roan911/firstrupee-check-who-is-paying-with-1-before-the-real-money-moves-1jpj) |
| X thread | [1. The hook and the video](https://x.com/Roan0i/status/2136505983031738484)<br>[2. The problem](https://x.com/Roan0i/status/2136505985367937507)<br>[3. How it works](https://x.com/Roan0i/status/2136505987586781649)<br>[4. Private warnings](https://x.com/Roan0i/status/2136505989927206992)<br>[5. Testnet results](https://x.com/Roan0i/status/2136505992364068884)<br>[6. Links](https://x.com/Roan0i/status/2136505994398384204) |

## Problem

**On Binance P2P in India, an honest seller can have money frozen because of where the buyer's money came from, and learns who paid only after it has arrived.**

### How Binance P2P works

Many people in India buy and sell USDT for rupees on Binance P2P. Binance holds the seller's USDT while the buyer pays the seller directly, by UPI or bank transfer. The seller sees the money in their bank account and releases the USDT. **The rupees never pass through Binance, so the seller's own bank account is exposed to whoever sends them.**

### What goes wrong

1. A fraudster cheats a victim, for example with a fake job or investment offer.
2. The fraudster opens a P2P order, and the victim's money, or money from a rented "mule" account, is paid to an honest seller.
3. The seller sees the rupees and releases the USDT. The fraudster leaves with it.
4. The victim files a cyber-crime complaint. Police follow the money to the seller's account.
5. **The seller's bank puts a hold on the money.** The seller has lost the USDT, cannot use the rupees, and may be sent a police notice and questioned.

### Why it matters in India

- The Home Ministry's January 2026 cyber-fraud procedure covers P2P directly: the exchange holds the buyer's USDT and asks the seller's bank to hold the matching rupees ([SOP, para 9.4(v)](https://jajharkhand.in/wp-content/uploads/2026/09/SOP-for-NCRPCFCFRMS.pdf)). The seller's innocence does not prevent the hold.
- The dispute can reach court. In a Binance P2P case, the Telangana High Court ruled that a document summons could not freeze a seller's account ([K. Sathvik Reddy](https://csis.tshc.gov.in/hcorders/2023/wp/wp_26276_2023.pdf)).
- A second-hand report describes a seller with ₹4.5 lakh frozen after one 1,000 USDT sale ([report](https://www.cryptotimes.io/2026/10/02/binance-p2p-seller-says-sbi-froze-inr-4-5-lakh-after-a-single-1000-usdt-sale/)).

### Why today's checks are not enough

- Binance tells merchants not to release when the payer's name does not match ([merchant guidelines](https://www.binance.com/en-IN/support/faq/360043895111)), but by then **the full amount is already in the seller's account**.
- A bank account cannot simply refuse an incoming transfer.
- Sellers cannot warn each other safely. A readable list of accused payers would name people on unproven reports, tip off fraudsters and leak personal data.

FirstRupee moves the check to the start of the trade, when only ₹1 is at risk. More in [Problem](docs/PROBLEM.md).

## Solution

The buyer sends **₹1 before the real money**, so the seller sees who is paying while nothing large is at risk.

1. **The buyer declares who will pay.** The name and last four digits are hashed to a fingerprint and encrypted in the browser.
2. **The buyer sends ₹1.** The seller enters who their bank shows, also encrypted.
3. **The contract compares without reading.** Is it the same payer, and have fewer than two other sellers warned about them?
4. **The result is an amount, not a flag.** Pass locks the full order. Fail locks 0.00. The buyer decrypts this before sending the rest.
5. **The seller checks again at release.** A full payment from a different person leaves the tokens held.

| Order outcome | Tokens locked |
| --- | --- |
| Payer matches and is not warned | Full amount |
| Payer differs from the one declared | 0.00 |
| Two other sellers have warned about the payer | 0.00 |

## Why it needs FHE

The warning list and the comparison must be shared between competing sellers, yet readable by none of them.

| Option | Why it falls short |
| --- | --- |
| Public or hashed list | A name plus four digits is guessable, so hashes can be brute-forced |
| Trusted server | One party reads every accusation and can change it |
| Zero-knowledge proofs | Prove facts about data someone holds, not computation on a shared hidden list |
| Trusted hardware | Trust moves to the chip vendor and operator |
| **FHE on Zama** | The list and the comparison stay encrypted on chain, under contract-set access rules |

Contract operations used: `FHE.eq`, `FHE.isIn`, `FHE.add`, `FHE.ge`, `FHE.select`, `FHE.sub`, with Zama's ERC-7984 confidential test USDC. More in [Why](docs/WHY.md).

## Who can decrypt what

| Data | Who can read it |
| --- | --- |
| Payer fingerprints and warning entries | **No wallet.** Only the contracts compute on them |
| Order amount, locked amount, held amount | That order's buyer and seller |
| The verdict | Never published. The two parties infer it from the locked amount |
| Wallets, who trades with whom, timing, order state, who reported when | **Public** |

## Architecture

### System

```mermaid
flowchart TB
    subgraph Browsers
        B["Buyer: wallet and Zama SDK"]
        S["Seller: wallet and Zama SDK"]
    end
    subgraph BSC["BNB Smart Chain testnet"]
        E["FirstRupeeEscrow"]
        G["WarningGuard"]
        T["Confidential USDC, ERC-7984"]
    end
    Z["Zama Protocol: coprocessor, KMS and relayer"]
    BOT["Demo server: test funds and bot wallet"]

    B -->|encrypted inputs and transactions| E
    S -->|encrypted inputs and transactions| E
    E -->|screen and record| G
    E -->|confidential transfers| T
    E -.->|FHE operations| Z
    G -.->|FHE operations| Z
    B <-.->|encrypt and user decrypt| Z
    S <-.->|encrypt and user decrypt| Z
    B -->|solo demo requests| BOT
    BOT -->|bot transactions| E
```

The server never receives a payer name or an unencrypted amount. For the solo demo, the visitor's browser creates even the bot's encrypted inputs.

### One order, end to end

```mermaid
sequenceDiagram
    autonumber
    participant B as Buyer
    participant S as Seller
    participant E as Escrow
    participant G as WarningGuard
    participant T as Token
    S->>E: openOrder(buyer, encrypted amount)
    B->>E: accept(encrypted payer fingerprint)
    B-->>S: Sends ₹1 by bank or UPI
    S->>E: fund(encrypted fingerprint the bank shows)
    E->>E: Compare both fingerprints
    E->>G: screen(seller, fingerprint, gated amount)
    G-->>E: Amount, or encrypted zero
    E->>T: Pull that amount from the seller
    B->>E: Read and decrypt the locked amount
    B-->>S: Sends the rest only if the amount is right
    B->>E: markPaid()
    S->>E: release(encrypted payer of the full sum)
    E->>T: Pay the buyer if it is the same payer, else hold
```

### How the contract decides

```mermaid
flowchart TD
    A["Buyer's encrypted fingerprint"] --> M{"Equal to the one the seller entered?"}
    C["Seller's encrypted fingerprint"] --> M
    M -->|no| Z["Lock 0.00"]
    M -->|yes| W{"Warned by two or more other sellers?"}
    W -->|yes| Z
    W -->|no| F["Lock the full amount"]
```

Both decisions run as `FHE.select` on encrypted values. No branch or revert depends on a secret, so blocked and clean orders execute the same code.

### Order states

```mermaid
stateDiagram-v2
    [*] --> Opened: openOrder
    Opened --> Accepted: accept
    Opened --> Cancelled: cancel
    Accepted --> Cancelled: cancel
    Accepted --> Funded: fund
    Funded --> Paid: markPaid
    Funded --> Refunded: expire or concede
    Funded --> Checked: release
    Paid --> Checked: release
    Paid --> Disputed: dispute
    Paid --> Refunded: concede
    Checked --> Released: releaseAnyway
    Checked --> Refunded: concede
    Checked --> Disputed: dispute
    Disputed --> Released: resolve or releaseAnyway
    Disputed --> Refunded: resolve or concede
```

`Checked` is the state after a seller's release check, whatever the result. If the payer matched, the tokens have moved to the buyer. If not, they stay held, and only the two parties can decrypt which happened.

### Life of a warning

```mermaid
flowchart LR
    R["Seller reports a paid order"] --> P["Stored encrypted, not yet counted"]
    P -->|admin reviews the evidence| C["Confirmed, counts for 90 days"]
    P -->|not reviewed in 14 days| L["Lapses"]
    C -->|revoked or expired| X["No longer counts"]
```

A report is accepted only from an order with at least 10 tokens locked and a matched payer. A seller's own warnings are ignored, each other seller counts once, and two are needed to block.

Full design in [Architecture](docs/ARCHITECTURE.md).

## Deployed contracts

| Contract | Address on BSC testnet | Verified source |
| --- | --- | --- |
| `FirstRupeeEscrow` | [`0x761905d41f63c1c98fa53be5d65fd40b9370a2d6`](https://testnet.bscscan.com/address/0x761905d41f63c1c98fa53be5d65fd40b9370a2d6) | [Sourcify, exact match](https://sourcify.dev/server/repo-ui/97/0x761905d41f63c1c98fa53be5d65fd40b9370a2d6) |
| `WarningGuard` | [`0x08134c9aa938134fffa18c25cc3d343500582d76`](https://testnet.bscscan.com/address/0x08134c9aa938134fffa18c25cc3d343500582d76) | [Sourcify, exact match](https://sourcify.dev/server/repo-ui/97/0x08134c9aa938134fffa18c25cc3d343500582d76) |
| Confidential USDC (Zama cUSDCMock) | [`0xbD875FBC6048461f703691793049Da082CeF9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) | Provided by Zama |

## Benchmarks

### Outcomes on testnet

Run on 25 December 2026 by the project's own scripts with its own test wallets.

| Scenario | Buyer decrypted | Funding transaction | Gas | Logs |
| --- | --- | --- | --- | --- |
| Clean payer | 500.00 | [0x685ccc00](https://testnet.bscscan.com/tx/0x685ccc00347f1b8c9759d0f1238ce88fd37b6279b7ba86685a6cfd5fbb45f5cd) | 1,068,593 | 37 |
| Payer warned by two other sellers | 0.00 | [0x3ef548d1](https://testnet.bscscan.com/tx/0x3ef548d13c7ff41b501c61e9b3734d52235f2dc1beceb706d6c256861dde16b0) | 1,068,581 | 37 |
| Payer different from the one declared | 0.00 | [0x86638cad](https://testnet.bscscan.com/tx/0x86638cad876fa5760905b29174c31eae851b5f321cd7dd8730929b0c2370a534) | 1,068,605 | 37 |

**An observer cannot tell these apart by gas or log count at funding:** they differ by at most 24 gas, in either direction, over repeat runs. A wallet pair's first order cost about 17,000 gas more, once. This is a handful of measurements, not a proof against every analysis, and later steps are public and differ.

### Gas per step

From clean orders on testnet: `fund` from a repeat order, the other steps from the demo bot's first order.

| Step | Sent by | Gas |
| --- | --- | --- |
| `openOrder` | Seller | 390,797 |
| `accept` | Buyer | 284,615 |
| `fund` | Seller | 1,068,593 |
| `markPaid` | Buyer | 28,662 |
| `release` | Seller | 762,482 |
| **Total** | | **2,535,149** (about 0.00025 tBNB at 0.1 gwei) |

### FHE compute, worst case

`fund` with a full warning list, measured on Zama's local mock with a mock token.

| Measure | Used | Limit per transaction | Share of limit |
| --- | --- | --- | --- |
| Total FHE compute (HCU) | 2,386,288 | 20,000,000 | 12% |
| Sequential depth (HCU) | 1,117,032 | 5,000,000 | 22% |
| Gas | 2,846,213 | | |

### Time

| Operation | Measured |
| --- | --- |
| First encryption proof in the browser | 29 to 50 s |
| Later proofs | 15 to 17 s |
| User decryption in the browser | 4 to 8 s |
| Scripted order, open to result | 61 to 90 s |

Browser timings come from one laptop on 24 December 2026. Order times are from the 25 December scripted runs, with transactions sent one after another.

All transaction links are in [Testnet evidence](docs/TESTNET.md).

## Judging criteria

| Criterion | What to look at |
| --- | --- |
| Use case | [Problem](#problem) and [why FHE](#why-it-needs-fhe) |
| Confidentiality design | [Who can decrypt what](#who-can-decrypt-what), [how the contract decides](#how-the-contract-decides) |
| Functionality | Clean, warned and mismatched orders on testnet, 42 contract tests, 10 service tests, CI |
| User experience | Own wallet, one action per step, a view of what you see beside what the chain sees |
| Mainnet readiness | [Verified source](#deployed-contracts), [threat table and limits](#security-and-limits), internal review |

## Try the demo

Use desktop Chrome or Edge with a wallet such as MetaMask.

1. Open the [app](https://firstrupee-five.vercel.app) and connect. It adds BSC testnet and can send you test gas.
2. Trade against the demo bot, or send a friend an invite link.
3. Pick who pays and see whether 500.00 or 0.00 locks.

The bot's free server can take a minute to wake. Trading with a friend does not need it. The warnings on the demo payer come from two seller wallets run by this project. On this testnet deployment any wallet may join and sell, but only admitted sellers' reviewed warnings count.

## Security and limits

| Attack | Defence | What remains |
| --- | --- | --- |
| Guessing identities through the list | Only the escrow can query it, and each seller has a daily check limit | A seller with a second wallet can still probe slowly |
| False or colluding reports | Real order with tokens locked, two distinct sellers, admin review, 90-day expiry, revocation | Relies on the admin reviewing honestly |
| Seller types a different identity | A mismatch locks zero of the seller's own tokens | A seller can misreport what the bank showed |
| Full payment from a different account | The release check holds the tokens | Depends on the seller entering it truthfully |
| Removed seller keeps querying | `fund` requires current seller status, and removal bans the wallet | Results already seen |
| Stuck funds | Expiry, concede, release, arbiter | The arbiter is trusted |

What FirstRupee does **not** do:

- It does not prove money is clean, stop a freeze or stop an investigation.
- A mule on an unreported account passes.
- No bank is connected. The seller types what the bank shows.
- It has had an internal review only, not an independent audit.
- A real launch needs legal advice on India's DPDP Act and virtual digital asset rules.

## Tech stack

| Layer | Used |
| --- | --- |
| Contracts | Solidity 0.8.27, `@fhevm/solidity` 0.14.9, Hardhat 3 |
| Web | React, TypeScript, Vite, viem, `@zama-fhe/sdk` 3.10.0, hosted on Vercel |
| Server | Node.js, hosted on Render |
| Chain | BNB Smart Chain testnet with Zama Protocol |

## Repository

| Folder | Contents |
| --- | --- |
| `contracts/` | `FirstRupeeEscrow`, `WarningGuard`, tests and testnet scripts |
| `server/` | Test funds and the counterparty bot ([notes](server/README.md)) |
| `web/` | Wallet connection, in-browser encryption and decryption, order room ([notes](web/README.md)) |
| `docs/` | [Documentation index](docs/README.md): [problem](docs/PROBLEM.md), [design](docs/ARCHITECTURE.md), [contracts](docs/CONTRACTS.md), [security](docs/SECURITY.md), [testnet evidence](docs/TESTNET.md) |

## Run it

Needs Node 22 or later.

```bash
cd server && npm ci && npm test                        # service tests, no chain needed
cd ../contracts && npm ci && npm test                  # contract tests on Zama's local mock
cd ../web && npm ci && npm run build && npm run preview  # web app against the testnet contracts
```

The contract tests also run the server's order flow, so install `server/` first.

### Deploy your own

1. `cd contracts && node scripts/make-wallets.mjs` creates test wallets in `contracts/.env`. Never commit it. Add a `FAUCET_KEY` for the server.
2. Send test BNB to the deployer, then run `node scripts/deploy.mjs`.
3. `cd ../server && node --env-file=../contracts/.env src/seed.mjs` records the two demo warnings, once.
4. `cd ../contracts && node scripts/confirm-warnings.mjs` approves them so they count.
5. Put the new addresses in `web/src/chain/contracts.ts`.
6. `cd ../server && node --env-file=../contracts/.env src/service.mjs`, and build the web app with `VITE_API_URL=http://localhost:8787`.

Hosting: `web/` on Vercel, `server/` on Render from `render.yaml`, with `FAUCET_KEY`, `BOT_SELLER_KEY`, `BUYER_KEY` and `WEB_ORIGIN` set in its dashboard.

## Roadmap

- Check how different Indian banks display one payer's name.
- Talk to sellers who have had accounts frozen, then a bank officer and legal counsel.
- Independent audit before any use with real money.

## License

[MIT](LICENSE), by Team BROTHERHOOD.
