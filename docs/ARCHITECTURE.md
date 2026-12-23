# Product design

Status: design only. Nothing has been compiled, deployed or tested.

## Parts

| Part | Role |
| --- | --- |
| Web app | Normalises and encrypts the identifier in the browser, shows the answer, builds the evidence file |
| Contract on BSC testnet (Zama FHEVM) | Stores encrypted checks and reports, answers queries, logs approvals |
| Members | Vouched sellers who check and report |
| Keyholders (3) and legal desk | Review and approve lawful or complaint queries |

No backend holds money or a readable list.

## Contract

```
constructor(members[], keyholders[3], legalDesk)
vouch(candidate)                                      // needs 2 members
check(bucket, euint128 encId, proof)                  // returns seen, reported; records a check
report(bucket, encId, proof, evidenceHash)            // retract(entryId) by its author
anchor(saltedFileHash)
requestQuery(caseHash, bucket, encId, proof)          // legal desk
approveQuery(queryId)                                 // 2 of 3 keyholders
runQuery(queryId)                                     // legal desk gets per-entry match bits
```

The identifier is hashed with a salt shared off chain by members. The bucket is 8 bits of that hash and the encrypted value is the first 128 bits.

Rules: up to 12 live reports and 12 live checks per bucket; a caller's own entries are ignored; checks expire after 24 hours and reports after 90 days; daily caps per member; any error shows "not checked".

## Who can decrypt

| Value | Who |
| --- | --- |
| Stored identifiers | Nobody |
| `seen` and `reported` for a check | The calling seller |
| A lawful or complaint query | Keyholders and legal desk |
| Match results of an approved query | Legal desk |

Public: member addresses, buckets, timing, approvals and hashes.

## Main tests

- No identifier in clear in calldata or logs.
- Nobody can decrypt stored entries.
- One member twice counts once; own entries ignored.
- Thresholds, expiry and caps hold.
- Flagged and unflagged checks look the same on chain.
- A query without two approvals fails.
- A relayer failure never reads as safe.
