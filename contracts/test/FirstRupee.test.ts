import { expect } from "chai";
import { network } from "hardhat";
import { fingerprint } from "../scripts/fingerprint.js";

const { ethers, fhevm, networkHelpers } = await network.connect();

const AMOUNT = 500_000_000n; // 500 tokens, 6 decimals
const HONEST = fingerprint("Asha Verma", "XXXXXX3210@ybl");
const MULE = fingerprint("Ravi Kumar", "XXXXXX9999");
const OTHER = fingerprint("Neha Singh", "XXXXXX1111");

/** Decryption permits use the real clock. A slow start leaves the last block behind it, so mine one at the current time. */
async function syncClock() {
  const now = Math.floor(Date.now() / 1000);
  if ((await networkHelpers.time.latest()) < now) await networkHelpers.time.increaseTo(now);
}

describe("FirstRupee", function () {
  let admin: any, a: any, b: any, c: any, buyer: any, arbiter: any, outsider: any;
  let guard: any, token: any, escrow: any, escrowAddress: string;

  beforeEach(async function () {
    [admin, a, b, c, buyer, arbiter, outsider] = await ethers.getSigners();
    guard = await ethers.deployContract("WarningGuard", [true]);
    token = await ethers.deployContract("MockConfidentialToken");
    escrow = await ethers.deployContract("FirstRupeeEscrow", [token.target, guard.target, arbiter.address]);
    escrowAddress = await escrow.getAddress();
    await (await guard.setEscrow(escrowAddress)).wait();
    for (const seller of [a, b, c]) {
      await (await guard.addReporter(seller.address)).wait();
      await (await token.mint(seller.address, 10n * AMOUNT)).wait();
      await (await token.connect(seller).setOperator(escrowAddress, 2n ** 47n)).wait();
    }
  });

  const enc64 = (value: bigint, user: any) =>
    fhevm.helpers.encryptUint64({ value, contractAddress: escrowAddress, userAddress: user.address });
  const enc128 = (value: bigint, user: any) =>
    fhevm.helpers.encryptUint128({ value, contractAddress: escrowAddress, userAddress: user.address });

  async function order(seller: any, declared: bigint, seen: bigint = declared, amount: bigint = AMOUNT) {
    const sum = await enc64(amount, seller);
    await (await escrow.connect(seller).openOrder(buyer.address, sum.externalEuint64, sum.inputProof)).wait();
    const id = await escrow.orderCount();
    const mine = await enc128(declared, buyer);
    await (await escrow.connect(buyer).accept(id, mine.externalEuint128, mine.inputProof)).wait();
    const bank = await enc128(seen, seller);
    const receipt = await (await escrow.connect(seller).fund(id, bank.externalEuint128, bank.inputProof)).wait();
    return { id, receipt };
  }

  async function locked(id: bigint, user: any = buyer) {
    const o = await escrow.getOrder(id);
    await syncClock();
    return fhevm.helpers.decryptUint64({ euint64: o.locked, contractAddress: escrowAddress, userAddress: user.address });
  }

  /** Seller submits who sent the full payment. */
  async function release(seller: any, id: bigint, payer: bigint) {
    const input = await enc128(payer, seller);
    return (await escrow.connect(seller).release(id, input.externalEuint128, input.inputProof)).wait();
  }

  async function held(id: bigint, user: any = buyer) {
    const o = await escrow.getOrder(id);
    await syncClock();
    return fhevm.helpers.decryptUint64({ euint64: o.held, contractAddress: escrowAddress, userAddress: user.address });
  }

  async function balance(user: any) {
    await syncClock();
    return fhevm.helpers.decryptUint64({
      euint64: await token.confidentialBalanceOf(user.address),
      contractAddress: await token.getAddress(),
      userAddress: user.address,
    });
  }

  async function warn(seller: any, key: bigint) {
    const { id } = await order(seller, key);
    await payAndReport(seller, id);
    await confirmAll(seller);
  }

  async function confirmAll(seller: any) {
    for (const e of await guard.entriesOf(seller.address)) if (!e.confirmed && e.expiresAt > 0n) await (await guard.confirm(seller.address, e.id)).wait();
  }

  async function payAndReport(seller: any, id: bigint) {
    await (await escrow.connect(buyer).markPaid(id)).wait();
    await (await escrow.connect(seller).report(id)).wait();
  }

  it("locks the full amount for a matched payer and releases it", async function () {
    const { id } = await order(a, HONEST);
    expect(await locked(id)).to.equal(AMOUNT);
    await (await escrow.connect(buyer).markPaid(id)).wait();
    await release(a, id, HONEST);
    expect(await held(id)).to.equal(0n);
    expect(await balance(buyer)).to.equal(AMOUNT);
    expect(await balance(a)).to.equal(9n * AMOUNT);
  });

  it("locks zero when the paying account differs from the declared one", async function () {
    const { id } = await order(a, HONEST, OTHER);
    expect(await locked(id)).to.equal(0n);
    expect(await balance(a)).to.equal(10n * AMOUNT);
  });

  it("locks zero after two other sellers warn, not after one", async function () {
    await warn(a, MULE);
    expect(await locked((await order(c, MULE)).id)).to.equal(AMOUNT);
    await warn(b, MULE);
    expect(await locked((await order(c, MULE)).id)).to.equal(0n);
    expect(await locked((await order(c, HONEST)).id)).to.equal(AMOUNT);
  });

  it("ignores the seller's own warning", async function () {
    await warn(c, MULE);
    await warn(a, MULE);
    expect(await locked((await order(c, MULE)).id)).to.equal(AMOUNT);
  });

  it("counts one seller once however often they warn", async function () {
    await warn(a, MULE);
    await warn(a, MULE);
    expect(await locked((await order(c, MULE)).id)).to.equal(AMOUNT);
  });

  it("stores nothing usable from an order that did not match", async function () {
    for (const seller of [a, b]) {
      const { id } = await order(seller, OTHER, HONEST);
      await payAndReport(seller, id);
      await confirmAll(seller);
    }
    expect(await locked((await order(c, HONEST)).id)).to.equal(AMOUNT);
  });

  it("ignores warnings from orders with no real money at stake", async function () {
    for (const seller of [a, b]) {
      const { id } = await order(seller, MULE, MULE, 0n);
      await payAndReport(seller, id);
      await confirmAll(seller);
    }
    expect(await locked((await order(c, MULE)).id)).to.equal(AMOUNT);
  });

  it("lets a seller report only an order marked paid", async function () {
    const { id } = await order(a, MULE);
    await expect(escrow.connect(a).report(id)).to.be.revertedWithCustomError(escrow, "WrongState");
  });

  it("removes a reporter and their warnings", async function () {
    await warn(a, MULE);
    await warn(b, MULE);
    await (await guard.removeReporter(a.address)).wait();
    expect(await locked((await order(c, MULE)).id)).to.equal(AMOUNT);
    expect(await guard.entryCount(a.address)).to.equal(0n);
  });

  it("revokes one warning by its id", async function () {
    await warn(a, MULE);
    await warn(b, MULE);
    await (await guard.connect(a).revoke(a.address, 1)).wait();
    expect(await locked((await order(c, MULE)).id)).to.equal(AMOUNT);
  });

  it("never lets a second contract be given access to the list", async function () {
    await expect(guard.setEscrow(admin.address)).to.be.revertedWithCustomError(guard, "EscrowAlreadySet");
  });

  it("lets the buyer concede, or the seller release, a disputed order", async function () {
    const first = (await order(a, HONEST)).id;
    const second = (await order(a, HONEST)).id;
    for (const id of [first, second]) {
      await (await escrow.connect(buyer).markPaid(id)).wait();
      await (await escrow.connect(a).dispute(id)).wait();
    }
    await (await escrow.connect(buyer).concede(first)).wait();
    await (await escrow.connect(a).releaseAnyway(second)).wait();
    expect(await balance(buyer)).to.equal(AMOUNT);
    expect(await balance(a)).to.equal(9n * AMOUNT);
  });

  it("does not let the buyer mark paid after the window", async function () {
    const { id } = await order(a, HONEST);
    await networkHelpers.time.increase(3601);
    await expect(escrow.connect(buyer).markPaid(id)).to.be.revertedWithCustomError(escrow, "TooLate");
  });

  it("forgets warnings after 90 days", async function () {
    await warn(a, MULE);
    await warn(b, MULE);
    await networkHelpers.time.increase(91 * 24 * 60 * 60);
    expect(await locked((await order(c, MULE)).id)).to.equal(AMOUNT);
  });

  it("locks zero, without reverting, when the seller lacks the balance", async function () {
    const { id } = await order(a, HONEST, HONEST, 100n * AMOUNT);
    expect(await locked(id)).to.equal(0n);
  });

  it("emits the same logs for a clean and a warned order", async function () {
    await warn(a, MULE);
    await warn(b, MULE);
    const clean = await order(c, HONEST);
    const warned = await order(c, MULE);
    const shape = (r: any) => r.logs.map((l: any) => `${l.address}:${l.topics[0]}`);
    expect(shape(warned.receipt)).to.deep.equal(shape(clean.receipt));
  });

  it("keeps the locked amount from outsiders", async function () {
    const { id } = await order(a, HONEST);
    let denied = false;
    await locked(id, outsider).catch(() => (denied = true));
    expect(denied).to.equal(true);
  });

  it("lets only an approved escrow call the guard", async function () {
    const handle = ethers.ZeroHash;
    await expect(guard.screen(a.address, handle, handle)).to.be.revertedWithCustomError(guard, "NotConsumer");
    await expect(guard.record(a.address, handle)).to.be.revertedWithCustomError(guard, "NotConsumer");
  });

  it("never pays the same order twice", async function () {
    const { id } = await order(a, HONEST);
    await release(a, id, HONEST);
    await release(a, id, HONEST);
    await (await escrow.connect(a).releaseAnyway(id)).wait();
    expect(await balance(buyer)).to.equal(AMOUNT);
    await expect(release(a, id, HONEST)).to.be.revertedWithCustomError(escrow, "WrongState");
    await expect(escrow.connect(a).releaseAnyway(id)).to.be.revertedWithCustomError(escrow, "WrongState");

    const second = (await order(a, HONEST)).id;
    await release(a, second, HONEST);
    await (await escrow.connect(buyer).concede(second)).wait();
    expect(await balance(buyer)).to.equal(2n * AMOUNT);
    expect(await balance(a)).to.equal(8n * AMOUNT);
  });

  it("holds the tokens when someone else sent the full payment", async function () {
    const { id } = await order(a, HONEST);
    await (await escrow.connect(buyer).markPaid(id)).wait();
    await release(a, id, OTHER);
    expect(await held(id)).to.equal(AMOUNT);
    expect(await held(id, a)).to.equal(AMOUNT);
    expect(await balance(buyer)).to.equal(0n);
    expect(await balance(a)).to.equal(9n * AMOUNT); // not refunded either
    await (await escrow.connect(buyer).concede(id)).wait();
    expect(await balance(a)).to.equal(10n * AMOUNT);
  });

  it("shows the chain the same thing whether the tokens moved or were held", async function () {
    const shape = (r: any) => r.logs.map((l: any) => `${l.address}:${l.topics[0]}`);
    // A wallet's first token transfer logs differently from later ones, so compare the outcomes for a new buyer and for a returning one.
    const compare = async () => {
      const id = (await order(a, HONEST)).id;
      const before = await networkHelpers.takeSnapshot();
      const moved = await release(a, id, HONEST);
      const movedState = (await escrow.getOrder(id)).state;
      await before.restore();
      const kept = await release(a, id, OTHER);
      expect(shape(kept)).to.deep.equal(shape(moved));
      expect((await escrow.getOrder(id)).state).to.equal(movedState);
      return { id, receipt: kept };
    };
    await compare();
    await release(a, (await order(a, HONEST)).id, HONEST);
    const { id: other, receipt: first } = await compare();
    expect(await held(other)).to.equal(AMOUNT);
    let denied = false;
    await held(other, outsider).catch(() => (denied = true));
    expect(denied).to.equal(true);
    const hcu = await fhevm.computeTransactionHCU(first.hash);
    console.log("      release: gas", first.gasUsed.toString(), "HCU", hcu.globalHCU, "depth", hcu.maxHCUDepth);
    expect(hcu.globalHCU).to.be.lessThan(20_000_000);
    expect(hcu.maxHCUDepth).to.be.lessThan(5_000_000);
  });

  it("allows one retry for a typing mistake, then no more", async function () {
    const typo = (await order(a, HONEST)).id;
    await release(a, typo, OTHER);
    await release(a, typo, HONEST);
    expect(await balance(buyer)).to.equal(AMOUNT);
    const wrong = (await order(a, HONEST)).id;
    await release(a, wrong, OTHER);
    await release(a, wrong, MULE);
    await expect(release(a, wrong, HONEST)).to.be.revertedWithCustomError(escrow, "NoChecksLeft");
    expect(await held(wrong)).to.equal(AMOUNT);
  });

  it("does not let a seller skip the check, or anyone else run it", async function () {
    const { id } = await order(a, HONEST);
    await expect(escrow.connect(a).releaseAnyway(id)).to.be.revertedWithCustomError(escrow, "WrongState");
    await expect(release(buyer, id, HONEST)).to.be.revertedWithCustomError(escrow, "NotAllowed");
    await release(a, id, OTHER);
    await expect(escrow.connect(buyer).releaseAnyway(id)).to.be.revertedWithCustomError(escrow, "NotAllowed");
    await expect(escrow.expire(id)).to.be.revertedWithCustomError(escrow, "WrongState");
    await (await escrow.connect(a).releaseAnyway(id)).wait();
    expect(await balance(buyer)).to.equal(AMOUNT);
  });

  it("lets the arbiter settle held tokens either way, and stops the check during a dispute", async function () {
    for (const [toBuyer, paid, kept] of [[true, AMOUNT, 9n * AMOUNT], [false, AMOUNT, 9n * AMOUNT]] as const) {
      const { id } = await order(a, HONEST);
      await release(a, id, OTHER);
      await (await escrow.connect(buyer).dispute(id)).wait();
      await expect(release(a, id, HONEST)).to.be.revertedWithCustomError(escrow, "WrongState");
      await (await escrow.connect(arbiter).resolve(id, toBuyer)).wait();
      expect(await balance(buyer)).to.equal(paid);
      expect(await balance(a)).to.equal(kept);
    }
  });

  it("refunds the seller only after the pay window", async function () {
    const { id } = await order(a, HONEST);
    await expect(escrow.expire(id)).to.be.revertedWithCustomError(escrow, "TooEarly");
    await networkHelpers.time.increase(3601);
    await (await escrow.expire(id)).wait();
    expect(await balance(a)).to.equal(10n * AMOUNT);
  });

  it("lets only the arbiter settle a dispute", async function () {
    const { id } = await order(a, HONEST);
    await (await escrow.connect(buyer).markPaid(id)).wait();
    await (await escrow.connect(buyer).dispute(id)).wait();
    await expect(escrow.connect(outsider).resolve(id, true)).to.be.revertedWithCustomError(escrow, "NotAllowed");
    await (await escrow.connect(arbiter).resolve(id, true)).wait();
    expect(await balance(buyer)).to.equal(AMOUNT);
  });

  it("stays within compute limits with a full warning list", async function () {
    const extra = (await ethers.getSigners()).slice(7, 9);
    for (const seller of extra) {
      await (await guard.addReporter(seller.address)).wait();
      await (await token.mint(seller.address, AMOUNT)).wait();
      await (await token.connect(seller).setOperator(escrowAddress, 2n ** 47n)).wait();
    }
    for (const seller of [a, b, ...extra]) {
      for (let i = 0; i < 10; i++) await warn(seller, BigInt(1000 + i));
    }
    const { id, receipt } = await order(c, HONEST);
    expect(await locked(id)).to.equal(AMOUNT);
    const hcu = await fhevm.computeTransactionHCU(receipt.hash);
    console.log("      worst-case fund: gas", receipt.gasUsed.toString(), "HCU", hcu.globalHCU, "depth", hcu.maxHCUDepth);
    expect(hcu.globalHCU).to.be.lessThan(20_000_000);
    expect(hcu.maxHCUDepth).to.be.lessThan(5_000_000);
    expect(await locked((await order(c, 1009n)).id)).to.equal(0n);
  });

  // Gas equality of clean and warned orders cannot be tested here: the local mock stores plaintexts on chain,
  // so its gas depends on the values. scripts/roundtrip.mjs compares the two on testnet instead.

  it("documents a known limit: one seller with a second wallet can probe an identity", async function () {
    await warn(a, MULE);
    await warn(b, MULE);
    // `buyer` stands for the seller's own second wallet. A locked zero reveals "two or more others warned".
    expect(await locked((await order(c, MULE, MULE, 1n)).id)).to.equal(0n);
    expect(await locked((await order(c, OTHER, OTHER, 1n)).id)).to.equal(1n);
  });

  it("never creates or loses tokens across release, refund and concede", async function () {
    const one = (await order(a, HONEST)).id;
    const two = (await order(a, HONEST)).id;
    const three = (await order(a, HONEST)).id;
    await release(a, one, HONEST);
    await (await escrow.connect(a).releaseAnyway(one)).wait();
    await (await escrow.connect(buyer).concede(two)).wait();
    await networkHelpers.time.increase(3601);
    await (await escrow.expire(three)).wait();
    for (const id of [one, two, three]) {
      await expect(release(a, id, HONEST)).to.be.revertedWithCustomError(escrow, "WrongState");
      await expect(escrow.connect(buyer).concede(id)).to.be.revertedWithCustomError(escrow, "WrongState");
    }
    expect((await balance(a)) + (await balance(buyer))).to.equal(10n * AMOUNT);
    expect(await balance(buyer)).to.equal(AMOUNT);
  });

  it("stops a removed seller using an order opened earlier", async function () {
    const sum = await enc64(1n, c);
    await (await escrow.connect(c).openOrder(buyer.address, sum.externalEuint64, sum.inputProof)).wait();
    const mine = await enc128(HONEST, buyer);
    await (await escrow.connect(buyer).accept(1n, mine.externalEuint128, mine.inputProof)).wait();
    await (await guard.removeReporter(c.address)).wait();
    const bank = await enc128(HONEST, c);
    await expect(escrow.connect(c).fund(1n, bank.externalEuint128, bank.inputProof)).to.be.revertedWithCustomError(escrow, "NotAllowed");
  });

  it("lets a seller report after releasing an order the buyer never marked paid", async function () {
    const { id } = await order(a, MULE);
    await release(a, id, MULE);
    await (await escrow.connect(a).report(id)).wait();
    await confirmAll(a);
    await warn(b, MULE);
    expect(await locked((await order(c, MULE)).id)).to.equal(0n);
  });

  it("lets any wallet join and trade, but not warn others", async function () {
    const stranger = (await ethers.getSigners())[9];
    await (await guard.connect(stranger).join()).wait();
    expect(await guard.isSeller(stranger.address)).to.equal(true);
    expect(await guard.isReporter(stranger.address)).to.equal(false);
  });

  it("lets a joined seller trade and report, without their warnings counting", async function () {
    const signers = await ethers.getSigners();
    const joined = [signers[8], signers[9]];
    for (const seller of joined) {
      await (await guard.connect(seller).join()).wait();
      await (await token.mint(seller.address, 10n * AMOUNT)).wait();
      await (await token.connect(seller).setOperator(escrowAddress, 2n ** 47n)).wait();
      await warn(seller, MULE);
    }
    expect(await locked((await order(c, MULE)).id)).to.equal(AMOUNT);
  });

  it("refuses joining on a closed deployment", async function () {
    const closed = await ethers.deployContract("WarningGuard", [false]);
    await expect(closed.connect(buyer).join()).to.be.revertedWithCustomError(closed, "NotAllowed");
  });

  it("does not let a removed seller join again", async function () {
    await (await guard.removeReporter(c.address)).wait();
    await expect(guard.connect(c).join()).to.be.revertedWithCustomError(guard, "NotAllowed");
  });

  it("does not let two sellers block a payer until both warnings are reviewed", async function () {
    for (const seller of [a, b]) await payAndReport(seller, (await order(seller, HONEST)).id);
    expect(await locked((await order(c, HONEST)).id)).to.equal(AMOUNT);
    await confirmAll(a);
    expect(await locked((await order(c, HONEST)).id)).to.equal(AMOUNT);
    await confirmAll(b);
    expect(await locked((await order(c, HONEST)).id)).to.equal(0n);
  });

  it("lets only the admin confirm, once, and drops a warning nobody reviewed", async function () {
    await payAndReport(a, (await order(a, MULE)).id);
    const [entry] = await guard.entriesOf(a.address);
    await expect(guard.connect(a).confirm(a.address, entry.id)).to.be.revertedWithCustomError(guard, "NotAdmin");
    await networkHelpers.time.increase(15 * 24 * 60 * 60);
    await expect(guard.confirm(a.address, entry.id)).to.be.revertedWithCustomError(guard, "UnknownEntry");
    await payAndReport(a, (await order(a, MULE)).id);
    expect(await guard.entryCount(a.address)).to.equal(1n); // the lapsed slot was reused
    const [next] = await guard.entriesOf(a.address);
    await (await guard.confirm(a.address, next.id)).wait();
    await expect(guard.confirm(a.address, next.id)).to.be.revertedWithCustomError(guard, "UnknownEntry");
  });

  it("does not bring back a revoked warning by confirming it", async function () {
    await payAndReport(a, (await order(a, MULE)).id);
    const [entry] = await guard.entriesOf(a.address);
    await (await guard.connect(a).revoke(a.address, entry.id)).wait();
    await expect(guard.confirm(a.address, entry.id)).to.be.revertedWithCustomError(guard, "UnknownEntry");
  });

  it("limits each seller's checks per day, unless the admin sets another limit", async function () {
    const now = await networkHelpers.time.latest();
    await networkHelpers.time.increaseTo((Math.floor(now / 86400) + 1) * 86400 + 60);
    for (let i = 0; i < 10; i++) await order(a, HONEST, HONEST, 1n);
    await expect(order(a, HONEST, HONEST, 1n)).to.be.revertedWithCustomError(guard, "DailyLimit");
    await order(b, HONEST, HONEST, 1n);
    await expect(guard.connect(a).setCheckLimit(a.address, 99)).to.be.revertedWithCustomError(guard, "NotAdmin");
    await (await guard.setCheckLimit(a.address, 11)).wait();
    await order(a, HONEST, HONEST, 1n);
    await networkHelpers.time.increase(86400);
    await order(a, HONEST, HONEST, 1n);
  });

  it("builds the same fingerprint from either masked form", function () {
    expect(fingerprint("ASHA VERMA", "xxxxxx3210")).to.equal(HONEST);
    expect(fingerprint("Asha Verma", "XXXXXX3211")).to.not.equal(HONEST);
  });
});
