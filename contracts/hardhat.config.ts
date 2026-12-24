import fhevmPlugin from "@fhevm/hardhat-plugin-v3";
import toolbox from "@nomicfoundation/hardhat-toolbox-mocha-ethers";
import { defineConfig } from "hardhat/config";

export default defineConfig({
  plugins: [toolbox, fhevmPlugin],
  // Used only to verify deployed source: npx hardhat verify sourcify --network bscTestnet --build-profile default <address> <args>
  networks: { bscTestnet: { type: "http", chainType: "generic", url: "https://bsc-testnet-rpc.publicnode.com" } },
  solidity: {
    version: "0.8.27",
    settings: { evmVersion: "cancun", viaIR: true, optimizer: { enabled: true, runs: 200 } },
  },
});
