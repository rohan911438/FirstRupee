# Problem

**An honest P2P seller learns who really paid only after the money is in their bank account, where one bad credit can get it held.**

## The trade

On Binance P2P and similar markets, the exchange holds the seller's crypto while the buyer pays rupees straight to the seller by UPI or bank transfer. The seller releases once the money shows. The rupees never pass through the exchange, so the seller's bank account is exposed to whoever sends them.

## The failure

```mermaid
flowchart LR
    V["Victim is defrauded"] --> M["Money moves to the seller, directly or through a mule"]
    M --> R["Seller releases USDT"]
    R --> C["Victim files a complaint"]
    C --> P["Police trace the money"]
    P --> H["Seller's bank holds the funds"]
```

In the "triangle" form, the fraudster opens the order and tricks a victim into paying the seller directly. To the seller it looks like an ordinary payment.

After the hold, the seller has parted with the crypto, cannot use the rupees, and may be served a notice and questioned.

## Evidence

| Fact | Source |
| --- | --- |
| India's Home Ministry cyber-fraud procedure (January 2026) covers P2P: the exchange holds the buyer's USDT and asks the seller's bank to hold the matching rupees | [SOP, para 9.4(v)](https://jajharkhand.in/wp-content/uploads/2026/09/SOP-for-NCRPCFCFRMS.pdf) |
| A seller can ask for the hold to be removed through their bank, with a seven-day bank step and a fifteen-day officer step | [SOP, para 10.1](https://jajharkhand.in/wp-content/uploads/2026/09/SOP-for-NCRPCFCFRMS.pdf) |
| In a Binance P2P case, the Telangana High Court held that a document summons could not freeze an account | [K. Sathvik Reddy](https://csis.tshc.gov.in/hcorders/2023/wp/wp_26276_2023.pdf) |
| A seller reported ₹4.5 lakh frozen after one 1,000 USDT sale (second-hand) | [CryptoTimes](https://www.cryptotimes.io/2026/10/02/binance-p2p-seller-says-sbi-froze-inr-4-5-lakh-after-a-single-1000-usdt-sale/) |

The SOP is an executive instruction, and compliance with its release steps is [reported to be uneven](https://www.livelaw.in/articles/cfcfrms-reading-mha-new-account-freeze-sop-537503).

## What the seller can do today

| Measure | Gap |
| --- | --- |
| Match the payer's name against the buyer's, as [Binance requires of merchants](https://www.binance.com/en-IN/support/faq/360043895111) | Happens after the full sum has arrived |
| Refuse the transfer | A normal bank account cannot |
| Ask where the money came from | The seller cannot verify the answer |
| Warn other sellers | A readable list of accused payers invites defamation claims and data leaks, and tips off fraudsters |
| Keep screenshots | Helps explain afterwards, prevents nothing |

## The constraint any solution must meet

NPCI's [consolidated UPI circular](https://www.npci.org.in/uploads/UPI_Consolidated_Circular_f9c023a0ef.pdf) requires account numbers, mobile numbers and UPI IDs containing mobile numbers to be masked to the last four digits on user-facing screens. A seller may see only a name and four digits, so any check must work with that.

We have not verified what each bank app shows in practice.

## Scale

We found no reliable count of P2P sellers whose money was held because of a bad payer, in India or elsewhere. We do not quote one.

## Out of reach

No tool can prove money is clean, stop a lawful hold or investigation, or identify a mule account nobody has reported.
