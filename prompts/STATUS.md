# Status against each prompt

Checked against the code on 24 December 2026. **Done** means it was run; **Written** means the code exists but was never run where the prompt asks.

## 01 Contracts: done

| Item | State | Evidence |
| --- | --- | --- |
| Order flow and guard access | Done | `contracts/test/FirstRupee.test.ts` |
| Handle access review | Done | Internal audit; table in `docs/ARCHITECTURE.md` |
| Worst-case `fund` under 20M HCU, 5M depth | Done on the mock | Test "stays within compute limits" |

## 02 Testnet round trip: clean order done

| Item | State |
| --- | --- |
| Deploy both contracts, set the escrow, add three sellers | Done |
| Mint, wrap, set operator | Done for the demo seller |
| One clean order, decrypted | Done: 500.00, see `docs/TESTNET.md` |
| One warned order, decrypted to zero | Waiting for test BNB |
| Verify on BscScan | Waiting: publishes the source, needs a yes |
| Record transaction links and latency | Links for clean and mismatched; mismatch took 68s end to end |

## 03 Web app: built, not run on testnet

| Item | State |
| --- | --- |
| Seller actions: open, type the alert, release, report | Built; browser-checked against a stand-in chain |
| Buyer actions: commit account, confirm lock before payment details | Built; browser-checked against a stand-in chain |
| Observer view | Written |
| Three one-click scenarios | Written; live mode never run against testnet |
| Banner, errors read "not checked", keyboard, contrast | Checked in headless Edge |
| Each scenario in a browser against testnet | Mismatch done; clean and warned waiting for test BNB |

## 04 Hardening: partly done

| Item | State |
| --- | --- |
| Probe, frame, strand: test or written limit per threat | Done |
| Tell blocked from clean on chain | Events tested; **gas unmeasured on testnet** |
| Gas, HCU and latency in the README | Mock gas and HCU added; testnet numbers and latency unmeasured |
| CI green | Written, never run (needs a push) |
| Contracts frozen and verified | Not done |

## 05 Demo and submission: drafts only

| Item | State |
| --- | --- |
| Video script and X thread | Drafted in `docs/SUBMISSION.md` |
| Criteria and evidence table in the README | Added, with what is still missing |
| Backup video, live website | Needs testnet and hosting |

## Needs the owner

- About 0.01 tBNB more on the deployer
- A decision on pushing (hosting and CI need it) and on publishing contract source
- The Rs 1 bank test and the eligibility email
