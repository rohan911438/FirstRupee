# Status against each prompt

**24 December update:** the server-run demo described below was replaced by a wallet-connected app (browser encryption and decryption), a test-funds and bot service, and open-selling contracts. See `docs/TESTNET.md` for current evidence.

Checked against the code on 24 December 2026. **Done** means it was run; **Written** means the code exists but was never run where the prompt asks.

## 01 Contracts: done

| Item | State | Evidence |
| --- | --- | --- |
| Order flow and guard access | Done | `contracts/test/FirstRupee.test.ts` |
| Handle access review | Done | Internal audit; table in `docs/ARCHITECTURE.md` |
| Worst-case `fund` under 20M HCU, 5M depth | Done on the mock | Test "stays within compute limits" |

## 02 Testnet round trip: done except source verification

| Item | State |
| --- | --- |
| Deploy both contracts, set the escrow, add three sellers | Done |
| Mint, wrap, set operator | Done for all three sellers |
| One clean order, decrypted | Done: 500.00, see `docs/TESTNET.md` |
| One warned order, decrypted to zero | Done |
| Compare clean and warned `fund` | Done: same 37 logs, gas within 24 |
| Verify on BscScan | Waiting: publishes the source, needs a yes |
| Record transaction links and latency | Done: 65 to 81s per scenario |

## 03 Web app: done locally, not hosted

| Item | State |
| --- | --- |
| Seller actions: open, type the alert, release, report | Done on testnet |
| Buyer actions: commit account, confirm lock before payment details | Done on testnet |
| Observer view | Written |
| Three one-click scenarios | Done on testnet |
| Banner, errors read "not checked", keyboard, contrast | Checked in headless Edge |
| Each scenario in a browser against testnet | Done, from a laptop |

## 04 Hardening: partly done

| Item | State |
| --- | --- |
| Probe, frame, strand: test or written limit per threat | Done |
| Tell blocked from clean on chain | Same logs and gas within 24 at funding on testnet |
| Gas, HCU and latency in the README | Mock worst case, testnet gas and latency added |
| CI green | Written, never run (needs a push) |
| Contracts frozen and verified | Not done |

## 05 Demo and submission: drafts only

| Item | State |
| --- | --- |
| Video script and X thread | Drafted in `docs/SUBMISSION.md` |
| Criteria and evidence table in the README | Added, with what is still missing |
| Backup video, live website | Video needs recording; website needs hosting |

## Needs the owner

- A decision on pushing (hosting and CI need it) and on publishing contract source
- The Rs 1 bank test and the eligibility email
