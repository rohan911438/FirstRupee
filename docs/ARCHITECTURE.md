# Architecture

Deployed on BNB Smart Chain testnet. Addresses are in [Contracts](CONTRACTS.md), measurements in [Testnet](TESTNET.md).

## Components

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

| Component | Responsibility | Holds secrets |
| --- | --- | --- |
| `FirstRupeeEscrow` | Orders, encrypted match, holding and releasing tokens | Encrypted handles only |
| `WarningGuard` | Encrypted warnings. Returns the amount or encrypted zero | Encrypted handles only |
| Web app | Wallet connection, encryption and decryption in the browser, order room | The user's own session |
| Demo server | Sends test gas and tokens, runs the bot counterparty | Three testnet keys |
| Zama Protocol | Executes FHE operations and controls decryption | Network key, split across the KMS |

Two people can trade without the demo server.

## Data flow of one secret

```mermaid
flowchart LR
    N["Name and digits typed"] --> F["Fingerprint hashed in the browser"]
    F --> C["Encrypted with a proof bound to the contract and sender"]
    C --> H["Contract receives a handle"]
    H --> O["FHE.eq and FHE.isIn"]
    O --> R["Encrypted amount or zero"]
    R --> D["Buyer and seller decrypt the amount"]
```

The plaintext name never leaves the browser. An input proof is bound to one contract and one sender, so it cannot be replayed by another wallet. In the solo demo the visitor's browser creates the bot's inputs for the bot's address, so the server never sees a value.

## Matching and screening

```mermaid
sequenceDiagram
    participant S as Seller
    participant E as Escrow
    participant G as WarningGuard
    participant T as Token
    S->>E: fund(encrypted payer seen)
    E->>E: matched = eq(committed, seen)
    E->>E: gated = select(matched, amount, 0)
    E->>G: screen(seller, seen, gated)
    G->>G: count other sellers whose list contains seen
    G-->>E: select(count >= 2, 0, gated)
    E->>T: confidentialTransferFrom(seller, escrow, allowed)
    T-->>E: amount actually moved
    E->>E: keep the fingerprint for reporting only if matched and locked >= 10
```

At release, the seller's second entry is compared with the buyer's commitment: `payout = select(same, held, 0)`.

## Access control on encrypted values

| Value | May decrypt | May compute |
| --- | --- | --- |
| Order amount | Seller, buyer | Escrow |
| Locked and held amounts | Seller, buyer | Escrow, token |
| Buyer's committed fingerprint | No wallet | Escrow |
| Reportable fingerprint | No wallet | Escrow, guard at report time |
| Warning entries | No wallet | Guard |

Public: wallet addresses, who trades with whom, timing, order state, and who reported when.

## Design rules

1. No `require` or branch depends on a secret, and nothing is publicly decrypted. There is no "blocked" event.
2. The result of a check is an amount, never a yes or no.
3. Only one contract can query the warning list, and that address is set once.
4. Order state changes before external calls.
5. A check is possible only inside a real order, and each seller has a daily limit.

## Compute budget

`fund` is the heaviest call. Worst case, four other sellers with ten live warnings each, on Zama's local mock:

| Measure | Used | Limit per transaction |
| --- | --- | --- |
| Total HCU | 2,386,288 | 20,000,000 |
| Sequential HCU depth | 1,117,032 | 5,000,000 |
| Gas | 2,846,213 | |

The guard limits reporters to 5 and entries to 10 each, which bounds this cost. A larger network would need a different lookup structure.
