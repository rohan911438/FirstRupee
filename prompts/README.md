# Build prompts

One prompt per stage, in order. Paste a file into a coding assistant from the repo root.

Every prompt has the same structure: **Goal, Context, Tasks, Constraints, Done when, Tests.**

| File | Stage | State on 24 Dec |
| --- | --- | --- |
| [00-project-context](00-project-context.md) | Shared rules; paste first | Reference |
| [01-contracts](01-contracts.md) | Contracts and local tests | Done: 27 local tests pass, audited, fixes applied |
| [02-testnet](02-testnet.md) | BSC testnet round trip | Contracts deployed; one clean order passed; warned order needs more test BNB |
| [03-web-app](03-web-app.md) | Seller, buyer and observer views | Seller, buyer and observer views built; not run on testnet or hosted |
| [04-tests-and-threats](04-tests-and-threats.md) | Hardening | Local threat tests added; testnet checks open |
| [05-demo-and-submission](05-demo-and-submission.md) | Video, website, X thread | Script and thread drafted in docs/SUBMISSION.md |
