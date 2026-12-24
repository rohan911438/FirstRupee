const PARTIES = ["Seller", "Buyer", "Arbiter", "Public"];
const ROWS: [string, boolean[]][] = [
  ["Order amount", [true, true, false, false]],
  ["Locked amount", [true, true, false, false]],
  ["Payer fingerprint", [false, false, false, false]],
  ["Warning list", [false, false, false, false]],
];

export function Access() {
  return (
    <section className="wrap section" aria-labelledby="access-title">
      <h2 id="access-title">Who can decrypt what.</h2>
      <p className="lede">Fingerprints and warnings are computed on by the contracts and granted to no wallet.</p>
      <p className="lede">
        A payer fingerprint is one number made from what a bank shows: the first 8 letters of the payer's name and the last four digits of
        the account. The same account gives the same number, so it can be compared without putting the name on chain.
      </p>
      <table className="access" role="table">
        <caption className="sr-only">Decryption rights for each encrypted value</caption>
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">
              Value
            </th>
            {PARTIES.map((party) => (
              <th key={party} role="columnheader" scope="col">
                {party}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {ROWS.map(([value, allowed]) => (
            <tr key={value} role="row">
              <th role="rowheader" scope="row">
                {value}
              </th>
              {allowed.map((yes, i) => (
                <td key={PARTIES[i]} role="cell" data-label={PARTIES[i]} className={yes ? "yes" : "no"}>
                  {yes ? "Yes" : "No"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted">
        Wallets, who trades with whom, order state, timing and reports are public. Whoever types a fingerprint already knows it. Decryption
        relies on Zama's key network. In this demo the server holds the test wallets and decrypts for them; the made-up values were encrypted in advance.
      </p>
    </section>
  );
}
