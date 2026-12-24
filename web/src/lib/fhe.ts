// Browser-side Zama FHE. Encryption needs no wallet: the address an input is bound to is only a parameter,
// so one instance encrypts for the visitor and for the bot. Decryption uses a second instance per wallet.
import { bytesToHex, createWalletClient, custom, type Address, type EIP1193Provider, type Hex } from "viem";
import { chain, publicClient, RPC_URL } from "../chain/client";
import { ADDRESSES } from "../chain/contracts";
import { same, sleep } from "./format";

type Sdk = InstanceType<typeof import("@zama-fhe/sdk").ZamaSDK>;

async function createSdk(provider: EIP1193Provider, account?: Address): Promise<Sdk> {
  const [{ ZamaSDK }, { bscTestnet }, { web }, { createConfig }] = await Promise.all([
    import("@zama-fhe/sdk"),
    import("@zama-fhe/sdk/chains"),
    import("@zama-fhe/sdk/web"),
    import("@zama-fhe/sdk/viem"),
  ]);
  const fhe = { ...bscTestnet, network: RPC_URL };
  const walletClient = createWalletClient({ account, chain, transport: custom(provider) });
  return new ZamaSDK(
    createConfig({
      chains: [fhe],
      publicClient,
      walletClient,
      relayers: { [fhe.id]: web() },
      // Switching between a seller and a buyer account must not force a new permit each time.
      clearCredentialsOnWalletChange: false,
    }),
  );
}

const noWallet = { request: async () => Promise.reject(new Error("No wallet in the encryption instance")) };
let encryptor: Promise<Sdk> | undefined;
const getEncryptor = () => (encryptor ??= createSdk(noWallet as unknown as EIP1193Provider).catch((error) => {
  encryptor = undefined;
  throw error;
}));

/** Loads the encryption code early, so the first proof does not also wait for the download. */
export const preloadFhe = () => void getEncryptor().catch(() => {});

export type InputType = "euint64" | "euint128";
export interface Proof {
  handle: Hex;
  proof: Hex;
}
export interface Job {
  status: "queued" | "encrypting" | "ready" | "failed";
  /** When the proof started being built, for an honest elapsed time. */
  startedAt?: number;
  seconds?: number;
  /** The real ciphertext handle, once the proof exists. */
  handle?: Hex;
  urgent: boolean;
  promise: Promise<Proof>;
  run: () => Promise<void>;
}

const jobs = new Map<string, Job>();
const queue: Job[] = [];
const listeners = new Set<() => void>();
let running = false;
let version = 0;

const changed = () => {
  version++;
  listeners.forEach((listener) => listener());
};
export const subscribeJobs = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const jobsVersion = () => version;

export const inputKey = (user: Address, type: InputType, value: bigint) => `${user.toLowerCase()}|${type}|${value}`;
export const getJob = (key: string) => jobs.get(key);

/** One proof at a time, so each gets every CPU thread. A step the user is waiting on goes first. */
async function pump() {
  if (running) return;
  running = true;
  while (queue.length) {
    const index = Math.max(0, queue.findIndex((job) => job.urgent));
    const [job] = queue.splice(index, 1);
    await job.run();
  }
  running = false;
}

/** Starts encrypting `value` for `user` in the background. Safe to call repeatedly. */
export function prepare(user: Address, type: InputType, value: bigint): Job {
  const key = inputKey(user, type, value);
  const existing = jobs.get(key);
  if (existing && existing.status !== "failed") return existing;

  let resolve!: (proof: Proof) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<Proof>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  promise.catch(() => {});
  const job: Job = {
    status: "queued",
    urgent: false,
    promise,
    async run() {
      job.status = "encrypting";
      job.startedAt = Date.now();
      changed();
      try {
        const sdk = await getEncryptor();
        const out = await sdk.encrypt({
          values: [{ type, value }],
          contractAddress: ADDRESSES.escrow,
          userAddress: user,
        });
        const hex = (v: string | Uint8Array) => (typeof v === "string" ? v : bytesToHex(v)) as Hex;
        job.status = "ready";
        job.seconds = (Date.now() - job.startedAt) / 1000;
        performance.measure("fhe:encrypt", { start: performance.now() - job.seconds * 1000 });
        job.handle = hex(out.encryptedValues[0]);
        resolve({ handle: job.handle, proof: hex(out.inputProof) });
      } catch (error) {
        console.error("encryption failed", error);
        job.status = "failed";
        reject(new Error("Encryption did not finish in this browser. Try again, ideally in desktop Chrome or Edge."));
      }
      changed();
    },
  };
  jobs.set(key, job);
  queue.push(job);
  changed();
  void pump();
  return job;
}

/** The proof for a step that is happening now. */
export function take(user: Address, type: InputType, value: bigint): Promise<Proof> {
  const job = prepare(user, type, value);
  job.urgent = true;
  return job.promise;
}

/** Forget a proof once it is on chain, so a later order gets a fresh ciphertext. */
export function discard(user: Address, type: InputType, value: bigint) {
  jobs.delete(inputKey(user, type, value));
  changed();
}

let decryptor: { account: Address; sdk: Promise<Sdk> } | undefined;
function getDecryptor(provider: EIP1193Provider, account: Address) {
  if (!decryptor || !same(decryptor.account, account)) {
    decryptor = { account, sdk: createSdk(provider, account) };
    decryptor.sdk.catch(() => (decryptor = undefined));
  }
  return decryptor.sdk;
}

const CONTRACTS = [ADDRESSES.escrow, ADDRESSES.token];

/** One signature covers reading your values in both contracts for 30 days. */
export async function hasPermit(provider: EIP1193Provider, account: Address) {
  const sdk = await getDecryptor(provider, account);
  return sdk.permits.hasPermit(CONTRACTS).catch(() => false);
}

export async function decrypt(
  provider: EIP1193Provider,
  account: Address,
  items: { handle: Hex; contract: Address }[],
  onSigned?: () => void,
): Promise<bigint[]> {
  const sdk = await getDecryptor(provider, account);
  await sdk.permits.grantPermit(CONTRACTS);
  onSigned?.();
  const started = performance.now();
  // A new ciphertext can take a few seconds to reach the decryption network.
  for (let attempt = 1; ; attempt++) {
    try {
      const clear = await sdk.decryption.decryptValues(
        items.map((item) => ({ encryptedValue: item.handle, contractAddress: item.contract })),
      );
      performance.measure("fhe:decrypt", { start: started });
      return items.map((item) => BigInt(clear[item.handle] as bigint));
    } catch (error) {
      if (attempt === 3) throw error;
      await sleep(4000);
    }
  }
}
