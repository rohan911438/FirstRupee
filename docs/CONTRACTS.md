# Contract reference

Solidity 0.8.27 with `@fhevm/solidity` 0.14.9. Neither contract is upgradeable.

## Deployments (BSC testnet, chain 97)

| Contract | Address | Source |
| --- | --- | --- |
| `FirstRupeeEscrow` | `0x761905d41f63c1c98fa53be5d65fd40b9370a2d6` | [Verified](https://sourcify.dev/server/repo-ui/97/0x761905d41f63c1c98fa53be5d65fd40b9370a2d6) |
| `WarningGuard` | `0x08134c9aa938134fffa18c25cc3d343500582d76` | [Verified](https://sourcify.dev/server/repo-ui/97/0x08134c9aa938134fffa18c25cc3d343500582d76) |
| Zama cUSDCMock | `0xbD875FBC6048461f703691793049Da082CeF9e78` | Provided by Zama |

## Order states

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

`Checked` means the seller ran the release check. Whether the tokens moved is visible only to the two parties, through the encrypted `held` amount.

## FirstRupeeEscrow

| Function | Caller | Allowed from | Effect |
| --- | --- | --- | --- |
| `openOrder(buyer, encAmount, proof)` | Admitted seller | New | Creates the order |
| `accept(id, encKey, proof)` | Buyer | Opened | Stores the committed fingerprint |
| `fund(id, encSeen, proof)` | Seller, still admitted | Accepted | Locks the amount or zero, starts the pay window |
| `markPaid(id)` | Buyer | Funded, within the window | Stops expiry |
| `release(id, encPayer, proof)` | Seller | Funded, Paid, Checked | Pays if same payer, otherwise holds. Two attempts |
| `releaseAnyway(id)` | Seller | Checked, Disputed | Pays the buyer |
| `concede(id)` | Buyer | Funded, Paid, Checked, Disputed | Returns tokens to the seller |
| `cancel(id)` | Seller or buyer | Opened, Accepted | Ends an unfunded order |
| `expire(id)` | Anyone | Funded, after the window | Returns tokens to the seller |
| `dispute(id)` | Seller or buyer | Paid, Checked | Hands the decision to the arbiter |
| `resolve(id, toBuyer)` | Arbiter | Disputed | Settles |
| `report(id)` | Seller | Paid orders, once | Writes a warning |

Events: `StateChanged(id, state)` and `Reported(id, seller)`. Neither carries a secret.

The seller must first call `setOperator` on the token so the escrow can pull the amount.

## WarningGuard

| Function | Caller | Effect |
| --- | --- | --- |
| `screen(beneficiary, subject, amount)` | Escrow only | Returns the amount or encrypted zero |
| `record(reporter, subject)` | Escrow only | Stores an unconfirmed warning |
| `confirm(reporter, id)` | Admin | Makes a warning count for 90 days |
| `revoke(reporter, id)` | Admin or that reporter | Ends a warning |
| `addReporter`, `removeReporter` | Admin | Admits a seller whose warnings count, or removes and bans them |
| `join()` | Any wallet, only if `openSelling` | Allows selling. Warnings from a joined seller never count |
| `setCheckLimit(seller, limit)` | Admin | Overrides the daily check limit |
| `setEscrow(escrow)` | Admin, once | Fixes the only contract allowed to query |

## Constants

| Name | Value | Purpose |
| --- | --- | --- |
| `PAY_WINDOW` | 1 hour | Time to mark paid |
| `MIN_REPORTABLE` | 10 tokens | A warning needs money at stake |
| `MAX_CHECKS` | 2 | Release attempts |
| `THRESHOLD` | 2 | Distinct sellers needed to block |
| `MAX_REPORTERS` | 5 | Bounds compute |
| `MAX_ENTRIES` | 10 per reporter | Bounds compute |
| `REVIEW_WINDOW` | 14 days | An unreviewed warning lapses |
| `LIFETIME` | 90 days | A confirmed warning expires |
| `DAILY_CHECKS` | 10 per seller | Slows probing. The demo bot seller is set to 1,000 |

## Build and test

```bash
cd server && npm ci
cd ../contracts && npm ci && npm test
```

42 tests run on Zama's local mock, including compute limits and token conservation. The mock stores plaintext, so privacy of gas and logs is checked on testnet instead.
