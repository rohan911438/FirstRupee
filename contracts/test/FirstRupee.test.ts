import { expect } from "chai";
import { network } from "hardhat";
import { fingerprint } from "../scripts/fingerprint.js";

const { ethers, fhevm, networkHelpers } = await network.connect();

const AMOUNT = 500_000_000n; // 500 tokens, 6 decimals
const HONEST = fingerprint("Asha Verma", "XXXXXX3210@ybl");
const MULE = fingerprint("Ravi Kumar", "XXXXXX9999");
const OTHER = fingerprint("Neha Singh", "XXXXXX1111");

describe("FirstRupee", function () {
  let admin: any, a: any, b: any, c: any, buyer: any, arbiter: any, outsider: any;
  let guard: any, token: any, escrow: any, escrowAddress: string;

  beforeEach(async function () {
    [admin, a, b, c, buyer, arbiter, outsider] = await ethers.getSigners();
    guard = await ethers.deployContract("WarningGuard");
    token = await ethers.deployContract("MockConfidentialToken");
    escrow = await ethers.deployContract("FirstRupeeEscrow", [token.target, guard.target, arbiter.address]);
    escrowAddress = await escrow.getAddress();
    await (await guard.setConsumer(escrowAddress, true)).wait();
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
    return fhevm.helpers.decryptUint64({ euint64: o.locked, contractAddress: escrowAddress, userAddress: user.address });
  }

  async function balance(user: any) {
    return fhevm.helpers.decryptUint64({
      euint64: await token.confidentialBalanceOf(user.address),
      contractAddress: await token.getAddress(),
      userAddress: user.address,
    });
  }

  async function warn(seller: any, key: bigint) {
    const { id } = await order(seller, key);
    await (await escrow.connect(seller).report(id)).wait();
  }

  it("locks the full amount for a matched payer and releases it", async function () {
    const { id } = await order(a, HONEST);
    expect(await locked(id)).to.equal(AMOUNT);
    await (await escrow.connect(buyer).markPaid(id)).wait();
    await (await escrow.connect(a).release(id)).wait();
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
      await (await escrow.connect(seller).report(id)).wait();
    }
    expect(await locked((await order(c, HONEST)).id)).to.equal(AMOUNT);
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

  it("cannot release twice", async function () {
    const { id } = await order(a, HONEST);
    await (await escrow.connect(a).release(id)).wait();
    await expect(escrow.connect(a).release(id)).to.be.revertedWithCustomError(escrow, "WrongState");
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

  it("builds the same fingerprint from either masked form", function () {
    expect(fingerprint("ASHA VERMA", "xxxxxx3210")).to.equal(HONEST);
    expect(fingerprint("Asha Verma", "XXXXXX3211")).to.not.equal(HONEST);
  });
});
